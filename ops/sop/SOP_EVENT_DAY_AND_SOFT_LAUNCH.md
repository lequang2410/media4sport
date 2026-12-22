# SOP VẬN HÀNH NGÀY GIẢI ĐẤU & KỊCH BẢN SOFT-LAUNCH (TASK 4.3 — GATE 2)

## 1. Quy trình 3 Giai đoạn Ngày Sự kiện

### T-24 Giờ (Chuẩn bị trước giải)
- [ ] Tạo `event` & các `albums` (Sân/Cự ly/Mốc chụp) trên Admin, kiểm tra cấu hình giá lẻ (`39k`) & Combo (`249k`).
- [ ] In mã QR dẫn thẳng về `https://media4sport.com/events/<slug>` đặt tại bàn Check-in / khu vực Về đích.
- [ ] Kiểm tra `GET /api/health` = `200 OK` (DB + pgvector + R2 Public/Private).
- [ ] Kiểm tra PC GPU Worker gửi Heartbeat xanh trên Redis; kiểm tra sẵn credit trên Cloud GPU dự phòng (Modal/RunPod).
- [ ] Test 1 đơn hàng VietQR thật (`10.000đ` hoặc giá test) → xác nhận Webhook mở khóa < 5 giây và tải ảnh gốc thành công trên iOS Safari.

### Trong Giờ Thi Đấu (Live Event)
- [ ] Thợ ảnh upload theo đợt mỗi 1–2 giờ (qua Presigned URL hoặc `04-ops/infra/nas-rclone-ingest.sh`).
- [ ] Theo dõi Telegram Alert từ Watchdog (`/api/internal/monitor`): nếu hàng đợi > 2.000 ảnh hoặc PC offline > 2 phút, bật ngay Cloud GPU Worker.
- [ ] Duyệt nhanh các ca `needs_review` tại `/admin/review` (ưu tiên duyệt trước khi VĐV về đích đồng loạt).

### T+48 Giờ (Sau giải)
- [ ] Kiểm tra danh sách đơn `underpaid` / `overpaid` và phản hồi toàn bộ yêu cầu `takedown_requests`.
- [ ] Chạy script đối soát Backup NAS 3-2-1 cho toàn bộ ảnh gốc của giải.

---

## 2. Kịch bản Soft-Launch Nghiệm thu Gate 2
1. Chọn 1 giải nhỏ / buổi giao lưu Pickleball hoặc chạy bộ (~500–2.000 ảnh, 50–150 VĐV).
2. Đo thực tế 4 chỉ số SLA Gate 2:
   - Độ chính xác Face ≥ 95%, Bib ≥ 90% (chạy `benchmark_ai.py`).
   - Search Latency p95 < 1.5 giây (`k6_load_test.js`).
   - VietQR xác nhận < 5 giây, 0 lỗi mất đơn/trùng quyền tải.
   - Tỷ lệ tải thành công trên iOS Safari ≥ 98%.
3. Ký duyệt `GO` trong `01-pm/gates/gate_1_and_gate_2_checklist.md` trước khi mở bán rộng rãi ở Task 5.1.
