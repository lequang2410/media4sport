# NHẬT KÝ YÊU CẦU THAY ĐỔI (CHANGE REQUEST LOG)

*Quản lý mọi thay đổi phạm vi, ước lượng Manday và sử dụng quỹ **11 MD Buffer**.*

## Quỹ Buffer dự phòng
- **Tổng Buffer ban đầu:** `11.0 MD`
- **Đã sử dụng / cấp phát:** `4.0 MD` (`0.5 MD` hoàn thành + `3.5 MD` đã phê duyệt chờ triển khai)
- **Còn lại:** `7.0 MD`

## Danh sách Change Request

| Mã CR | Ngày đề xuất | Hạng mục liên quan | Mô tả thay đổi / Sai lệch | Tác động MD | Phê duyệt | Trạng thái |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| **CR-001** | 19/12/2026 | Tổng MD v1.2 → v2.0 | Chốt tổng khối lượng theo công thức bảng WBS Excel: **86 MD** (`75 MD` thuần + `11 MD` buffer), đồng bộ ngày bắt đầu `21/12/2026`. | 0 MD (chốt baseline) | Đã chốt (v2.0) | Đóng (Closed) |
| **CR-002** | 21/12/2026 | WBS 1.1, 1.2, 2.2, 2.3 | Bổ sung lựa chọn chế độ phát hành sự kiện (`pricing_mode`: `paid` — bán theo định giá nhập tay / `free` — tặng miễn phí cho VĐV) khi Admin khởi tạo Event. Sự kiện `free` tự cấp `entitlements` 0đ bỏ qua VietQR. | 0.5 MD (dùng từ Buffer) | Đã phê duyệt (Founder) | Hoàn thành |
| **CR-003** | 21/12/2026 | WBS 1.2, 6.1 (Plan v1.4 → v1.5) | Tiếp thu phân tích đối thủ BibPix: (1) **CR-003a (`1.0 MD` — Hoàn thành):** Migration `0004` mở rộng `events` (`organizer`, `categories` JSONB), `media_assets` (`photographer_id`, `checkpoint`, `r2_thumb_key`), `order_items` (`asset_id` nullable, `item_type`, `metadata` JSONB) + cập nhật API upload/events & `batch_ingest_dataset.py` đệ quy; (2) **CR-003b (`2.5 MD` — Chờ triển khai tại WBS `6.1`):** Quick-Win Upsell Khung Finisher/Poster (4:5, 9:16) & Finish Clip 9:16 ghép từ ảnh tĩnh. | 3.5 MD (trích từ Buffer) | Đã phê duyệt (Founder) | Đang triển khai (xong 003a) |
| **CR-004** | 22/12/2026 | WBS 5.2 → 5.9 & GĐ 6 (Plan v1.5) | Nâng cấp Admin Workspace & Multi-Source Ingestion: (1) Admin 4 tab (`Tổng quan` ≤30 sự kiện gần đây, `Sự kiện & album`, `Đơn hàng`, `Doanh thu`); (2) Setup chi tiết Album 5 sub-tabs (`Tổng quan`, `Chỉnh sửa`, `Logo riêng` 6 vị trí + căn lề `px` cho preview/download, `Tên miền`, `Kinh doanh`); (3) Upload chủ động 3 nguồn (`Máy tính`, `Google Drive` link công khai/Service Account, `SFTP` FileZilla/Cyberduck) + Chế độ trực tiếp. Đẩy các task cuối GĐ 5 cũ sang GĐ 6 (`6.1 → 6.3`). | +18.0 MD (mở rộng Baseline 86 → 104 MD; giữ nguyên 7.0 MD Buffer) | Đã phê duyệt (Founder) | Đã duyệt (Sẵn sàng triển khai 5.2) |
