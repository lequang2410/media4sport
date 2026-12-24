"""
Media4Sport AI Static Photo Pipeline (Task 3.2)
- Bib OCR: YOLOv8 (Bib Region Detection) + PaddleOCR (Text Recognition)
- Face Recognition: InsightFace (buffalo_l / ArcFace 512-dim normalized vector)
"""
import logging
import os
import re
from typing import Any, Dict, List, Optional

import cv2
import numpy as np

from config import WorkerConfig

logger = logging.getLogger("m4s-pipeline")
BIB_CLEAN_RE = re.compile(r"[^A-Z0-9]")
# Số Bib thể thao chuẩn: 2-6 chữ số thuần (VD: 512, 2031, 5028) hoặc 1-2 chữ cái + 3-6 số (VD: A83836, FM1042)
BIB_STRICT_RE = re.compile(r"^(?:[A-Z]{1,2}\d{3,6}|\d{2,6})$")


class Media4SportAiPipeline:
    def __init__(self, cfg: WorkerConfig) -> None:
        self.cfg = cfg
        self._yolo = None
        self._ocr = None
        self._ocr_backend: Optional[str] = None
        self._face_app = None
        self._init_models()

    def _init_models(self) -> None:
        # 1. YOLOv8 Bib Detector (lazy-safe nếu chưa đặt weights custom)
        try:
            from ultralytics import YOLO

            if os.path.exists(self.cfg.yolo_bib_model_path):
                self._yolo = YOLO(self.cfg.yolo_bib_model_path)
                logger.info("Loaded YOLOv8 Bib model: %s", self.cfg.yolo_bib_model_path)
            else:
                logger.warning(
                    "YOLO Bib weights not found at %s; running PaddleOCR fallback mode.",
                    self.cfg.yolo_bib_model_path,
                )
        except Exception as exc:
            logger.warning("Ultralytics YOLO unavailable: %s", exc)

        # 2. OCR Engine: ưu tiên PaddleOCR (CUDA/Linux), tự động fallback sang RapidOCR (ONNX/macOS Apple Silicon)
        try:
            from paddleocr import PaddleOCR

            self._ocr = PaddleOCR(use_angle_cls=True, lang="en", show_log=False)
            self._ocr_backend = "paddleocr"
            logger.info("Loaded PaddleOCR engine.")
        except Exception as exc:
            logger.info("PaddleOCR unavailable (%s); trying RapidOCR ONNX...", exc)
            try:
                from rapidocr_onnxruntime import RapidOCR

                self._ocr = RapidOCR()
                self._ocr_backend = "rapidocr"
                logger.info("Loaded RapidOCR (ONNX) engine.")
            except Exception as exc2:
                logger.warning("RapidOCR unavailable: %s", exc2)

        # 3. InsightFace (ArcFace 512-dim)
        try:
            from insightface.app import FaceAnalysis

            self._face_app = FaceAnalysis(
                name="buffalo_l",
                providers=["CUDAExecutionProvider", "CoreMLExecutionProvider", "CPUExecutionProvider"],
            )
            self._face_app.prepare(ctx_id=0, det_size=(640, 640))
            logger.info("Loaded InsightFace (buffalo_l) engine.")
        except Exception as exc:
            logger.warning("InsightFace unavailable: %s", exc)

    @staticmethod
    def _decode_image(image_bytes: bytes) -> np.ndarray:
        # Ưu tiên Pillow exif_transpose để ảnh chụp dọc (EXIF rotation 90°/270°) luôn đứng thẳng trước khi OCR Bib
        try:
            import io
            from PIL import Image, ImageOps

            with Image.open(io.BytesIO(image_bytes)) as pil_im:
                upright = ImageOps.exif_transpose(pil_im).convert("RGB")
                return cv2.cvtColor(np.array(upright), cv2.COLOR_RGB2BGR)
        except Exception:
            arr = np.frombuffer(image_bytes, dtype=np.uint8)
            img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
            if img is None:
                raise ValueError("Unable to decode image bytes")
            return img

    @staticmethod
    def _normalize_bib(raw_text: str) -> str:
        cleaned = BIB_CLEAN_RE.sub("", raw_text.upper().strip())
        if BIB_STRICT_RE.match(cleaned):
            # Loại bỏ các số quá ngắn dễ nhầm (như số sân 04, giờ, km 5K/10K đã bị regex loại chữ K ở cuối)
            return cleaned
        return ""

    def _run_ocr_lines(self, img_crop: np.ndarray) -> List[tuple[List[List[float]], str, float]]:
        """Trả về danh sách (polygon_4pts, text, score) chuẩn hóa giữa PaddleOCR và RapidOCR."""
        lines: List[tuple[List[List[float]], str, float]] = []
        if self._ocr is None:
            return lines

        if self._ocr_backend == "paddleocr":
            ocr_result = self._ocr.ocr(img_crop, cls=True)
            if ocr_result and ocr_result[0]:
                for line in ocr_result[0]:
                    poly, (text, score) = line[0], line[1]
                    lines.append((poly, str(text), float(score)))
        elif self._ocr_backend == "rapidocr":
            ocr_result, _ = self._ocr(img_crop)
            if ocr_result:
                for line in ocr_result:
                    poly, text, score = line[0], line[1], line[2]
                    lines.append((poly, str(text), float(score)))
        return lines

    def detect_bibs(self, img: np.ndarray) -> List[Dict[str, Any]]:
        if self._ocr is None:
            return []

        h, w = img.shape[:2]
        detections: List[Dict[str, Any]] = []

        if self._yolo is not None:
            preds = self._yolo.predict(img, conf=0.45, verbose=False)
            for pred in preds:
                for box in pred.boxes:
                    x1, y1, x2, y2 = [int(v) for v in box.xyxy[0].tolist()]
                    det_conf = float(box.conf[0].item())
                    crop = img[max(0, y1) : min(h, y2), max(0, x1) : min(w, x2)]
                    if crop.size == 0:
                        continue
                    bbox = {
                        "x": round(x1 / w, 4),
                        "y": round(y1 / h, 4),
                        "w": round((x2 - x1) / w, 4),
                        "h": round((y2 - y1) / h, 4),
                    }
                    best_text, best_conf = "", 0.0
                    for _, text, score in self._run_ocr_lines(crop):
                        norm = self._normalize_bib(text)
                        if norm and score > best_conf:
                            best_text, best_conf = norm, score
                    combined_conf = round(min(det_conf, best_conf), 4) if best_text else 0.0
                    if best_text and combined_conf >= self.cfg.bib_auto_accept_conf:
                        detections.append({"bib_number": best_text, "bbox": bbox, "confidence": combined_conf, "needs_review": False})
                    elif best_text and combined_conf >= self.cfg.bib_review_min_conf:
                        detections.append({"bib_number": best_text, "bbox": bbox, "confidence": combined_conf, "needs_review": True})
                    elif det_conf >= 0.60:
                        detections.append({"bib_number": "UNREAD", "bbox": bbox, "confidence": round(combined_conf, 4), "needs_review": True})
            return detections

        # Fallback không có YOLOv8 custom weights: quét toàn ảnh (resize max 2200px để đọc rõ Bib ở xa)
        # và trích xuất tất cả các số Bib xuất hiện trong khung hình kèm bbox riêng từng biển Bib.
        scale = 1.0
        ocr_img = img
        max_dim = max(h, w)
        if max_dim > 2200:
            scale = 2200.0 / max_dim
            ocr_img = cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)

        oh, ow = ocr_img.shape[:2]
        seen_bibs: Dict[str, Dict[str, Any]] = {}
        for poly, text, score in self._run_ocr_lines(ocr_img):
            norm = self._normalize_bib(text)
            if not norm or score < self.cfg.bib_review_min_conf:
                continue
            xs = [pt[0] for pt in poly]
            ys = [pt[1] for pt in poly]
            x1, x2 = max(0.0, min(xs)), min(float(ow), max(xs))
            y1, y2 = max(0.0, min(ys)), min(float(oh), max(ys))
            # Lọc bỏ các số quá lớn ở trên cùng ảnh (dễ là số sân / banner cổng xuất phát)
            bbox_w_ratio = (x2 - x1) / ow
            bbox_h_ratio = (y2 - y1) / oh
            if bbox_h_ratio > 0.20 or bbox_w_ratio > 0.35:
                continue
            conf = round(score, 4)
            entry = {
                "bib_number": norm,
                "bbox": {
                    "x": round(x1 / ow, 4),
                    "y": round(y1 / oh, 4),
                    "w": round(bbox_w_ratio, 4),
                    "h": round(bbox_h_ratio, 4),
                },
                "confidence": conf,
                "needs_review": conf < self.cfg.bib_auto_accept_conf,
            }
            if norm not in seen_bibs or conf > seen_bibs[norm]["confidence"]:
                seen_bibs[norm] = entry

        return list(seen_bibs.values())

    def extract_faces(self, img: np.ndarray) -> List[Dict[str, Any]]:
        if self._face_app is None:
            return []

        h, w = img.shape[:2]
        faces = self._face_app.get(img)
        results: List[Dict[str, Any]] = []

        for face in faces:
            det_score = float(getattr(face, "det_score", 0.0))
            if det_score < self.cfg.face_det_min_score:
                continue

            x1, y1, x2, y2 = [float(v) for v in face.bbox.tolist()]
            if (x2 - x1) < self.cfg.face_min_size_px or (y2 - y1) < self.cfg.face_min_size_px:
                continue

            emb = face.normed_embedding
            if emb is None or len(emb) != 512:
                continue

            results.append(
                {
                    "bbox": {
                        "x": round(max(0.0, x1) / w, 4),
                        "y": round(max(0.0, y1) / h, 4),
                        "w": round(max(0.0, x2 - x1) / w, 4),
                        "h": round(max(0.0, y2 - y1) / h, 4),
                    },
                    "embedding": [round(float(v), 6) for v in emb.tolist()],
                    "confidence": round(det_score, 4),
                    "needs_review": False,
                }
            )

        return results

    def process_image(
        self,
        image_bytes: bytes,
        skip_bib_ocr: bool = False,
        skip_face_embed: bool = False,
    ) -> Dict[str, Any]:
        img = self._decode_image(image_bytes)
        return {
            "bib_detections": [] if skip_bib_ocr else self.detect_bibs(img),
            "face_embeddings": [] if skip_face_embed else self.extract_faces(img),
        }

    def extract_primary_selfie_embedding(self, image_bytes: bytes) -> Optional[List[float]]:
        """
        Trích xuất vector 512 chiều từ ảnh Selfie (xử lý hoàn toàn trên RAM, không lưu ổ cứng
        để tuân thủ Nghị định 13/2023/NĐ-CP).
        """
        img = self._decode_image(image_bytes)
        faces = self.extract_faces(img)
        if not faces:
            return None
        # Chọn khuôn mặt có diện tích bbox lớn nhất (khuôn mặt chính trong ảnh selfie)
        faces.sort(key=lambda f: f["bbox"]["w"] * f["bbox"]["h"], reverse=True)
        return faces[0]["embedding"]
