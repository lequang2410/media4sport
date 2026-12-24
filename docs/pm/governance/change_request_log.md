# NHẬT KÝ YÊU CẦU THAY ĐỔI (CHANGE REQUEST LOG)

*Quản lý mọi thay đổi phạm vi, ước lượng Manday và sử dụng quỹ **11 MD Buffer**.*

## Quỹ Buffer dự phòng
- **Tổng Buffer ban đầu:** `11.0 MD`
- **Đã sử dụng:** `1.5 MD` (`0.5 MD` CR-002 + `1.0 MD` CR-003a; đã giải phóng lại `2.5 MD` của CR-003b theo CR-005)
- **Còn lại:** `9.5 MD`

## Danh sách Change Request

| Mã CR | Ngày đề xuất | Hạng mục liên quan | Mô tả thay đổi / Sai lệch | Tác động MD | Phê duyệt | Trạng thái |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| **CR-001** | 19/12/2026 | Tổng MD v1.2 → v2.0 | Chốt tổng khối lượng theo công thức bảng WBS Excel: **86 MD** (`75 MD` thuần + `11 MD` buffer), đồng bộ ngày bắt đầu `21/12/2026`. | 0 MD (chốt baseline) | Đã chốt (v2.0) | Đóng (Closed) |
| **CR-002** | 21/12/2026 | WBS 1.1, 1.2, 2.2, 2.3 | Bổ sung lựa chọn chế độ phát hành sự kiện (`pricing_mode`: `paid` — bán theo định giá nhập tay / `free` — tặng miễn phí cho VĐV) khi Admin khởi tạo Event. Sự kiện `free` tự cấp `entitlements` 0đ bỏ qua VietQR. | 0.5 MD (dùng từ Buffer) | Đã phê duyệt (Founder) | Hoàn thành |
| **CR-003** | 21/12/2026 | WBS 1.2 (Plan v1.4 → v1.6) | Tiếp thu phân tích đối thủ BibPix: (1) **CR-003a (`1.0 MD` — Hoàn thành):** Migration `0004` mở rộng `events`, `media_assets`, `order_items` + cập nhật API upload/events & `batch_ingest_dataset.py`; (2) **CR-003b (`2.5 MD` — Đã hủy tại CR-005):** Không triển khai Finisher Frame & Finish Clip trong Baseline v1.6, hoàn trả `2.5 MD` về quỹ Buffer. | 1.0 MD thực dùng (từ Buffer) | Đã phê duyệt (Founder) | Đóng (003a xong, 003b hủy) |
| **CR-004** | 22/12/2026 | WBS 5.2 → 5.9 (Plan v1.5) | Nâng cấp Admin Workspace & Multi-Source Ingestion: Admin 4 tab, Setup chi tiết Album 5 sub-tabs (Logo riêng 6 vị trí + căn lề `px`, Tên miền), Upload chủ động 3 nguồn (Máy tính, Google Drive, SFTP) + Chế độ trực tiếp; loại bỏ kế hoạch Release 2.1/2.2. | +18.0 MD (Baseline 86 → 104 MD) | Đã phê duyệt (Founder) | Hoàn thành (23/12/2026) |
| **CR-005** | 23/12/2026 | GĐ 6 & GĐ 7 (Plan v1.5 → v1.6) | Tái cơ cấu lộ trình về đích trước khi thương mại hóa: (1) **Bỏ toàn bộ WBS 6 cũ của v1.5** (`6.1` Finisher Frame/Clip, `6.2` Cron NAS Cold Archive, `6.3` Prototype AI Video — giảm `-8.0 MD` thuần & hoàn trả `2.5 MD` Buffer của `CR-003b`); (2) **Bổ sung GĐ 6 mới (`6.1 → 6.3`, `+5.0 MD`):** Tinh chỉnh UI/UX toàn dự án (B2C Mobile-First, Admin Workspace, Responsive & Usability QA); (3) **Bổ sung GĐ 7 mới (`7.1 → 7.3`, `+5.0 MD`):** Triển khai & Chạy thử trên môi trường mạng thực tế với giải pháp miễn phí (Vercel Hobby, Supabase Free, Cloudflare R2 Free, Upstash Redis Free, Cloudflare Tunnel/Tailscale). | +2.0 MD ròng (`-8.0 + 10.0 MD` thuần; nâng Baseline `104 → 106 MD`, Buffer tự do tăng lên `9.5 MD`) | Đã phê duyệt (Founder) | Đang thực thi (v1.6) |
