# Rule 02: Kiến trúc Hybrid (Cloud + PC/NAS) & Bảo mật Hệ thống

Áp dụng bắt buộc cho mọi thiết kế hạ tầng, Backend API, Database và AI Worker của Media4Sport.

## 1. Tách biệt Public Edge (Cloud) và Private Compute/Archive (On-Prem)
- **TUYỆT ĐỐI KHÔNG** host Database chính (`PostgreSQL + pgvector`), API thanh toán, Webhook VietQR hoặc serve ảnh preview cho người dùng cuối từ mạng gia đình (PC/NAS tại nhà).
- **Public Edge (Cloud):** Frontend Next.js (Vercel) + Control API + Supabase (PostgreSQL + pgvector) + Cloudflare R2/CDN.
- **Private Compute (PC GPU riêng):** Chỉ đóng vai trò **Batch Worker kéo job** từ Message Queue qua đường hầm VPN (**Tailscale/WireGuard**) kèm **Worker Token**. Khi mất điện/rớt mạng tại nhà, hệ thống phải tự động fallback sang Cloud GPU (Modal/RunPod) mà không làm gián đoạn web B2C.
- **Private Archive (NAS riêng):** Chỉ dùng làm Staging/Ingestion buffer cho thợ ảnh và Cold Archive / Backup 3-2-1 cho file gốc sau 30–90 ngày.

## 2. Bảo vệ Tài sản Ảnh & Chống tải lậu
- Tách biệt 2 bucket trên Cloudflare R2:
  - `Public Bucket`: Chỉ lưu ảnh preview định dạng **WebP (~150KB)** đã phủ **Tiled Watermark** đều khắp ảnh.
  - `Private Bucket`: Lưu ảnh gốc độ phân giải cao (JPEG/RAW), **không bao giờ** mở truy cập public.
- Chỉ cấp **Signed URL ngắn hạn** (ví dụ: hết hạn sau 10–15 phút) cho file trong `Private Bucket` sau khi xác nhận có bản ghi hợp lệ trong bảng `entitlements`.
- Upload ảnh từ Admin/Thợ ảnh phải đi qua **Presigned Upload URL** trực tiếp lên R2 (hoặc đồng bộ Rclone/FTP qua NAS staging), không truyền file dung lượng lớn qua Control API.

## 3. An toàn Thanh toán & Xử lý Bất đồng bộ
- Webhook thanh toán VietQR (PayOS / SePay) **BẮT BUỘC** xác thực chữ ký (HMAC/checksum) và kiểm tra **Idempotency Key** (mã giao dịch ngân hàng / `provider_tx_id`) trong transaction DB để chống ghi nhận trùng đơn hàng hoặc cấp quyền tải sai.
- Mọi job AI (`ingest`, `watermark`, `bib_ocr`, `face_embed`) phải hỗ trợ **retry có backoff** và **dedup bằng content hash (SHA-256)** để tránh xử lý lặp tốn tài nguyên GPU.
