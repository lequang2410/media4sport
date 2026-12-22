# MỐC KIỂM SOÁT CHẤT LƯỢNG (GO / NO-GO GATES)

## GATE 1 — Sau khi hoàn tất Task 2.3 (Dự kiến Tuần 6)
**Điều kiện tiên quyết để được phép chuyển sang Giai đoạn 3 (Engine AI):**

- [ ] Luồng upload ảnh qua Presigned URL / NAS staging hoạt động ổn định, không nghẽn API.
- [ ] Ảnh preview WebP (~150KB) được tự động gắn **Tiled Watermark** và serve qua Cloudflare CDN (`Public Bucket`).
- [ ] File gốc được bảo vệ hoàn toàn trong `Private Bucket` (không truy cập trực tiếp được qua URL công khai).
- [ ] Giỏ hàng + Thanh toán **VietQR (PayOS/SePay)** xác nhận tự động **< 5 giây**.
- [ ] Webhook VietQR xử lý **Idempotent** (gửi lặp 2–5 lần không tạo trùng đơn hàng / quyền tải).
- [ ] Cấp **Signed URL ngắn hạn** cho phép VĐV tải ảnh gốc không watermark mượt mà trên cả iOS Safari & Android Chrome (1–2 chạm).

**Quyết định Gate 1:** `[ ] GO` / `[ ] NO-GO` — *Ngày ký duyệt: ___/___/202_*

---

## GATE 2 — Sau khi hoàn tất Task 4.3 (Dự kiến Tuần 13)
**Điều kiện tiên quyết để Go-Live rộng rãi (Giai đoạn 5):**

- [ ] Benchmark trên bộ ảnh thực tế (nắng gắt, ngược sáng, mưa, blur) đạt **Face ≥ 95%** và **Bib ≥ 90%**.
- [ ] Throughput xử lý đạt **≥ 15.000 – 20.000 ảnh/giờ** (kết hợp PC GPU + Cloud GPU fallback).
- [ ] Search latency (Bib & Selfie qua `pgvector` HNSW lọc theo `event_id`) đạt **< 1.5 giây/lượt**.
- [ ] Load test ≥ 1.000 người dùng đồng thời không sập API/DB.
- [ ] Đạt yêu cầu tuân thủ **Nghị định 13/2023/NĐ-CP** (checkbox consent, auto-delete selfie vector ≤ 24h, cổng Takedown hoạt động, Rate Limiting chặn quét danh tính).
- [ ] Soft-launch 1 giải nhỏ/buổi đấu thành công, hoàn tất SOP vận hành & quy trình Backup NAS 3-2-1.

**Quyết định Gate 2:** `[ ] GO` / `[ ] NO-GO` — *Ngày ký duyệt: ___/___/202_*
