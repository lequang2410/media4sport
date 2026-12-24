import os
from dataclasses import dataclass
from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class WorkerConfig:
    worker_id: str = os.getenv("WORKER_ID", "pc-gpu-home-01")
    redis_url: str = os.getenv("REDIS_URL", "redis://localhost:6379")
    control_api_base_url: str = os.getenv("CONTROL_API_BASE_URL", "http://localhost:3000").rstrip("/")
    worker_auth_token: str = os.getenv("WORKER_AUTH_TOKEN", "")
    r2_endpoint: str = os.getenv("R2_ENDPOINT", "http://localhost:9000")
    r2_access_key_id: str = os.getenv("R2_ACCESS_KEY_ID", "")
    r2_secret_access_key: str = os.getenv("R2_SECRET_ACCESS_KEY", "")
    r2_private_bucket: str = os.getenv("R2_PRIVATE_BUCKET", "media4sport-private")

    # Ngưỡng confidence khởi điểm từ Task 1.3
    bib_auto_accept_conf: float = float(os.getenv("BIB_AUTO_ACCEPT_CONF", "0.85"))
    bib_review_min_conf: float = float(os.getenv("BIB_REVIEW_MIN_CONF", "0.55"))
    face_det_min_score: float = float(os.getenv("FACE_DET_MIN_SCORE", "0.65"))
    face_min_size_px: int = int(os.getenv("FACE_MIN_SIZE_PX", "32"))
    yolo_bib_model_path: str = os.getenv("YOLO_BIB_MODEL_PATH", "./models/yolov8n-bib.pt")

    max_retries: int = int(os.getenv("WORKER_MAX_RETRIES", "3"))
    # Tối ưu cho Upstash Redis Free Tier (10k commands/ngày): brpop 25s + heartbeat 60s ≈ 4.800 cmds/ngày
    heartbeat_interval_sec: int = int(os.getenv("WORKER_HEARTBEAT_INTERVAL_SEC", "60"))
    brpop_timeout_sec: int = int(os.getenv("WORKER_BRPOP_TIMEOUT_SEC", "25"))
