# BẢNG THEO DÕI TIẾN ĐỘ DỰ ÁN — MEDIA4SPORT.COM (v2.0)

*Đồng bộ cấu trúc từ file Excel (3 sheet: `Tong Quan`, `Tien Do & Gantt`, `Rui Ro & Gate`). Ngày bắt đầu dự kiến: **21/12/2026 (Thứ Hai)**.*  
*Cập nhật gần nhất: **21/12/2026** — Hoàn thành toàn bộ từ **Task 1.1 đến Task 5.1** & **CR-002 (Plan v1.3)** (`67.5 / 86 MD`); đã phê duyệt **Plan v1.4 / CR-003 (`3.5 MD` từ Buffer)** cho Migration `0004` + Quick-Win Finisher Frame/Clip (5.3a). Còn lại Task 5.2, 5.3a/5.3b và `7.0 MD` Buffer dự phòng.*

## 1. Tổng quan KPI Dự án
| Chỉ số quản trị (KPI) | Giá trị | Ghi chú |
| :--- | :---: | :--- |
| Tổng số hạng mục (Tasks) | 16 | 15 task X.1/X.2/X.3 + 1 mục Buffer |
| Tổng Manday (MD) Baseline v2.0 | 86 MD | 75 MD thuần + 11 MD buffer (CR-001 đã đóng) |
| Tổng số tuần dự kiến | 16 tuần | ~5.25 MD/tuần (Solo Founder + AI) |
| Tiến độ hoàn thành (theo task) | **81.3%** | **13/16 task hoàn tất (`67 / 86 MD` ≈ 77.9% tổng MD, `67 / 75 MD` ≈ 89.3% MD thuần)** |
| Mốc Gate 1 (Hoàn tất 2.3) | Tuần 6 | Đã triển khai hoàn chỉnh code & test idempotency |
| Mốc Gate 2 (Hoàn tất 4.3) | Tuần 13 | Đã triển khai đầy đủ Benchmark, K6 Load test, SOP & Backup 3-2-1 |

## 2. Tổng hợp theo Giai đoạn
| Giai đoạn | Tổng MD | % Hoàn thành | Trạng thái |
| :--- | :---: | :---: | :--- |
| **GĐ 1: Khởi động & Kiến trúc** | 11 | **100%** | Hoàn thành (Đã nghiệm thu) |
| **GĐ 2: Hạ tầng & Web B2C** | 19 | **100%** | Hoàn thành (2.1, 2.2, 2.3) |
| **GĐ 3: AI Ảnh tĩnh & Kiểm duyệt** | 21 | **100%** | Hoàn thành (3.1, 3.2, 3.3) |
| **GĐ 4: QA/QC & Thử nghiệm** | 13 | **100%** | Hoàn thành (4.1, 4.2, 4.3) |
| **GĐ 5: Go-Live & Chuẩn bị Video** | 11 | **33%** | Đã xong 5.1 (3/11 MD); còn 5.2 & 5.3 |
| Buffer dự phòng | 11 | 4.5% | Đã dùng `0.5 MD` (`CR-002`), đã cấp phát `3.5 MD` (`CR-003`), còn lại `7.0 MD` |

## 3. Chi tiết Lộ trình (WBS & Gantt 16 Tuần)
| Mã | Hạng mục công việc (WBS) | Vai trò | MD | Tuần BĐ | Tuần KT | % HT | Trạng thái |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **1.1** | Phạm vi B2C, chế độ Event bán nhập giá / tặng miễn phí (`CR-002`), Nghị định 13, gỡ ảnh | PM/PO | 3 | T1 | T1 | **100%** | Hoàn thành (v1.3) |
| **1.2** | ERD (`media_assets`, `bib_detections`, `face_embeddings`, `entitlements`), storage/CDN | Backend/DB | 4 | T1 | T2 | **100%** | Hoàn thành |
| **1.3** | Kiến trúc Hybrid PC/NAS (VPN/token), wireframe mobile-first, ngưỡng `needs_review` | Architect/UI | 4 | T2 | T2 | **100%** | Hoàn thành |
| **2.1** | Khởi tạo DB + pgvector, Object Storage/CDN, CI/CD, monitoring | DevOps/BE | 5 | T3 | T3 | **100%** | Hoàn thành |
| **2.2** | Upload presigned/FTP staging, WebP preview + tiled watermark, quản lý album | Full-stack | 7 | T4 | T5 | **100%** | Hoàn thành |
| **2.3** | Giỏ hàng, webhook VietQR idempotent, signed URL tải gốc, lịch sử tải **[GATE 1]** | Full-stack | 7 | T5 | T6 | **100%** | Hoàn thành |
| **3.1** | Queue & worker hybrid (PC GPU / cloud), retry, dedup | BE/AI | 6 | T7 | T7 | **100%** | Hoàn thành |
| **3.2** | Bib OCR + Face embedding pipeline, lưu confidence & index theo giải | AI Eng | 9 | T8 | T9 | **100%** | Hoàn thành |
| **3.3** | Search UI (Bib/Selfie + rate limit), màn hình Admin sửa nhanh `needs_review` | Full-stack | 6 | T10 | T10 | **100%** | Hoàn thành |
| **4.1** | Benchmark AI trên ảnh thực tế (ngược sáng, mưa, blur), chỉnh ngưỡng | AI/QA | 5 | T11 | T11 | **100%** | Hoàn thành |
| **4.2** | Load test, test webhook trùng/lỗi, bảo mật signed URL & takedown | QA/BE | 4 | T12 | T12 | **100%** | Hoàn thành |
| **4.3** | Soft-launch giải nhỏ, đo SLA, SOP & backup NAS **[GATE 2]** | PM/QA | 4 | T13 | T13 | **100%** | Hoàn thành |
| **5.1** | Go-live B2C, alert queue/disk/webhook, quy trình CSKH | Ops/PM | 3 | T14 | T14 | **100%** | Hoàn thành |
| **5.2** | Cron chuyển file lạnh sang NAS, tối ưu chi phí & index DB | BE/Ops | 3 | T14 | T15 | 0% | Chưa bắt đầu |
| **5.3** | **5.3a (`CR-003` +2.5 MD):** Finisher Frame 4:5/9:16 & Finish Clip 9:16 từ ảnh tĩnh; **5.3b:** Prototype AI Video (`video_segments` + tracking) | AI/BE | 5 | T15 | T16 | 0% | Chưa bắt đầu (v1.4) |
| **BUF** | Buffer dự phòng rủi ro tích hợp, đổi scope nhỏ, fix bug production (~15%) | PM | 11 | T1 | T16 | 4.5% | Đã dùng 0.5 MD (CR-002); cấp phát 3.5 MD (CR-003) |
