# SỔ QUẢN TRỊ RỦI RO (RISK REGISTER) — MEDIA4SPORT.COM

*Đồng bộ từ Sheet `Rui Ro & Gate` (Excel v1.2) và Mục 7 Kế hoạch triển khai v1.2.*

| ID | Rủi ro trọng yếu | Mức độ | Biện pháp phòng ngừa & Kế hoạch xử lý (Mitigation) | WBS liên quan | Trạng thái |
| :--- | :--- | :---: | :--- | :---: | :---: |
| **R-01** | Đội chi phí Cloud & GPU (đặc biệt khi sang Video) | **Rất cao** | Tận dụng PC GPU riêng chạy dev/batch; chỉ bật GPU cloud (Modal/RunPod) khi cao điểm. Video chỉ tách 1–2 frame/s + object tracking, resize 720p khi đưa vào AI. | 3.1, 3.2, 5.3 | Đang kiểm soát |
| **R-02** | Sai sót nhận diện số Bib / Khuôn mặt (mờ, ngược sáng) | **TB – Cao** | Tìm kiếm kết hợp Bib + Selfie; gắn cờ `needs_review` cho ảnh confidence thấp để Admin duyệt nhanh. | 3.2, 3.3, 4.1 | Đang thiết kế (1.3) |
| **R-03** | Quá tải băng thông ngày sự kiện | **Cao** | Nén preview WebP (~150KB) + Tiled Watermark qua Cloudflare CDN (0% egress); không serve ảnh từ NAS nhà; dùng Signed URL tải gốc. | 2.1, 2.2, 2.3 | Đang thiết kế (1.2) |
| **R-04** | Pháp lý dữ liệu sinh trắc học (Nghị định 13/2023/NĐ-CP) | **Cao** | Checkbox consent tường minh trước khi tải selfie; tự động xóa vector tạm sau 24h; cổng Takedown Request không cần đăng nhập; Rate Limiting chống quét danh tính. | 1.1, 3.3, 4.2 | Đang thiết kế (1.1) |
| **R-05** | Nghẽn mạng / mất điện ở hạ tầng PC/NAS tại nhà | **Trung bình – Cao** | Chỉ dùng PC/NAS cho batch worker nội bộ & cold archive (3-2-1 backup); tuyệt đối không host DB/API chính tại nhà; auto-fallback sang Cloud GPU. | 1.3, 3.1, 5.2 | Đang thiết kế (1.3) |
| **R-06** | Thất thoát doanh thu (tải lậu / xóa watermark bằng AI) | **Cao** | Tiled Watermark phủ đều toàn ảnh preview; ảnh gốc khóa chặt trong Private Bucket, chỉ cấp Signed URL ngắn hạn sau khi Webhook báo thanh toán thành công. | 1.2, 2.2, 2.3 | Đang thiết kế (1.2) |
| **R-07** | Trễ tiến độ (Solo Founder) | **TB – Cao** | Kỷ luật Scope Freeze; kiểm soát chặt 11 MD Buffer qua Change Request; không làm Desktop App / B2B / AI Video trước Gate 2. | Toàn dự án | Đang kiểm soát |
