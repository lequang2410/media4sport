# BẢNG THEO DÕI TIẾN ĐỘ DỰ ÁN — MEDIA4SPORT.COM (Baseline v1.5)

*Đồng bộ cấu trúc quản trị dự án (`Kehoach_TrienKhai_Media4Sport_v1_5.md`). Ngày bắt đầu dự kiến: **21/12/2026 (Thứ Hai)**.*  
*Cập nhật gần nhất: **22/12/2026** — Đã hoàn tất triển khai & kiểm thử kỹ thuật **WBS 5.2 → 5.9** (`CR-004`, `18.0 MD`) trên nhánh `feat/wbs-5-admin-workspace-ingest` (chờ Founder nghiệm thu để merge vào `main`). Tổng hoàn thành: `86.5 / 104.0 MD` (`83.2%`), còn lại `7.0 MD` Buffer dự phòng tự do.*

## 1. Tổng quan KPI Dự án (v1.5)
| Chỉ số quản trị (KPI) | Giá trị | Ghi chú |
| :--- | :---: | :--- |
| Tổng số hạng mục (Tasks) | 25 | 24 task WBS (`1.1 → 6.3`) + 1 mục Buffer |
| Tổng Manday (MD) Baseline v1.5 | **104.0 MD** | `93.0 MD` thuần + `11.0 MD` Buffer (`CR-001` → `CR-004`) |
| Tổng số tuần dự kiến | **19 tuần** | ~5.5 MD/tuần (Solo Founder + AI) |
| Tiến độ hoàn thành (theo MD) | **83.2%** | **`86.5 / 104.0 MD`** (`85.0 MD` WBS + `1.5 MD` Buffer đã dùng) |
| Mốc Gate 1 (Hoàn tất 2.3) | Tuần 6 | Đã xong code & test idempotency; chờ ký duyệt trên Production |
| Mốc Gate 2 (Hoàn tất 4.3) | Tuần 13 | Đã index & đo tốc độ thật trên 3 dataset (`8.533` ảnh) |

## 2. Tổng hợp theo Giai đoạn
| Giai đoạn | Tổng MD | % Hoàn thành | Trạng thái |
| :--- | :---: | :---: | :--- |
| **GĐ 1: Khởi động & Kiến trúc (`1.1 → 1.3`)** | 11.0 | **100%** | Hoàn thành (Đã nghiệm thu) |
| **GĐ 2: Hạ tầng & Web B2C (`2.1 → 2.3`)** | 19.0 | **100%** | Hoàn thành (`+CR-002` Paid/Free) |
| **GĐ 3: AI Ảnh tĩnh & Kiểm duyệt (`3.1 → 3.3`)** | 21.0 | **100%** | Hoàn thành (CoreML + RapidOCR) |
| **GĐ 4: QA/QC & Thử nghiệm (`4.1 → 4.3`)** | 13.0 | **100%** | Hoàn thành (`8.533` ảnh thực tế) |
| **GĐ 5: Go-Live, Admin Workspace & Tải ảnh Đa nguồn (`5.1 → 5.9`)** | 21.0 | **100%** | Đã xong `5.1 → 5.9` trên nhánh `feat/wbs-5-admin-workspace-ingest` (chờ merge `main`) |
| **GĐ 6: Lưu trữ Lạnh, Upsell & Video (`6.1 → 6.3`)** | 8.0 *(+2.5)* | **0%** | Chờ triển khai sau GĐ 5 |
| **Buffer dự phòng** | 11.0 | **13.6%** | Đã dùng `1.5 MD` (`CR-002`, `CR-003a`), cấp phát `2.5 MD` (`6.1`), còn **`7.0 MD`** |

