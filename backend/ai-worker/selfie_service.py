"""
Media4Sport Real-time Selfie Embedding Microservice (Task 3.2 & Decree 13)
- Nhận ảnh Selfie qua RAM, trích xuất vector 512-dim ArcFace và trả về ngay
- TUYỆT ĐỐI KHÔNG lưu ảnh Selfie hay vector lên đĩa (tuân thủ Nghị định 13/2023/NĐ-CP)
"""
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import os

from config import WorkerConfig
from pipeline import Media4SportAiPipeline

cfg = WorkerConfig()
pipeline = Media4SportAiPipeline(cfg)


class SelfieEmbedHandler(BaseHTTPRequestHandler):
    def do_POST(self) -> None:
        if self.path != "/embed-selfie":
            self.send_response(404)
            self.end_headers()
            return

        expected = cfg.worker_auth_token
        if expected and self.headers.get("Authorization") != f"Bearer {expected}":
            self.send_response(401)
            self.end_headers()
            return

        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > 8 * 1024 * 1024:
            self.send_response(400)
            self.end_headers()
            return

        image_bytes = self.rfile.read(length)
        embedding = pipeline.extract_primary_selfie_embedding(image_bytes)
        if embedding is None:
            self.send_response(422)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"error": "No clear face detected in selfie"}).encode())
            return

        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps({"embedding": embedding}).encode())


if __name__ == "__main__":
    port = int(os.getenv("SELFIE_SERVICE_PORT", "8081"))
    print(f"Media4Sport Selfie Embedding Service listening on :{port}")
    HTTPServer(("0.0.0.0", port), SelfieEmbedHandler).serve_forever()
