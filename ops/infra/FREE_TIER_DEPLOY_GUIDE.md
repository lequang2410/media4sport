# HƯỚNG DẪN TRIỂN KHAI & CHẠY THỬ MẠNG THỰC TẾ MIỄN PHÍ (ZERO-COST STACK — WBS 7)

Tài liệu hướng dẫn từng bước đưa **Media4Sport.com** lên mạng Internet thực tế với **chi phí hạ tầng 0đ/tháng**, tuân thủ tuyệt đối **Rule 02** (tách Public Edge trên Cloud khỏi PC AI Worker tại nhà) và **Rule 03** (Nghị định 13/2023/NĐ-CP).

---

## 1. Kiến trúc Zero-Cost Stack (0đ/tháng)

| Thành phần | Dịch vụ Miễn phí | Hạn mức Free Tier | Vai trò |
| :--- | :--- | :--- | :--- |
| **Web B2C + Admin + API** | **Vercel Hobby** (`regions: sin1`) | 100GB bandwidth/tháng, HTTPS tự động | Host toàn bộ `frontend/` |
| **Database (`pgvector`)** | **Supabase Free Tier** | 500MB DB, hỗ trợ HNSW 512-dim | Lưu events, orders, face embeddings, bibs |
| **Lưu trữ ảnh & CDN** | **Cloudflare R2 Free Tier** | **10GB/tháng, 0đ Egress** | 2 bucket: `media4sport-public` & `media4sport-private` |
| **Queue & Rate Limit** | **Upstash Redis Free Tier** | 10.000 commands/ngày, TLS (`rediss://`) | Hàng đợi AI + Rate limit tìm Selfie |
| **AI Worker & Selfie AI** | **PC/Mac cá nhân + Cloudflare Tunnel** | 0đ GPU Cloud | Chạy `worker.py` & `selfie_service.py` RAM-only |
| **Giám sát & Giữ DB thức** | **UptimeRobot Free + Telegram Bot** | Ping 5 phút/lần | Giữ Supabase không bị auto-pause & cảnh báo sự cố |

---

## 2. Quy trình Triển khai Từng Bước (WBS 7.1 → 7.2)

