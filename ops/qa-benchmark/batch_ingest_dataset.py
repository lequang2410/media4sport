"""
Media4Sport Batch Dataset Ingestor (Multi-threaded, Recursive, Plan v1.4)
Nạp toàn bộ ảnh thật trong thư mục dataset (bao gồm thư mục con & đuôi .jpg/.JPG/.jpeg/.png/.webp):
  1. Tự động ánh xạ tên thư mục con (VD: Khai mac, Thi đấu, 10061024) thành `checkpoint`
  2. Presigned PUT -> MinIO/R2 Private Bucket (chống trùng SHA-256)
  3. Complete -> Sinh WebP Preview (1280px) + Thumb (400px) vào Public Bucket + đẩy Redis Queue
  4. Python AI Worker tự động kéo job & index vào PostgreSQL + pgvector HNSW
"""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import hashlib
import os
from pathlib import Path
import time
from typing import Optional
import requests

try:
    from PIL import Image
except Exception:
    Image = None

BASE_URL = os.getenv("BASE_URL", "http://localhost:3000").rstrip("/")
WORKER_AUTH_TOKEN = os.getenv("WORKER_AUTH_TOKEN", "")
IMG_EXTS = {".jpg", ".jpeg", ".png", ".webp"}


def _auth_headers() -> dict:
    return {"Authorization": f"Bearer {WORKER_AUTH_TOKEN}"} if WORKER_AUTH_TOKEN else {}


def detect_content_type(filepath: Path) -> str:
    ext = filepath.suffix.lower()
    if ext == ".png":
        return "image/png"
    if ext == ".webp":
        return "image/webp"
    return "image/jpeg"


def extract_captured_at(filepath: Path) -> Optional[str]:
    if Image is None:
        return None
    try:
        with Image.open(filepath) as im:
            exif = im.getexif()
            raw_dt = exif.get(36867) or exif.get(306)
            if raw_dt:
                dt = datetime.strptime(str(raw_dt), "%Y:%m:%d %H:%M:%S")
                return dt.replace(tzinfo=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    except Exception:
        return None
    return None


def resolve_checkpoint(root: Path, filepath: Path) -> Optional[str]:
    rel = filepath.relative_to(root)
    if len(rel.parts) > 1:
        return rel.parts[0]
    return None


def ingest_one(root: Path, filepath: Path, event_id: str) -> str:
    data = filepath.read_bytes()
    sha256 = hashlib.sha256(data).hexdigest()
    content_type = detect_content_type(filepath)
    checkpoint = resolve_checkpoint(root, filepath)
    captured_at = extract_captured_at(filepath)

    payload = {
        "event_id": event_id,
        "sha256_hash": sha256,
        "original_filename": filepath.name,
        "ingest_source": "cli",
        "content_type": content_type,
        "file_size_bytes": len(data),
    }
    if checkpoint:
        payload["checkpoint"] = checkpoint
    if captured_at:
        payload["captured_at"] = captured_at

    p = requests.post(
        f"{BASE_URL}/api/admin/uploads/presign",
        json=payload,
        headers=_auth_headers(),
        timeout=30,
    )
    p.raise_for_status()
    presign = p.json()
    if presign.get("duplicate"):
        return "duplicate"

    r_put = requests.put(
        presign["upload_url"],
        data=data,
        headers={"Content-Type": content_type},
        timeout=60,
    )
    r_put.raise_for_status()

    r_comp = requests.post(
        f"{BASE_URL}/api/admin/uploads/complete",
        json={"asset_id": presign["asset_id"], "generate_preview_inline": True},
        headers=_auth_headers(),
        timeout=60,
    )
    r_comp.raise_for_status()
    return "uploaded"


def main() -> None:
    parser = argparse.ArgumentParser(description="Media4Sport Recursive Batch Dataset Ingestor")
    parser.add_argument("--dir", default="ops/qa-benchmark/dataset/Dataset19_dec")
    parser.add_argument("--event-slug", default="", help="Slug sự kiện đích (VD: giai-chay-evnnpt)")
    parser.add_argument("--event-id", default="", help="UUID sự kiện đích (ưu tiên hơn --event-slug)")
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--limit", type=int, default=0, help="0 = toàn bộ ảnh")
    args = parser.parse_args()

    events = requests.get(f"{BASE_URL}/api/events?all=1", timeout=15).json()["events"]
    if not events:
        raise SystemExit("Chưa có sự kiện nào trong DB. Hãy tạo Event tại /admin/events trước.")

    target_event = None
    if args.event_id:
        target_event = next((e for e in events if e["id"] == args.event_id), None)
    elif args.event_slug:
        target_event = next((e for e in events if e["slug"] == args.event_slug), None)
    else:
        target_event = events[0]

    if not target_event:
        raise SystemExit(f"Không tìm thấy sự kiện khớp với slug='{args.event_slug}' / id='{args.event_id}'.")

    event_id = target_event["id"]
    print(f"[Batch Ingest] Target Event: {target_event['name']} ({target_event['slug']} | {event_id})")

    root = Path(args.dir)
    files = sorted(
        [p for p in root.rglob("*") if p.is_file() and p.suffix.lower() in IMG_EXTS]
    )
    if args.limit > 0:
        files = files[: args.limit]
    total = len(files)
    print(f"[Batch Ingest] Found {total} photos (recursive). Starting with {args.workers} parallel threads...")

    t0 = time.perf_counter()
    uploaded = 0
    duplicates = 0
    errors = 0

    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        futures = {pool.submit(ingest_one, root, f, event_id): f for f in files}
        for idx, fut in enumerate(as_completed(futures), start=1):
            try:
                status = fut.result()
                if status == "uploaded":
                    uploaded += 1
                else:
                    duplicates += 1
            except Exception as exc:
                errors += 1
                print(f"  [ERROR] {futures[fut].name}: {exc}")

            if idx % 50 == 0 or idx == total:
                elapsed = time.perf_counter() - t0
                rate = idx / max(elapsed, 1e-6) * 3600
                print(
                    f"  Progress: {idx}/{total} | uploaded={uploaded} dup={duplicates} err={errors} "
                    f"| elapsed={elapsed:.1f}s (~{rate:.0f} photos/h)",
                    flush=True,
                )

    print(
        f"[Batch Ingest] DONE in {time.perf_counter() - t0:.1f}s: "
        f"uploaded={uploaded}, duplicates={duplicates}, errors={errors}",
        flush=True,
    )


if __name__ == "__main__":
    main()
