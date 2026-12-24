"""
Media4Sport Hybrid AI Worker (Task 3.1)
- Kéo job từ Redis Queue (m4s:queue:ai_jobs) qua kết nối outbound (Tailscale/HTTPS)
- Gửi Heartbeat mỗi 30 giây để Cloud Watchdog theo dõi & Auto-Fallback Cloud GPU khi PC offline
- Hỗ trợ Retry với Exponential Backoff & Dead-Letter Queue (DLQ)
"""
import json
import logging
import threading
import time
from typing import Any, Dict

import boto3
import redis
import requests

from config import WorkerConfig
from pipeline import Media4SportAiPipeline

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("m4s-worker")

AI_QUEUE_KEY = "m4s:queue:ai_jobs"
AI_DLQ_KEY = "m4s:queue:ai_dlq"
HEARTBEAT_PREFIX = "m4s:worker:hb:"


class HybridAiWorker:
    def __init__(self, cfg: WorkerConfig) -> None:
        self.cfg = cfg
        self.redis_client = redis.Redis.from_url(
            cfg.redis_url,
            decode_responses=True,
            socket_timeout=max(15, cfg.brpop_timeout_sec + 10),
            socket_connect_timeout=8,
        )
        self.s3 = boto3.client(
            "s3",
            endpoint_url=cfg.r2_endpoint,
            aws_access_key_id=cfg.r2_access_key_id,
            aws_secret_access_key=cfg.r2_secret_access_key,
            region_name="auto",
        )
        self.pipeline = Media4SportAiPipeline(cfg)
        self._stop_event = threading.Event()

    def _heartbeat_loop(self) -> None:
        hb_key = f"{HEARTBEAT_PREFIX}{self.cfg.worker_id}"
        while not self._stop_event.is_set():
            try:
                payload = json.dumps(
                    {
                        "worker_id": self.cfg.worker_id,
                        "timestamp": int(time.time()),
                        "status": "online",
                    }
                )
                # TTL = 3× chu kỳ heartbeat (mặc định 180s) phù hợp cả Free Tier lẫn Production
                self.redis_client.set(hb_key, payload, ex=max(90, self.cfg.heartbeat_interval_sec * 3))
            except Exception as exc:
                logger.warning("Heartbeat failed: %s", exc)
            self._stop_event.wait(self.cfg.heartbeat_interval_sec)

    def _download_original(self, r2_key: str) -> bytes:
        resp = self.s3.get_object(Bucket=self.cfg.r2_private_bucket, Key=r2_key)
        return resp["Body"].read()

    def _post_results(self, payload: Dict[str, Any]) -> None:
        url = f"{self.cfg.control_api_base_url}/api/internal/worker/results"
        resp = requests.post(
            url,
            json=payload,
            headers={
                "Authorization": f"Bearer {self.cfg.worker_auth_token}",
                "X-Worker-Id": self.cfg.worker_id,
            },
            timeout=30,
        )
        resp.raise_for_status()

    def _handle_job(self, raw_job: str) -> None:
        job = json.loads(raw_job)
        asset_id = job["asset_id"]
        event_id = job["event_id"]
        r2_key = job["r2_original_key"]
        attempt = int(job.get("attempt", 1))

        logger.info("Processing asset=%s (attempt %d/%d)", asset_id, attempt, self.cfg.max_retries)
        try:
            image_bytes = self._download_original(r2_key)
            skip_bib_ocr = bool(job.get("skip_bib_ocr", False))
            skip_face_embed = bool(job.get("skip_face_embed", False))
            result = self.pipeline.process_image(
                image_bytes,
                skip_bib_ocr=skip_bib_ocr,
                skip_face_embed=skip_face_embed,
            )
            self._post_results(
                {
                    "asset_id": asset_id,
                    "event_id": event_id,
                    "status": "done",
                    "replace_bibs": not skip_bib_ocr,
                    "replace_faces": not skip_face_embed,
                    "bib_detections": result["bib_detections"],
                    "face_embeddings": result["face_embeddings"],
                }
            )
            logger.info(
                "Completed asset=%s | bibs=%d | faces=%d",
                asset_id,
                len(result["bib_detections"]),
                len(result["face_embeddings"]),
            )
        except Exception as exc:
            logger.error("Failed asset=%s: %s", asset_id, exc)
            if attempt < self.cfg.max_retries:
                backoff = 2 ** attempt
                time.sleep(backoff)
                job["attempt"] = attempt + 1
                self.redis_client.lpush(AI_QUEUE_KEY, json.dumps(job))
            else:
                self.redis_client.lpush(AI_DLQ_KEY, json.dumps({**job, "error": str(exc)}))
                try:
                    self._post_results(
                        {
                            "asset_id": asset_id,
                            "event_id": event_id,
                            "status": "failed",
                            "error_message": str(exc),
                        }
                    )
                except Exception:
                    pass

    def run(self) -> None:
        logger.info("Starting Media4Sport Hybrid AI Worker [%s]...", self.cfg.worker_id)
        hb_thread = threading.Thread(target=self._heartbeat_loop, daemon=True)
        hb_thread.start()

        try:
            while not self._stop_event.is_set():
                try:
                    item = self.redis_client.brpop(AI_QUEUE_KEY, timeout=self.cfg.brpop_timeout_sec)
                except redis.exceptions.RedisError as exc:
                    logger.warning("Redis connection blip (%s); retrying in 2s...", exc)
                    time.sleep(2)
                    continue
                if item:
                    _, raw_job = item
                    self._handle_job(raw_job)
        except KeyboardInterrupt:
            logger.info("Shutting down worker gracefully...")
        finally:
            self._stop_event.set()


if __name__ == "__main__":
    HybridAiWorker(WorkerConfig()).run()
