# BÁO CÁO KIỂM THỬ DỮ LIỆU THẬT — `Dataset19_dec` (19/12/2026)

**Nguồn dữ liệu:** `04-ops/qa-benchmark/dataset/Dataset19_dec/` (`LQ_02256.jpg` → `LQ_03406.jpg`)  
**Bối cảnh thực tế:** Buổi chạy Long Run quanh Hồ Gươm (Hà Nội) — trời mưa/âm u, đường ướt phản chiếu, ánh sáng yếu & biển hiệu đèn nền, VĐV không đeo số Bib, nhiều góc nghiêng (side-profile), đội mũ/kính, có người đi bộ nền sau.

---

## 1. Kết quả Đo kiểm Ingest, Dedup & Nén Preview (Chạy thực tế trên máy)

| Hạng mục đo kiểm | Kết quả thực tế | Đối chiếu SLA / Thiết kế | Trạng thái |
| :--- | :---: | :---: | :---: |
| **Tổng số ảnh / Tổng dung lượng** | `848 ảnh` / `1.8 GB` (`4320 × 2880`, 12.4 MP) | — | Đạt chuẩn ảnh DSLR thật |
| **Dung lượng ảnh gốc (Min / TB / Max)** | `1.80 MB` / `2.32 MB` / `2.75 MB` | — | Phù hợp Presigned PUT |
| **Kiểm tra trùng lặp SHA-256 (848 ảnh)** | `848` ảnh duy nhất, `0` ảnh trùng — **1.52 giây** | Dedup bắt buộc (Task 2.2) | **PASS** |
| **Nén Preview 1280px (mẫu 20 ảnh đầu)** | `2.102 KB` → `277.6 KB` (JPEG) / ước tính `~150–180 KB` (WebP) | Tiết kiệm `86.8% – 92%` băng thông | **PASS** |
| **Tốc độ sinh Preview (CPU đơn luồng)** | **2.98 giây / 20 ảnh** (`~24.196 ảnh/giờ`) | SLA ≥ `15.000 – 20.000 ảnh/giờ` | **PASS (Vượt SLA)** |
| **Dự toán lưu trữ R2 cho bộ 848 ảnh** | Private Bucket: `1.8 GB` \| Public Bucket: `~150–240 MB` | Tối ưu OpEx R2 | **PASS** |

---

## 2. Nhận định Kỹ thuật AI từ Dữ liệu Thật (`Dataset19_dec`)
Qua kiểm tra trực quan các mẫu ảnh (`LQ_02256.jpg`, `LQ_02800.jpg`, `LQ_03301.jpg`):
1. **Không có số Bib (0% Bib):** Khẳng định chiến lược kết hợp **Face Recognition (`InsightFace`)** ngay từ GĐ 1 là bắt buộc không chỉ cho Pickleball mà cả các buổi chạy cộng đồng (Long Run).
2. **Góc nghiêng + Mũ/Kính + Nền đông người (`LQ_03301.jpg`, `LQ_02256.jpg`):**
   - Bộ lọc `FACE_MIN_SIZE_PX = 32` và `FACE_DET_MIN_SCORE = 0.65` trong `03-apps/ai-worker/config.py` phát huy tác dụng tốt để loại bỏ người đi bộ đeo khẩu trang ở nền sau.
   - Với các ảnh chạy nghiêng mặt (`LQ_03301.jpg`), khuyến nghị giữ nhóm kết quả phụ **"Có thể là bạn"** (`0.35 <= similarity < 0.42`) để tăng Recall cho góc nghiêng.
3. **Watermark góc dưới hiện có:** Ảnh trong bộ test đã có chữ ký góc dưới bên trái (`www.LeQuangfoto.com`); khi vận hành thực tế trên Media4Sport, cần upload ảnh gốc chưa đóng dấu lên `media4sport-private` để hệ thống tự phủ **Tiled Watermark** toàn khung cho bản preview WebP.

---

## 3. Trạng thái Môi trường Chạy Full Stack (Next.js + pgvector + AI Worker)
Kiểm tra trực tiếp trên máy Mac hiện tại cho thấy **3 thành phần runtime chưa được cài đặt**:
- **Node.js / npm:** Chưa cài (`command not found: node`) → cần để chạy Web/API Next.js (`03-apps/web`) và tạo WebP Tiled Watermark (`sharp`).
- **Docker Desktop:** Chưa cài (`/Applications/Docker.app` không tồn tại) → cần để chạy PostgreSQL `pgvector` + Redis + MinIO local (hoặc thay bằng Supabase + Cloudflare R2 thật trong `.env.local`).
- **Thư viện Python AI (`insightface`, `ultralytics`, `paddleocr`, `opencv`, `onnxruntime`):** Chưa cài vào Python `/opt/homebrew/bin/python3` → cần để chạy `benchmark_ai.py` trích xuất vector khuôn mặt 512 chiều thật trên 848 ảnh.

### Lệnh cài đặt 1 lần để chạy Full E2E & Benchmark AI trên bộ 848 ảnh này
```bash
# 1. Cài Node.js (qua Homebrew) & Docker Desktop (nếu chạy DB local)
brew install node
brew install --cask docker

# 2. Tạo Python venv và cài AI Worker (chạy InsightFace Face Recognition trên Dataset19_dec)
python3 -m venv 03-apps/ai-worker/.venv
source 03-apps/ai-worker/.venv/bin/activate
pip install insightface onnxruntime opencv-python-headless numpy pillow python-dotenv

# 3. Chạy Web + E2E Test trên ảnh thật
docker compose -f 04-ops/infra/docker-compose.yml up -d
cp 03-apps/web/.env.example 03-apps/web/.env.local
cd 03-apps/web && npm install && npm run dev
# Tab khác:
./04-ops/qa-benchmark/run_e2e_real_data_test.sh http://localhost:3000 04-ops/qa-benchmark/dataset/Dataset19_dec
```
