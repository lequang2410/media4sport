# Rule 03: Tuân thủ Pháp lý Dữ liệu Sinh trắc học (Nghị định 13/2023/NĐ-CP)

Dữ liệu khuôn mặt (Face Embedding / ảnh Selfie) là **dữ liệu cá nhân nhạy cảm** theo Nghị định 13/2023/NĐ-CP của Việt Nam. Mọi tính năng liên quan đến Face Recognition bắt buộc tuân thủ các quy định sau:

## 1. Đồng thuận tường minh (Explicit Consent)
- Trước khi cho phép người dùng tải ảnh Selfie để tìm kiếm, giao diện **BẮT BUỘC** hiển thị checkbox đồng ý rõ ràng (không tự động tick sẵn) giải thích mục đích trích xuất đặc trưng khuôn mặt chỉ để tìm ảnh trong giải đấu.
- Ghi nhận dấu vết đồng ý (`consent_timestamp`, `ip_hash` hoặc `session_id`) khi gửi yêu cầu tìm kiếm Selfie.

## 2. Giới hạn lưu trữ dữ liệu tạm (24h Auto-Deletion)
- Ảnh Selfie người dùng tải lên để tìm kiếm và vector khuôn mặt tạm thời (`temp_selfie_embeddings`) **KHÔNG** được lưu trữ lâu dài.
- Phải có cơ chế tự động xóa vĩnh viễn sau tối đa **24 giờ** (khuyến nghị xóa ngay sau khi trả kết quả hoặc đặt TTL ≤ 24h trong Redis/DB cron).

## 3. Chống lạm dụng & Quét danh tính (Anti-Scraping)
- Endpoint tìm kiếm bằng Selfie bắt buộc có **Rate Limiting** chặt chẽ theo IP/Session (ví dụ: tối đa 10 lượt/phút, 30 lượt/giờ) và giới hạn phạm vi tìm kiếm trong 1 `event_id` cụ thể (không cho tìm kiếm xuyên toàn bộ hệ thống).

## 4. Quyền yêu cầu gỡ/ẩn ảnh (Takedown Request)
- Cung cấp cổng **Yêu cầu gỡ/làm mờ ảnh** công khai, **không yêu cầu đăng nhập**, dễ tìm từ trang xem ảnh và footer.
- Mọi yêu cầu phải được lưu vào bảng `takedown_requests` với trạng thái theo dõi và SLA xử lý rõ ràng (ẩn ngay hoặc xử lý trong vòng 24 giờ sau xác minh).
