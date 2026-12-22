"""
Media4Sport Shared Ingest Core (WBS 5.8 & 5.9)
Pipeline dùng chung cho Google Drive Sync và SFTP Watcher:
1. Tính SHA-256 -> Dedup trong bảng media_assets theo (event_id, sha256_hash)
2. Upload ảnh gốc lên R2 Private Bucket
3. Sinh WebP Preview (1280px + Tiled Watermark + Logo riêng nếu bật) & Thumb (400px) lên R2 Public Bucket
4. Insert media_assets + Đẩy job vào Redis Queue (m4s:queue:ai_jobs) tuân thủ enable_bib_search
"""
from datetime import datetime, timezone
import hashlib
import json
import logging
from typing import Any, Dict, Optional
import uuid

import boto3
import redis

from config import IngestConfig
from image_processor import extract_captured_at, generate_preview_and_thumb

logger = logging.getLogger("m4s-ingest-core")

AI_QUEUE_KEY = "m4s:queue:ai_jobs"
INGEST_QUEUE_KEY = "m4s:queue:ingest_jobs"
SUPPORTED_EXTS = {".jpg", ".jpeg", ".png", ".webp"}


def detect_mime_and_ext(filename: str) -> tuple[str, str]:
    lower = filename.lower()
    if lower.endswith(".png"):
        return "image/png", "png"
    if lower.endswith(".webp"):
        return "image/webp", "webp"
    return "image/jpeg", "jpg"


