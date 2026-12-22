"""
Media4Sport Google Drive Sync Worker (WBS 5.8)
- Kéo job từ Redis queue m4s:queue:ingest_jobs (source_type='gdrive')
- Hỗ trợ Service Account JSON (thư mục chia sẻ riêng) HOẶC Google API Key (thư mục công khai)
- Không cần OAuth trình duyệt phức tạp
- Duyệt đệ quy thư mục con -> ánh xạ thành checkpoint
- Retry Exponential Backoff khi gặp 403/429/5xx + lưu checkpoint_cursor vào ingest_jobs để Resume
"""
import io
import json
import logging
import os
import time
from typing import Any, Callable, Dict, List, Optional, Tuple

import redis

from config import IngestConfig
from ingest_core import INGEST_QUEUE_KEY, SUPPORTED_EXTS, IngestCore

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("m4s-gdrive-sync")

DRIVE_FOLDER_MIME = "application/vnd.google-apps.folder"
IMAGE_MIMES = {"image/jpeg", "image/png", "image/webp"}


def build_drive_service(cfg: IngestConfig):
    from googleapiclient.discovery import build

    if cfg.google_service_account_file and os.path.exists(cfg.google_service_account_file):
        from google.oauth2 import service_account

        creds = service_account.Credentials.from_service_account_file(
            cfg.google_service_account_file,
            scopes=["https://www.googleapis.com/auth/drive.readonly"],
        )
        return build("drive", "v3", credentials=creds, cache_discovery=False)

    if cfg.google_api_key:
        return build("drive", "v3", developerKey=cfg.google_api_key, cache_discovery=False)

    raise RuntimeError(
        "Thiếu GOOGLE_SERVICE_ACCOUNT_FILE hoặc GOOGLE_API_KEY trong backend/ingest-worker/.env"
    )


def execute_with_backoff(fn: Callable[[], Any], max_attempts: int = 5) -> Any:
    delay = 1.5
    for attempt in range(1, max_attempts + 1):
        try:
            return fn()
        except Exception as exc:
            status = getattr(getattr(exc, "resp", None), "status", None)
            retryable = status in (403, 429, 500, 502, 503, 504) or "rateLimitExceeded" in str(exc)
            if not retryable or attempt == max_attempts:
                raise
            logger.warning("Drive API rate-limit/transient error (attempt %d/%d): %s. Sleep %.1fs", attempt, max_attempts, exc, delay)
            time.sleep(delay)
            delay = min(delay * 2, 30.0)


def list_drive_images_recursive(
    service: Any,
    root_folder_id: str,
) -> List[Tuple[Dict[str, Any], Optional[str]]]:
    """
    Duyệt đệ quy thư mục Google Drive và trả về danh sách (file_meta, checkpoint_folder_name).
    """
    results: List[Tuple[Dict[str, Any], Optional[str]]] = []

    def walk(folder_id: str, top_subfolder: Optional[str]) -> None:
        page_token: Optional[str] = None
        while True:
            query = f"'{folder_id}' in parents and trashed = false"
            resp = execute_with_backoff(
                lambda pt=page_token: service.files()
                .list(
                    q=query,
                    fields="nextPageToken, files(id, name, mimeType, size)",
                    pageSize=200,
                    pageToken=pt,
                    supportsAllDrives=True,
                    includeItemsFromAllDrives=True,
                )
                .execute()
            )
            for item in resp.get("files", []):
                mime = item.get("mimeType", "")
                name = item.get("name", "")
                if mime == DRIVE_FOLDER_MIME:
                    walk(item["id"], top_subfolder or name)
                elif mime in IMAGE_MIMES or any(name.lower().endswith(ext) for ext in SUPPORTED_EXTS):
                    results.append((item, top_subfolder))

            page_token = resp.get("nextPageToken")
            if not page_token:
                break

    walk(root_folder_id, None)
    return results


