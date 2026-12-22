# SOP CHĂM SÓC KHÁCH HÀNG (CSKH) & XỬ LÝ GỠ ẢNH (TASK 5.1)

## 1. Quy trình Xử lý 4 Tình huống CSKH Phổ biến

| Tình huống | Nguyên nhân | Cách xử lý chuẩn (SLA) |
| :--- | :--- | :--- |
| **1. Đã chuyển khoản VietQR nhưng chưa mở khóa** | Khách ghi sai nội dung chuyển khoản hoặc chuyển thiếu tiền (`underpaid`) | Kiểm tra sao kê + bảng `orders`. Nếu đủ tiền → bấm xác nhận thủ công (`status='paid'`, tạo `entitlements`) trong **15 phút**. Nếu thiếu → hướng dẫn chuyển bổ sung hoặc hoàn tiền 100%. |
| **2. Khách đóng nhầm trình duyệt / mất link tải** | Guest checkout không đăng nhập | Hướng dẫn khách vào trang **Tra cứu đơn hàng** hoặc gửi lại link kèm `access_token` qua Email/Zalo đã đặt hàng (miễn phí tải lại trong 30 ngày). |
| **3. Không lưu được ảnh vào Thư viện iOS** | Trình duyệt Zalo/Facebook In-App Browser chặn tải file | Hướng dẫn bấm dấu `...` → **"Mở bằng Safari"**, sau đó bấm nút tải hoặc nhấn giữ ảnh gốc → **"Lưu vào Ảnh"**. |
| **4. Yêu cầu hoàn tiền** | Chuyển trùng 2 lần / file lỗi | Kiểm tra `entitlements.download_count == 0` (hoặc giao dịch trùng) → hoàn tiền chuyển khoản trong **24–48 giờ làm việc**. |

---

## 2. Quy trình Xử lý Yêu cầu Gỡ Ảnh (Takedown — Nghị định 13/2023/NĐ-CP)
1. Nhận thông báo tức thì từ Telegram Bot (ưu tiên **2–4h** cho ảnh nhạy cảm/trẻ em; **≤ 24h** cho yêu cầu thường).
2. Xác minh `asset_id` trong bảng `takedown_requests`.
3. Thực thi 4 bước kỹ thuật bắt buộc:
   - Đặt `media_assets.is_hidden = TRUE`.
   - Xóa các bản ghi tương ứng trong `face_embeddings` và `bib_detections`.
   - Xóa file preview tương ứng trên bucket `media4sport-public`.
   - Gọi **Cloudflare Cache Purge** cho URL preview `https://cdn.media4sport.com/events/...`.
4. Cập nhật `takedown_requests.status = 'resolved', resolved_at = NOW()` và gửi Email/tin nhắn xác nhận hoàn tất cho VĐV.