class IngestCore:
    def __init__(self, cfg: IngestConfig) -> None:
        self.cfg = cfg
        self.s3 = boto3.client(
            "s3",
            endpoint_url=cfg.r2_endpoint,
            aws_access_key_id=cfg.r2_access_key_id,
            aws_secret_access_key=cfg.r2_secret_access_key,
            region_name="auto",
        )
        self.redis_client = redis.Redis.from_url(
            cfg.redis_url,
            decode_responses=True,
            socket_timeout=15,
            socket_connect_timeout=5,
        )
        self._logo_cache: Dict[str, bytes] = {}

    def get_db_conn(self):
        import psycopg2
        from psycopg2.extras import RealDictCursor

        return psycopg2.connect(self.cfg.database_url, cursor_factory=RealDictCursor)

    def _get_event_context(self, conn, event_id: str, album_id: Optional[str]) -> Dict[str, Any]:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT e.id, e.slug, e.enable_bib_search, e.logo_config AS event_logo_config,
                       (SELECT a.logo_config FROM albums a WHERE a.id = %s AND a.event_id = e.id LIMIT 1) AS album_logo_config
                FROM events e
                WHERE e.id = %s
                LIMIT 1
                """,
                (album_id, event_id),
            )
            row = cur.fetchone()
            if not row:
                raise ValueError(f"Event {event_id} not found")
            return dict(row)

    def _resolve_logo(self, event_ctx: Dict[str, Any]) -> tuple[Optional[bytes], Optional[Dict[str, Any]]]:
        album_cfg = event_ctx.get("album_logo_config") or {}
        event_cfg = event_ctx.get("event_logo_config") or {}
        effective = album_cfg if album_cfg.get("logo_r2_key") else event_cfg
        key = effective.get("logo_r2_key")
        if not key or not effective.get("apply_on_preview"):
            return None, None
        if key not in self._logo_cache:
            try:
                obj = self.s3.get_object(Bucket=self.cfg.r2_public_bucket, Key=key)
                self._logo_cache[key] = obj["Body"].read()
            except Exception as exc:
                logger.warning("Could not load brand logo %s: %s", key, exc)
                return None, None
        return self._logo_cache[key], effective

    def ingest_bytes(
        self,
        *,
        event_id: str,
        raw_bytes: bytes,
        original_filename: str,
        ingest_source: str,
        album_id: Optional[str] = None,
        checkpoint: Optional[str] = None,
    ) -> str:
        """
        Trả về 'uploaded' hoặc 'duplicate'.
        """
        sha256_hash = hashlib.sha256(raw_bytes).hexdigest()
        content_type, ext = detect_mime_and_ext(original_filename)

        with self.get_db_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT id FROM media_assets WHERE event_id = %s AND sha256_hash = %s LIMIT 1",
                    (event_id, sha256_hash),
                )
                if cur.fetchone():
                    return "duplicate"

            event_ctx = self._get_event_context(conn, event_id, album_id)
            logo_bytes, logo_config = self._resolve_logo(event_ctx)

            preview_bytes, thumb_bytes, width, height = generate_preview_and_thumb(
                raw_bytes, logo_bytes=logo_bytes, logo_config=logo_config
            )
            captured_at = extract_captured_at(raw_bytes)

            asset_id = str(uuid.uuid4())
            orig_key = f"events/{event_id}/originals/{asset_id}.{ext}"
            preview_key = f"events/{event_id}/previews/{asset_id}.webp"
            thumb_key = f"events/{event_id}/thumbs/{asset_id}.webp"

            # Upload Private Original + Public Preview & Thumb
            self.s3.put_object(
                Bucket=self.cfg.r2_private_bucket,
                Key=orig_key,
                Body=raw_bytes,
                ContentType=content_type,
            )
            self.s3.put_object(
                Bucket=self.cfg.r2_public_bucket,
                Key=preview_key,
                Body=preview_bytes,
                ContentType="image/webp",
                CacheControl="public, max-age=31536000, immutable",
            )
            self.s3.put_object(
                Bucket=self.cfg.r2_public_bucket,
                Key=thumb_key,
                Body=thumb_bytes,
                ContentType="image/webp",
                CacheControl="public, max-age=31536000, immutable",
            )

            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO media_assets (
                      id, event_id, album_id, checkpoint, original_filename, ingest_source,
                      sha256_hash, r2_original_key, r2_preview_key, r2_thumb_key,
                      width, height, file_size_bytes, captured_at, ai_status
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 'queued')
                    ON CONFLICT (event_id, sha256_hash) DO NOTHING
                    RETURNING id
                    """,
                    (
                        asset_id,
                        event_id,
                        album_id,
                        checkpoint,
                        original_filename[:255],
                        ingest_source,
                        sha256_hash,
                        orig_key,
                        preview_key,
                        thumb_key,
                        width,
                        height,
                        len(raw_bytes),
                        captured_at,
                    ),
                )
                inserted = cur.fetchone()
            conn.commit()

            if not inserted:
                return "duplicate"

            # Đẩy job AI vào Redis Queue
            ai_job = {
                "job_type": "process_photo",
                "asset_id": asset_id,
                "event_id": event_id,
                "r2_original_key": orig_key,
                "skip_bib_ocr": not bool(event_ctx.get("enable_bib_search", True)),
                "attempt": 1,
                "enqueued_at": datetime.now(timezone.utc).isoformat(),
            }
            self.redis_client.lpush(AI_QUEUE_KEY, json.dumps(ai_job))
            return "uploaded"

    def update_job_progress(
        self,
        job_id: str,
        *,
        status: Optional[str] = None,
        total_files: Optional[int] = None,
        processed_inc: int = 0,
        duplicate_inc: int = 0,
        failed_inc: int = 0,
        checkpoint_cursor: Optional[str] = None,
        error_msg: Optional[str] = None,
        started: bool = False,
        finished: bool = False,
    ) -> None:
        with self.get_db_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE ingest_jobs
                    SET status = COALESCE(%s, status),
                        total_files = COALESCE(%s, total_files),
                        processed_files = processed_files + %s,
                        duplicate_files = duplicate_files + %s,
                        failed_files = failed_files + %s,
                        checkpoint_cursor = COALESCE(%s, checkpoint_cursor),
                        error_log = CASE
                          WHEN %s::text IS NOT NULL THEN error_log || jsonb_build_array(jsonb_build_object('at', NOW(), 'msg', %s::text))
                          ELSE error_log
                        END,
                        started_at = CASE WHEN %s THEN COALESCE(started_at, NOW()) ELSE started_at END,
                        finished_at = CASE WHEN %s THEN NOW() ELSE finished_at END,
                        updated_at = NOW()
                    WHERE id = %s
                    """,
                    (
                        status,
                        total_files,
                        processed_inc,
                        duplicate_inc,
                        failed_inc,
                        checkpoint_cursor,
                        error_msg,
                        error_msg,
                        started,
                        finished,
                        job_id,
                    ),
                )
            conn.commit()

    def is_job_cancelled(self, job_id: str) -> bool:
        with self.get_db_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT status FROM ingest_jobs WHERE id = %s LIMIT 1", (job_id,))
                row = cur.fetchone()
                return bool(row and row["status"] == "cancelled")