def download_drive_file_bytes(service: Any, file_id: str) -> bytes:
    from googleapiclient.http import MediaIoBaseDownload

    def _download() -> bytes:
        request = service.files().get_media(fileId=file_id, supportsAllDrives=True)
        buf = io.BytesIO()
        downloader = MediaIoBaseDownload(buf, request, chunksize=4 * 1024 * 1024)
        done = False
        while not done:
            _, done = downloader.next_chunk()
        return buf.getvalue()

    return execute_with_backoff(_download)


class GoogleDriveSyncWorker:
    def __init__(self, cfg: IngestConfig, drive_service: Any = None) -> None:
        self.cfg = cfg
        self.core = IngestCore(cfg)
        self._drive_service = drive_service

    def _get_service(self):
        if self._drive_service is None:
            self._drive_service = build_drive_service(self.cfg)
        return self._drive_service

    def process_job(self, job: Dict[str, Any]) -> None:
        job_id = job["job_id"]
        event_id = job["event_id"]
        album_id = job.get("album_id")
        folder_id = job["folder_id"]

        logger.info("Starting Google Drive sync job=%s folder=%s event=%s", job_id, folder_id, event_id)
        self.core.update_job_progress(job_id, status="running", started=True)

        try:
            service = self._get_service()
            files = list_drive_images_recursive(service, folder_id)
            total = len(files)
            self.core.update_job_progress(job_id, total_files=total)
            logger.info("Discovered %d images in Drive folder %s", total, folder_id)

            failed = 0
            processed = 0
            for idx, (meta, checkpoint) in enumerate(files, start=1):
                if self.core.is_job_cancelled(job_id):
                    logger.info("Job %s cancelled by admin at %d/%d", job_id, idx, total)
                    return

                file_id = meta["id"]
                name = meta["name"]
                try:
                    raw = download_drive_file_bytes(service, file_id)
                    outcome = self.core.ingest_bytes(
                        event_id=event_id,
                        raw_bytes=raw,
                        original_filename=name,
                        ingest_source="gdrive",
                        album_id=album_id,
                        checkpoint=checkpoint,
                    )
                    if outcome == "duplicate":
                        self.core.update_job_progress(
                            job_id, duplicate_inc=1, checkpoint_cursor=file_id
                        )
                    else:
                        processed += 1
                        self.core.update_job_progress(
                            job_id, processed_inc=1, checkpoint_cursor=file_id
                        )
                except Exception as exc:
                    failed += 1
                    logger.error("Failed Drive file %s (%s): %s", name, file_id, exc)
                    self.core.update_job_progress(
                        job_id,
                        failed_inc=1,
                        checkpoint_cursor=file_id,
                        error_msg=f"{name}: {exc}",
                    )

            final_status = "completed" if failed == 0 else ("partial" if processed > 0 else "failed")
            self.core.update_job_progress(job_id, status=final_status, finished=True)
            logger.info("Completed Drive sync job=%s status=%s (processed=%d failed=%d)", job_id, final_status, processed, failed)
        except Exception as exc:
            logger.exception("Fatal error in Drive sync job=%s: %s", job_id, exc)
            self.core.update_job_progress(
                job_id, status="failed", error_msg=str(exc), finished=True
            )

    def run_forever(self) -> None:
        logger.info("Media4Sport Google Drive Sync Worker listening on %s...", INGEST_QUEUE_KEY)
        while True:
            try:
                item = self.core.redis_client.brpop(INGEST_QUEUE_KEY, timeout=5)
            except redis.exceptions.RedisError as exc:
                logger.warning("Redis error (%s); retrying in 2s...", exc)
                time.sleep(2)
                continue

            if not item:
                continue

            _, raw_payload = item
            try:
                job = json.loads(raw_payload)
                if job.get("source_type") == "gdrive":
                    self.process_job(job)
            except Exception as exc:
                logger.error("Malformed ingest job payload: %s", exc)


if __name__ == "__main__":
    GoogleDriveSyncWorker(IngestConfig()).run_forever()
