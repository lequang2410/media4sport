import os
from dataclasses import dataclass
from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class IngestConfig:
    database_url: str = os.getenv(
        "DATABASE_URL",
        "postgresql://media4sport:media4sport_dev@localhost:5432/media4sport",
    )
    redis_url: str = os.getenv("REDIS_URL", "redis://localhost:6379")

    r2_endpoint: str = os.getenv("R2_ENDPOINT", "http://localhost:9000")
    r2_access_key_id: str = os.getenv("R2_ACCESS_KEY_ID", "minioadmin")
    r2_secret_access_key: str = os.getenv("R2_SECRET_ACCESS_KEY", "minioadmin")
    r2_public_bucket: str = os.getenv("R2_PUBLIC_BUCKET", "media4sport-public")
    r2_private_bucket: str = os.getenv("R2_PRIVATE_BUCKET", "media4sport-private")

    google_service_account_file: str = os.getenv("GOOGLE_SERVICE_ACCOUNT_FILE", "")
    google_api_key: str = os.getenv("GOOGLE_API_KEY", "")

    sftp_encryption_key: str = (
        os.getenv("SFTP_ENCRYPTION_KEY")
        or os.getenv("ADMIN_SESSION_SECRET")
        or os.getenv("WORKER_AUTH_TOKEN")
        or "m4s-dev-encryption-key-local-only"
    )
    sftp_staging_root: str = os.getenv("SFTP_STAGING_ROOT", "../../ops/infra/sftp_data")
    sftp_users_conf_path: str = os.getenv("SFTP_USERS_CONF_PATH", "../../ops/infra/sftp_users.conf")
    sftp_poll_interval_sec: float = float(os.getenv("SFTP_POLL_INTERVAL_SEC", "3"))
    sftp_stable_seconds: float = float(os.getenv("SFTP_STABLE_SECONDS", "2.0"))
    gdrive_live_poll_sec: float = float(os.getenv("GDRIVE_LIVE_POLL_SEC", "60"))
