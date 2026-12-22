# SOP BACKUP NAS 3-2-1 & KHÔI PHỤC THẢM HỌA (TASK 4.3)

## 1. Quy tắc Backup 3-2-1 cho Tài sản Ảnh Gốc
- **Bản sao 1 (Cloud Hot — 30 đến 90 ngày):** Bucket `media4sport-private` trên Cloudflare R2.
- **Bản sao 2 (On-Prem NAS RAID):** Đồng bộ tự động về NAS riêng (`/volume1/media4sport/archive/events/<event_id>/`) có RAID-1/SHR chống hỏng 1 ổ cứng.
- **Bản sao 3 (Offsite / Cold Offline):** Ổ cứng gắn ngoài lưu tách biệt vật lý (cập nhật sau mỗi giải lớn) hoặc bucket archive giá rẻ (Backblaze B2 / Glacier) cho dữ liệu Database dump hàng ngày.

## 2. Backup Database (`PostgreSQL + pgvector`)
- Bật Automated Daily Backups trên Supabase (Point-in-Time Recovery khi có doanh thu ổn định).
- Cron hàng đêm xuất `pg_dump` schema + bảng nghiệp vụ (`events`, `orders`, `entitlements`, `takedown_requests`) lưu về NAS.

## 3. Quy trình Khôi phục Ảnh từ NAS Cold Archive (Khi khách yêu cầu sau 90 ngày)
1. Tìm `nas_archive_path` từ bảng `media_assets`.
2. Dùng `rclone copy` đẩy lại file gốc lên `media4sport-private` đúng `r2_original_key`.
3. Cập nhật `media_assets.storage_tier = 'hot_r2'` và gia hạn `entitlements.expires_at = NOW() + INTERVAL '7 days'`.
4. Gửi lại link tải đơn hàng cho VĐV trong vòng 24 giờ.