### Bước 1: Khởi tạo Database trên Supabase Free Tier
1. Tạo dự án mới trên [supabase.com](https://supabase.com) tại khu vực **Southeast Asia (Singapore)**.
2. Lấy chuỗi kết nối **Direct Connection** (để chạy migration) và **Transaction Pooler (cổng `6543`)** (để điền vào Vercel `DATABASE_URL`).
3. Chạy 1 lệnh duy nhất để đẩy toàn bộ schema `0001 → 0005` và bật `pgvector`:
   ```bash
   DATABASE_URL="postgresql://postgres:<PASSWORD>@db.<PROJECT_REF>.supabase.co:5432/postgres?sslmode=require" \
   bash ops/infra/apply_supabase_migrations.sh
   ```

### Bước 2: Khởi tạo 2 Bucket trên Cloudflare R2 Free Tier
1. Tại Cloudflare Dashboard → **R2 Object Storage**, tạo 2 bucket:
   - `media4sport-public`: Bật **Public Development URL** (`https://pub-xxx.r2.dev`) để làm `R2_PUBLIC_CDN_URL`.
   - `media4sport-private`: **TUYỆT ĐỐI KHÔNG** bật Public Access (chỉ truy cập qua Signed URL 15 phút).
2. Vào **Settings → CORS Policy** của cả 2 bucket và dán nội dung từ file [r2_cors_policy.json](file:///Users/lequang/Desktop/Project%20Antigravity/Media4sport/ops/infra/r2_cors_policy.json) để trình duyệt Admin upload ảnh trực tiếp qua Presigned PUT không bị lỗi CORS.
3. Tạo **R2 API Token** (quyền `Object Read & Write`) để lấy `R2_ACCESS_KEY_ID` và `R2_SECRET_ACCESS_KEY`.

### Bước 3: Khởi tạo Upstash Redis Free Tier
1. Tạo Redis Database miễn phí tại [console.upstash.com](https://console.upstash.com) (vùng **Singapore `ap-southeast-1`**).
2. Copy chuỗi kết nối **TLS (`rediss://default:...@...upstash.io:6379`)** để điền vào `REDIS_URL`.

### Bước 4: Khởi động Home AI Worker + Selfie Service + Cloudflare Tunnel
1. Sao chép [backend/ai-worker/.env.free-tier.example](file:///Users/lequang/Desktop/Project%20Antigravity/Media4sport/backend/ai-worker/.env.free-tier.example) thành `backend/ai-worker/.env` và điền thông tin Upstash Redis, R2, và `WORKER_AUTH_TOKEN`.
2. Cài `cloudflared` (nếu chưa có): `brew install cloudflared`.
3. Khởi chạy đồng bộ Selfie Service + AI Worker + Tunnel (tự động giữ máy Mac không ngủ bằng `caffeinate`):
   ```bash
   bash ops/infra/start_home_worker_tunnel.sh
   ```
4. Copy URL `https://<random>.trycloudflare.com` hiện trên terminal (nếu có tên miền riêng trên Cloudflare, có thể dùng Named Tunnel để giữ URL cố định).

### Bước 5: Triển khai Web lên Vercel Hobby (Free)
1. Push repository lên GitHub → Import vào [vercel.com](https://vercel.com) với **Root Directory = `frontend`**.
2. File [frontend/vercel.json](file:///Users/lequang/Desktop/Project%20Antigravity/Media4sport/frontend/vercel.json) đã tự cấu hình vùng máy chủ **`sin1` (Singapore)** và các security header chuẩn.
3. Vào **Project Settings → Environment Variables**, điền toàn bộ biến theo mẫu [frontend/.env.production.example](file:///Users/lequang/Desktop/Project%20Antigravity/Media4sport/frontend/.env.production.example) (nhớ tạo `ADMIN_SESSION_SECRET` và `WORKER_AUTH_TOKEN` bằng `openssl rand -hex 32`).
4. Nhấn **Deploy**.

### Bước 6: Bật Giám sát & Giữ DB luôn thức (UptimeRobot Free)
1. Tạo 2 HTTP Monitor miễn phí (chu kỳ 5 phút) trên [uptimerobot.com](https://uptimerobot.com):
   - **Monitor 1 (Keep-alive):** `GET https://<your-app>.vercel.app/api/health`
   - **Monitor 2 (Watchdog + Telegram Alert):** `GET https://<your-app>.vercel.app/api/internal/monitor` kèm header `Authorization: Bearer <WORKER_AUTH_TOKEN>`.

---

## 3. Chạy thử Thực tế (Live Pilot) & Nghiệm thu (WBS 7.3)

### 3.1. Chạy script kiểm chứng tự động qua mạng Internet
```bash
node ops/qa-benchmark/verify_live_pilot.mjs https://<your-app>.vercel.app
```
Kỳ vọng **6/6 PASS**:
- `/api/health?deep=1` trả `DB=true (pgvector)`, `R2=true`, `SelfieTunnel=true`.
- Tìm kiếm Bib `< 1.5s`.
- `/api/search/selfie-upload` chặn đúng HTTP `400` khi chưa tick đồng thuận Nghị định 13.
- `/admin` tự động redirect về `/admin/login`.
- `/takedown` truy cập công khai HTTP `200`.

### 3.2. Kịch bản Test thực địa trên điện thoại 4G/Wi-Fi
1. Đăng nhập `/admin` trên điện thoại/máy tính → Tạo sự kiện chạy thử (chế độ **Miễn phí 0đ** hoặc **Thu phí VietQR**).
2. Tải thử **50–200 ảnh giải thật** trực tiếp từ trình duyệt (Upload Center — tab Máy tính) → kiểm tra `worker.py` tại nhà tự động nhận job, chạy InsightFace + Bib OCR và báo `done`.
3. Mở link công khai trên **iOS Safari & Android Chrome (dùng 4G)** → Tick đồng thuận Nghị định 13 → Chụp Selfie trực tiếp → Kiểm tra ảnh trả về `< 1.5s` → Vuốt xem Lightbox → Nhận ảnh gốc không watermark qua Signed URL.
4. Thử gửi 1 yêu cầu gỡ ảnh tại `/takedown` từ nút trong Lightbox và kiểm tra yêu cầu xuất hiện trong Admin.

---

## 4. Ngưỡng Chuyển đổi sang Gói Trả phí (Khi thương mại hóa)
- **Supabase (`500MB`):** Nâng lên Pro (`$25/tháng`) khi vượt `~40.000` ảnh đã index hoặc cần Point-in-Time Recovery.
- **Cloudflare R2 (`10GB`):** Tự động chuyển sang pay-as-you-go (`$0.015/GB/tháng`, vẫn **0đ phí egress**) — cực rẻ (~`$1.5/tháng` cho 100GB).
- **Upstash Redis (`10k cmds/ngày`):** Nâng Pay-as-you-go khi chạy nhiều worker song song ngày giải lớn.
- **Vercel Hobby:** Nâng lên Pro (`$20/tháng`) khi cần timeout serverless `> 10s` hoặc traffic thương mại lớn.
