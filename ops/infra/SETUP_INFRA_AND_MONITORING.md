# HƯỚNG DẪN KHỞI TẠO HẠ TẦNG CLOUD & MONITORING CƠ BẢN (TASK 2.1)

**Mục tiêu:** Dựng xong toàn bộ Public Edge & Core trên Cloud (0% phụ thuộc mạng gia đình) và môi trường dev local chạy 1 lệnh.

---

## 1. Chạy Môi trường Dev Local (1 lệnh với Docker)
```bash
# 1. Khởi chạy PostgreSQL+pgvector, Redis và MinIO (giả lập R2 2 bucket Public/Private)
docker compose -f ops/infra/docker-compose.yml up -d

# 2. Thiết lập biến môi trường web (Frontend + API)
cp frontend/.env.example frontend/.env.local

# 3. Cài đặt dependencies và chạy Next.js
cd frontend && npm install && npm run dev

# 4. Kiểm tra Healthcheck (PostgreSQL + pgvector + R2 Buckets)
curl http://localhost:3000/api/health
```

---

## 2. Provision Hạ tầng Production (Cloud / Managed)

### 2.1. Database — Supabase (`PostgreSQL + pgvector`)
1. Tạo Project mới trên Supabase (Region khuyến nghị: **Singapore `ap-southeast-1`** để ping từ Việt Nam thấp nhất).
2. Vào **SQL Editor** và chạy lần lượt:
   - `database/migrations/0001_initial_schema.sql`
   - (Tùy chọn test) `database/migrations/0002_seed_sample_event.sql`
3. Lấy Connection String dạng **Transaction Pooler (port 6543)** hoặc **Session Pooler** dán vào `DATABASE_URL` trên Vercel.

### 2.2. Object Storage & CDN — Cloudflare R2
1. Tạo 2 bucket riêng biệt trên Cloudflare R2 (Location Hint: **APAC**):
   - `media4sport-public` → Bật **Custom Domain** `cdn.media4sport.com` (chỉ chứa ảnh WebP đã phủ Tiled Watermark).
   - `media4sport-private` → **GIỮ PRIVATE 100%** (tuyệt đối không gắn public domain).
2. Áp dụng file [r2-cors-policy.json](../../storage/r2-cors-policy.json) cho bucket `media4sport-private` để trình duyệt Admin upload trực tiếp qua Presigned PUT URL.
3. Tạo R2 API Token quyền `Object Read & Write` giới hạn đúng 2 bucket trên → điền `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_ENDPOINT` (`https://<account_id>.r2.cloudflarestorage.com`) và `R2_FORCE_PATH_STYLE=false`.

### 2.3. Frontend & Control API — Vercel
1. Kết nối GitHub repo vào Vercel, đặt **Root Directory** = `frontend`.
2. Nhập đầy đủ biến môi trường từ `frontend/.env.example`.
3. Gắn domain `media4sport.com` qua Cloudflare DNS.

---

## 3. Monitoring & Alerting Cơ bản
1. **Uptime Monitor (Miễn phí):** Tạo monitor trên **UptimeRobot** hoặc **BetterStack** kiểm tra `GET https://media4sport.com/api/health` mỗi **5 phút**.
   - Nếu HTTP status ≠ `200` (VD: DB mất kết nối, thiếu extension `pgvector`, hoặc lỗi R2 bucket) → bắn cảnh báo ngay vào **Telegram / Email**.
2. **Structured Logging:** Toàn bộ API sử dụng `src/lib/logger.ts` xuất JSON logs chuẩn để lọc nhanh trên **Vercel Logs** (có thể nối Axiom/Sentry ở Task 5.1).
