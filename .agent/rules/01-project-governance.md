# Rule 01: Quản trị Dự án & Scope Freeze (Media4Sport)

Áp dụng cho toàn bộ quá trình thiết kế, lập trình và vận hành dự án **Media4Sport.com** (mô hình Solo Founder + AI).

## 1. Kỷ luật Scope Freeze (Đóng băng phạm vi)
- **Giai đoạn 1 (Release 1)** CHỈ tập trung vào **B2C Ảnh tĩnh đa năng** (Bib OCR + Face Recognition + VietQR tự động + Tiled Watermark + Signed URL tải gốc).
- **TUYỆT ĐỐI KHÔNG** thiết kế hoặc code các tính năng sau trước khi vượt qua **Gate 2 (Sau Task 4.3)**:
  - Desktop App cho thợ ảnh.
  - AI Video Indexing / Auto-Highlight Reels (chỉ bắt đầu prototype schema ở Task 5.3).
  - Cổng B2B / White-label cho Ban Tổ Chức hoặc Marketplace cho thợ ảnh tự do.

## 2. Nguyên tắc 2 Mốc kiểm soát (Go/No-Go Gates)
- **Gate 1 (Sau 2.3):** Không dồn lực phát triển AI Pipeline (GĐ 3) nếu luồng B2C + thanh toán VietQR + tải file gốc chưa chạy ổn định và an toàn.
- **Gate 2 (Sau 4.3):** Không mở bán rộng rãi (Go-live GĐ 5) nếu chưa đạt SLA trên giải thử nghiệm thực tế:
  - Độ chính xác Khuôn mặt ≥ 95%, Số Bib ≥ 90%.
  - Search latency < 1.5 giây/lượt.
  - Xác nhận thanh toán VietQR < 5 giây.

## 3. Quản lý Tiến độ & Buffer (11 MD)
- Mọi thay đổi phát sinh ngoài kế hoạch phải được ghi nhận vào `docs/pm/governance/change_request_log.md` trước khi thực hiện.
- Buffer dự phòng (11 MD) chỉ được sử dụng cho rủi ro tích hợp, lỗi production hoặc thay đổi nhỏ đã được Founder phê duyệt.
- Sau khi hoàn thành từng hạng mục WBS (`X.1 / X.2 / X.3`), bắt buộc cập nhật % hoàn thành và trạng thái trong `docs/pm/tracking/`.
