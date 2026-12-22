"""
Media4Sport SFTP Credential Sync & Staging Watcher (WBS 5.9)
- Đồng bộ tài khoản active từ bảng event_sftp_credentials (giải mã AES-256-GCM) ra file sftp_users.conf cho atmoz/sftp
- Tự động khóa tài khoản quá hạn expires_at
- Quét thư mục /home/<username>/upload (trên host là SFTP_STAGING_ROOT/<username>/upload)
- Chỉ xử lý file sau khi kích thước ổn định >= SFTP_STABLE_SECONDS (chống đọc ảnh đang upload dở từ FileZilla)
- Ánh xạ thư mục con -> checkpoint, ingest vào R2 + AI Queue và di chuyển sang _processed / _failed
"""
import hashlib
import logging
from pathlib import Path
import shutil
import time
from typing import Dict, List, Optional, Tuple

from config import IngestConfig
from ingest_core import SUPPORTED_EXTS, IngestCore

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("m4s-sftp-watcher")


def decrypt_sftp_password(encoded: str, secret_key: str) -> str:
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM

    parts = encoded.split(":")
    if len(parts) != 4 or parts[0] != "v1":
        raise ValueError("Unsupported encrypted secret format")
    _, iv_hex, tag_hex, data_hex = parts
    key = hashlib.sha256(secret_key.encode("utf-8")).digest()
    aesgcm = AESGCM(key)
    ciphertext_with_tag = bytes.fromhex(data_hex) + bytes.fromhex(tag_hex)
    plaintext = aesgcm.decrypt(bytes.fromhex(iv_hex), ciphertext_with_tag, None)
    return plaintext.decode("utf-8")


