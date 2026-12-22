"""
Media4Sport AI Benchmark Runner (Task 4.1 — Gate 2 Verification)
Đo độ chính xác Bib OCR (>= 90%), Face Detection/Recognition (>= 95%),
tỷ lệ needs_review và tốc độ xử lý (ảnh/giờ) theo từng điều kiện thực tế
(ngược sáng, mưa, mờ chuyển động, Pickleball).
"""
import argparse
import json
import os
import sys
import time
from collections import defaultdict

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../../backend/ai-worker")))
from config import WorkerConfig
from pipeline import Media4SportAiPipeline


def run_benchmark(manifest_path: str, images_dir: str) -> None:
    with open(manifest_path, "r", encoding="utf-8") as f:
        dataset = json.load(f)

    cfg = WorkerConfig()
    pipeline = Media4SportAiPipeline(cfg)

    total_bib_gt = 0
    total_bib_tp = 0
    total_face_gt = 0
    total_face_tp = 0
    needs_review_count = 0
    by_condition = defaultdict(lambda: {"images": 0, "bib_tp": 0, "bib_gt": 0})

    start_time = time.perf_counter()
    processed = 0

    for item in dataset:
        img_path = os.path.join(images_dir, item["filename"])
        if not os.path.exists(img_path):
            continue

        with open(img_path, "rb") as f:
            img_bytes = f.read()

        res = pipeline.process_image(img_bytes)
        processed += 1

        condition = item.get("condition", "normal")
        by_condition[condition]["images"] += 1

        gt_bibs = set(item.get("bibs", []))
        pred_bibs = {b["bib_number"] for b in res["bib_detections"] if b["bib_number"] != "UNREAD"}
        needs_review_count += sum(1 for b in res["bib_detections"] if b["needs_review"])

        tp_bib = len(gt_bibs & pred_bibs)
        total_bib_gt += len(gt_bibs)
        total_bib_tp += tp_bib
        by_condition[condition]["bib_gt"] += len(gt_bibs)
        by_condition[condition]["bib_tp"] += tp_bib

        gt_faces = int(item.get("face_count", 0))
        pred_faces = len(res["face_embeddings"])
        total_face_gt += gt_faces
        total_face_tp += min(gt_faces, pred_faces)

    elapsed = max(time.perf_counter() - start_time, 1e-6)
    throughput_per_hour = (processed / elapsed) * 3600
    bib_acc = (total_bib_tp / total_bib_gt * 100) if total_bib_gt else 100.0
    face_acc = (total_face_tp / total_face_gt * 100) if total_face_gt else 100.0

    report = {
        "processed_images": processed,
        "elapsed_seconds": round(elapsed, 2),
        "throughput_photos_per_hour": round(throughput_per_hour, 1),
        "bib_accuracy_pct": round(bib_acc, 2),
        "face_recall_pct": round(face_acc, 2),
        "needs_review_flagged": needs_review_count,
        "sla_check": {
            "bib_ge_90": bib_acc >= 90.0,
            "face_ge_95": face_acc >= 95.0,
            "throughput_ge_15000": throughput_per_hour >= 15000,
        },
        "by_condition": dict(by_condition),
    }

    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Media4Sport AI Benchmark Runner")
    parser.add_argument("--manifest", default="ops/qa-benchmark/sample_ground_truth.json")
    parser.add_argument("--images-dir", default="ops/qa-benchmark/dataset")
    args = parser.parse_args()
    run_benchmark(args.manifest, args.images_dir)
