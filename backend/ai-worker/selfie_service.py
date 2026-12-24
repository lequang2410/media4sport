"""
Media4Sport Real-time Selfie Embedding Microservice (Task 3.2 & Decree 13)
- Nhận ảnh Selfie qua RAM, trích xuất vector 512-dim ArcFace và trả về ngay
- TUYỆT ĐỐI KHÔNG lưu ảnh Selfie hay vector lên đĩa (tuân thủ Nghị định 13/2023/NĐ-CP)
"""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os

from config import WorkerConfig
from pipeline import Media4SportAiPipeline

cfg = WorkerConfig()
pipeline = Media4SportAiPipeline(cfg)


class SelfieEmbedHandler(BaseHTTPRequestHandler):
    def _send_json(self, status_code: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        if self.path == "/health":
            self._send_json(200, {"status": "ok", "service": "media4sport-selfie-embed"})
            return
        self._send_json(404, {"error": "Not found"})

    def do_POST(self) -> None:
        if self.path != "/embed-selfie":
            self._send_json(404, {"error": "Not found"})
            return

        expected = cfg.worker_auth_token
        if expected and self.headers.get("Authorization") != f"Bearer {expected}":
            self._send_json(401, {"error": "Unauthorized"})
            return

        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > 8 * 1024 * 1024:
            self._send_json(400, {"error": "Image size must be between 1 byte and 8 MB"})
            return

        try:
            image_bytes = self.rfile.read(length)
            embedding = pipeline.extract_primary_selfie_embedding(image_bytes)
        except Exception as exc:
            self._send_json(422, {"error": f"Unable to process selfie image: {exc}"})
            return

        if embedding is None:
            self._send_json(422, {"error": "No clear face detected in selfie"})
            return

        self._send_json(200, {"embedding": embedding})


if __name__ == "__main__":
    port = int(os.getenv("SELFIE_SERVICE_PORT", "8081"))
    print(f"Media4Sport Selfie Embedding Service listening on :{port}", flush=True)
    ThreadingHTTPServer(("0.0.0.0", port), SelfieEmbedHandler).serve_forever()