class SftpWatcher:
    def __init__(self, cfg: IngestConfig) -> None:
        self.cfg = cfg
        self.core = IngestCore(cfg)
        self.staging_root = Path(cfg.sftp_staging_root).resolve()
        self.users_conf_path = Path(cfg.sftp_users_conf_path).resolve()
        # Theo dõi (size, first_seen_ts) để phát hiện file đã upload xong hoàn toàn
        self._file_stability: Dict[str, Tuple[int, float]] = {}

    def fetch_active_credentials(self) -> List[Dict[str, str]]:
        with self.core.get_db_conn() as conn:
            with conn.cursor() as cur:
                # Tự động vô hiệu hóa tài khoản đã hết hạn
                cur.execute(
                    """
                    UPDATE event_sftp_credentials
                    SET is_active = FALSE, updated_at = NOW()
                    WHERE is_active = TRUE AND expires_at <= NOW()
                    """
                )
                cur.execute(
                    """
                    SELECT id, event_id, album_id, username, password_encrypted, sftp_dir
                    FROM event_sftp_credentials
                    WHERE is_active = TRUE AND expires_at > NOW()
                    """
                )
                rows = [dict(r) for r in cur.fetchall()]
            conn.commit()
        return rows

    def sync_users_conf(self, creds: List[Dict[str, str]]) -> None:
        """
        Xuất file cấu hình users.conf theo định dạng atmoz/sftp: user:pass:uid:gid:upload
        """
        lines: List[str] = []
        for idx, cred in enumerate(creds, start=1001):
            try:
                plain_pass = decrypt_sftp_password(
                    cred["password_encrypted"], self.cfg.sftp_encryption_key
                )
            except Exception as exc:
                logger.warning("Cannot decrypt password for SFTP user %s: %s", cred["username"], exc)
                continue
            user_upload_dir = self.staging_root / cred["username"] / "upload"
            user_upload_dir.mkdir(parents=True, exist_ok=True)
            lines.append(f"{cred['username']}:{plain_pass}:{idx}:100:upload")

        content = "\n".join(lines) + ("\n" if lines else "")
        self.users_conf_path.parent.mkdir(parents=True, exist_ok=True)
        existing = self.users_conf_path.read_text(encoding="utf-8") if self.users_conf_path.exists() else ""
        if content != existing:
            self.users_conf_path.write_text(content, encoding="utf-8")
            logger.info("Updated SFTP users config (%d active accounts) -> %s", len(lines), self.users_conf_path)

    def _is_file_stable(self, filepath: Path) -> bool:
        key = str(filepath)
        now = time.monotonic()
        try:
            size = filepath.stat().st_size
        except OSError:
            self._file_stability.pop(key, None)
            return False

        if size <= 0:
            return False

        prev = self._file_stability.get(key)
        if prev is None or prev[0] != size:
            self._file_stability[key] = (size, now)
            return False

        if now - prev[1] >= self.cfg.sftp_stable_seconds:
            self._file_stability.pop(key, None)
            return True
        return False

    def scan_once(self) -> int:
        creds = self.fetch_active_credentials()
        self.sync_users_conf(creds)

        ingested_total = 0
        for cred in creds:
            username = cred["username"]
            event_id = str(cred["event_id"])
            album_id = str(cred["album_id"]) if cred.get("album_id") else None
            upload_dir = self.staging_root / username / "upload"
            if not upload_dir.exists():
                continue

            ready_files: List[Path] = []
            for p in sorted(upload_dir.rglob("*")):
                if not p.is_file():
                    continue
                if any(part.startswith("_") or part.startswith(".") for part in p.relative_to(upload_dir).parts):
                    continue
                if p.suffix.lower() not in SUPPORTED_EXTS:
                    continue
                if self._is_file_stable(p):
                    ready_files.append(p)

            if not ready_files:
                continue

            # Tạo bản ghi ingest_jobs cho batch SFTP vừa nhận
            with self.core.get_db_conn() as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        INSERT INTO ingest_jobs (event_id, album_id, source_type, source_uri, status, total_files, started_at)
                        VALUES (%s, %s, 'sftp', %s, 'running', %s, NOW())
                        RETURNING id
                        """,
                        (event_id, album_id, f"sftp://{username}/upload", len(ready_files)),
                    )
                    job_id = str(cur.fetchone()["id"])
                conn.commit()

            processed = 0
            failed = 0
            processed_dir = self.staging_root / username / "_processed"
            failed_dir = self.staging_root / username / "_failed"
            processed_dir.mkdir(parents=True, exist_ok=True)
            failed_dir.mkdir(parents=True, exist_ok=True)

            for fpath in ready_files:
                rel = fpath.relative_to(upload_dir)
                checkpoint: Optional[str] = rel.parts[0] if len(rel.parts) > 1 else None
                try:
                    raw_bytes = fpath.read_bytes()
                    outcome = self.core.ingest_bytes(
                        event_id=event_id,
                        raw_bytes=raw_bytes,
                        original_filename=fpath.name,
                        ingest_source="sftp",
                        album_id=album_id,
                        checkpoint=checkpoint,
                    )
                    if outcome == "duplicate":
                        self.core.update_job_progress(job_id, duplicate_inc=1)
                    else:
                        processed += 1
                        ingested_total += 1
                        self.core.update_job_progress(job_id, processed_inc=1)
                    dest = processed_dir / f"{int(time.time())}_{fpath.name}"
                    shutil.move(str(fpath), str(dest))
                except Exception as exc:
                    failed += 1
                    logger.error("Failed SFTP file %s: %s", fpath, exc)
                    self.core.update_job_progress(job_id, failed_inc=1, error_msg=f"{fpath.name}: {exc}")
                    dest = failed_dir / f"{int(time.time())}_{fpath.name}"
                    try:
                        shutil.move(str(fpath), str(dest))
                    except OSError:
                        pass

            final_status = "completed" if failed == 0 else ("partial" if processed > 0 else "failed")
            self.core.update_job_progress(job_id, status=final_status, finished=True)
            logger.info("SFTP batch user=%s done: processed=%d failed=%d", username, processed, failed)

        return ingested_total

    def run_forever(self) -> None:
        logger.info("Media4Sport SFTP Watcher monitoring %s...", self.staging_root)
        while True:
            try:
                self.scan_once()
            except Exception as exc:
                logger.exception("SFTP Watcher loop error: %s", exc)
            time.sleep(self.cfg.sftp_poll_interval_sec)


if __name__ == "__main__":
    SftpWatcher(IngestConfig()).run_forever()