## 3. Chi tiết Lộ trình (WBS & Gantt 19 Tuần — v1.5)
| Mã | Hạng mục công việc (WBS) | Vai trò | MD | Tuần BĐ | Tuần KT | % HT | Trạng thái |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **1.1** | Phạm vi B2C, chế độ Event Paid/Free (`CR-002`), Nghị định 13, gỡ ảnh | PM/PO | 3.0 | T1 | T1 | **100%** | Hoàn thành |
| **1.2** | ERD (`0001`–`0004`), storage/CDN, mở rộng đa môn/đa sản phẩm (`CR-003a`) | Backend/DB | 4.0 | T1 | T2 | **100%** | Hoàn thành |
| **1.3** | Kiến trúc Hybrid PC/NAS (VPN/token), wireframe mobile-first, ngưỡng `needs_review` | Architect/UI | 4.0 | T2 | T2 | **100%** | Hoàn thành |
| **2.1** | Khởi tạo DB + pgvector, Object Storage/CDN, CI/CD, monitoring | DevOps/BE | 5.0 | T3 | T3 | **100%** | Hoàn thành |
| **2.2** | Upload presigned/FTP staging, WebP preview + thumb + tiled watermark, quản lý album | Full-stack | 7.0 | T4 | T5 | **100%** | Hoàn thành |
| **2.3** | Giỏ hàng, webhook VietQR idempotent, luồng Free Gift 0đ, signed URL **[GATE 1]** | Full-stack | 7.0 | T5 | T6 | **100%** | Hoàn thành |
| **3.1** | Queue & worker hybrid (PC GPU / cloud), retry, dedup SHA-256 | BE/AI | 6.0 | T7 | T7 | **100%** | Hoàn thành |
| **3.2** | Bib OCR (RapidOCR/PaddleOCR + YOLO) + Face embedding (InsightFace 512-dim) | AI Eng | 9.0 | T8 | T9 | **100%** | Hoàn thành |
| **3.3** | Search UI (Bib/Selfie + rate limit), màn hình Admin sửa nhanh `needs_review` | Full-stack | 6.0 | T10 | T10 | **100%** | Hoàn thành |
| **4.1** | Benchmark AI trên ảnh thực tế (`Dataset19_dec`, `Pickleball`, `Running_Bib`) | AI/QA | 5.0 | T11 | T11 | **100%** | Hoàn thành |
| **4.2** | Load test, test webhook trùng/lỗi, bảo mật signed URL & takedown | QA/BE | 4.0 | T12 | T12 | **100%** | Hoàn thành |
| **4.3** | Soft-launch giải nhỏ, đo SLA, SOP & backup NAS **[GATE 2]** | PM/QA | 4.0 | T13 | T13 | **100%** | Hoàn thành |
| **5.1** | Go-live B2C, alert queue/disk/webhook, quy trình CSKH | Ops/PM | 3.0 | T14 | T14 | **100%** | Hoàn thành |
| **5.2** | Migration `0005` + Admin Dark Sidebar Shell & Xác thực Admin (`middleware.ts`) | Full-stack | 2.0 | T15 | T15 | **100%** | Hoàn thành (chờ merge `main`) |
| **5.3** | **[1a, 1b]** Tab **Tổng quan** (KPI + ≤30 sự kiện gần đây) & Tab **Sự kiện & Album** | Full-stack | 2.0 | T15 | T15 | **100%** | Hoàn thành (chờ merge `main`) |
| **5.4** | **[1c, 1d]** Tab **Đơn hàng** (lọc, tra cứu, CSKH) & Tab **Doanh thu** (tháng/sự kiện, CSV) | Full-stack | 2.5 | T15 | T15 | **100%** | Hoàn thành (chờ merge `main`) |
| **5.5** | **[2a, 2b, 2e]** Chi tiết Album: **Tổng quan album**, **Chỉnh sửa** & **Kinh doanh** | Full-stack | 2.5 | T16 | T16 | **100%** | Hoàn thành (chờ merge `main`) |
| **5.6** | **[2c, 2d]** Chi tiết Album: **Logo riêng** (6 vị trí + căn lề `px`, preview/download) & **Tên miền** | Full-stack | 2.0 | T16 | T16 | **100%** | Hoàn thành (chờ merge `main`) |
| **5.7** | **[3a]** Admin Tải ảnh từ **Máy tính** (kéo-thả thư mục, dedup SHA-256, Presigned R2, Live Mode) | Full-stack | 2.0 | T16 | T16 | **100%** | Hoàn thành (chờ merge `main`) |
| **5.8** | **[3b]** Đồng bộ ảnh từ **Google Drive** (link công khai / Service Account → `gdrive_sync.py`) | BE/AI | 2.5 | T17 | T17 | **100%** | Hoàn thành (chờ merge `main`) |
| **5.9** | **[3c]** Tải ảnh qua **SFTP** (`FileZilla`/`Cyberduck`) + `atmoz/sftp` & `sftp_watcher.py` | BE/Ops | 2.5 | T17 | T17 | **100%** | Hoàn thành (chờ merge `main`) |
| **6.1** | `CR-003b` *(+2.5 MD Buffer)*: Khung Finisher (4:5, 9:16) & Finish Clip 9:16 từ ảnh tĩnh | Full-stack | *(2.5)* | T18 | T18 | 0% | Chờ sau GĐ 5 |
| **6.2** | Cron chuyển file lạnh từ R2 sang NAS Cold Archive, tối ưu chi phí & index DB | BE/Ops | 3.0 | T18 | T18 | 0% | Chờ sau GĐ 5 |
| **6.3** | Prototype AI Video thật (`video_segments`, FFmpeg 1–2 fps + tracking + highlight dọc 9:16) | AI/BE | 5.0 | T19 | T19 | 0% | Chờ sau GĐ 5 |
| **BUF** | Buffer dự phòng rủi ro tích hợp, đổi scope nhỏ, fix bug production | PM | 11.0 | T1 | T19 | 13.6% | Dùng 1.5 MD; cấp phát 2.5 MD; còn 7.0 MD |
