# BẢNG THEO DÕI TIẾN ĐỘ DỰ ÁN — MEDIA4SPORT.COM (Baseline v1.6)

*Đồng bộ cấu trúc quản trị dự án (`Kehoach_TrienKhai_Media4Sport_v1_6.md`). Ngày bắt đầu dự kiến: **21/12/2026 (Thứ Hai)**.*  
*Cập nhật gần nhất: **23/12/2026** — Hoàn thành toàn bộ **WBS `7.1 → 7.2`** và **50% WBS `7.3`** (toàn bộ code Free-Tier, script migration, Cloudflare Tunnel, `verify_live_pilot.mjs` & `FREE_TIER_DEPLOY_GUIDE.md` đã sẵn sàng). Tiến độ hiện tại: **`95.75 / 106.0 MD` (`90.3%`)**; chờ chạy Live Pilot trên tài khoản Cloud thật của Founder để chốt 100% dự án.*

## 1. Tổng quan KPI Dự án (v1.6)
| Chỉ số quản trị (KPI) | Giá trị | Ghi chú |
| :--- | :---: | :--- |
| Tổng số hạng mục (Tasks) | 28 | 27 task WBS (`1.1 → 7.3`) + 1 mục Buffer |
| Tổng Manday (MD) Baseline v1.6 | **106.0 MD** | `95.0 MD` thuần + `11.0 MD` Buffer (`CR-001` → `CR-005`) |
| Tổng số tuần dự kiến | **19 tuần** | ~5.6 MD/tuần (Solo Founder + AI) |
| Tiến độ hoàn thành (theo MD) | **90.3%** | **`95.75 / 106.0 MD`** (`94.25 MD` WBS + `1.5 MD` Buffer đã dùng; **26/27 task WBS hoàn tất**, `7.3` đang chờ Live Pilot) |
| Mốc Gate 1 (Hoàn tất 2.3) | Tuần 6 | Đã xong code & test idempotency; kiểm chứng mạng thật ở WBS 7.3 |
| Mốc Gate 2 (Hoàn tất 4.3) | Tuần 13 | Đã index & đo tốc độ thật trên 3 dataset (`8.533` ảnh) |

## 2. Tổng hợp theo Giai đoạn
| Giai đoạn | Tổng MD | % Hoàn thành | Trạng thái |
| :--- | :---: | :---: | :--- |
| **GĐ 1: Khởi động & Kiến trúc (`1.1 → 1.3`)** | 11.0 | **100%** | Hoàn thành (Đã nghiệm thu) |
| **GĐ 2: Hạ tầng & Web B2C (`2.1 → 2.3`)** | 19.0 | **100%** | Hoàn thành (`+CR-002` Paid/Free) |
| **GĐ 3: AI Ảnh tĩnh & Kiểm duyệt (`3.1 → 3.3`)** | 21.0 | **100%** | Hoàn thành (CoreML + RapidOCR + Selfie Service) |
| **GĐ 4: QA/QC & Thử nghiệm (`4.1 → 4.3`)** | 13.0 | **100%** | Hoàn thành (`8.533` ảnh thực tế) |
| **GĐ 5: Go-Live, Admin Workspace & Tải ảnh Đa nguồn (`5.1 → 5.9`)** | 21.0 | **100%** | Hoàn thành toàn bộ `5.1 → 5.9` (`CR-004`) |
| **GĐ 6: Tinh chỉnh UI/UX Toàn Dự Án (`6.1 → 6.3`)** | 5.0 | **100%** | Hoàn thành toàn bộ `6.1 → 6.3` |
| **GĐ 7: Triển khai & Chạy thử Mạng Thực tế Free-Tier (`7.1 → 7.3`)** | 5.0 | **85%** | Xong 100% code/config/script; chờ chạy Live Pilot trên Cloud thật |
| **Buffer dự phòng** | 11.0 | **13.6%** | Đã dùng `1.5 MD` (`CR-002`, `CR-003a`), còn **`9.5 MD` tự do** |

## 3. Chi tiết Lộ trình (WBS & Gantt 19 Tuần — v1.6)
| Mã | Hạng mục công việc (WBS) | Vai trò | MD | Tuần BĐ | Tuần KT | % HT | Trạng thái |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **1.1** | Phạm vi B2C, chế độ Event Paid/Free (`CR-002`), Nghị định 13, gỡ ảnh | PM/PO | 3.0 | T1 | T1 | **100%** | Hoàn thành |
| **1.2** | ERD (`0001`–`0005`), storage/CDN, mở rộng đa môn/đa sản phẩm (`CR-003a`) | Backend/DB | 4.0 | T1 | T2 | **100%** | Hoàn thành |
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
| **5.2** | Migration `0005` + Admin Dark Sidebar Shell & Xác thực Admin (`middleware.ts`) | Full-stack | 2.0 | T15 | T15 | **100%** | Hoàn thành |
| **5.3** | **[1a, 1b]** Tab **Tổng quan** (KPI + ≤30 sự kiện gần đây) & Tab **Sự kiện & Album** | Full-stack | 2.0 | T15 | T15 | **100%** | Hoàn thành |
| **5.4** | **[1c, 1d]** Tab **Đơn hàng** (lọc, tra cứu, CSKH) & Tab **Doanh thu** (tháng/sự kiện, CSV) | Full-stack | 2.5 | T15 | T15 | **100%** | Hoàn thành |
| **5.5** | **[2a, 2b, 2e]** Chi tiết Album: **Tổng quan album**, **Chỉnh sửa** & **Kinh doanh** | Full-stack | 2.5 | T16 | T16 | **100%** | Hoàn thành |
| **5.6** | **[2c, 2d]** Chi tiết Album: **Logo riêng** (6 vị trí + căn lề `px`, preview/download) & **Tên miền** | Full-stack | 2.0 | T16 | T16 | **100%** | Hoàn thành |
| **5.7** | **[3a]** Admin Tải ảnh từ **Máy tính** (kéo-thả thư mục, dedup SHA-256, Presigned R2, Live Mode) | Full-stack | 2.0 | T16 | T16 | **100%** | Hoàn thành |
| **5.8** | **[3b]** Đồng bộ ảnh từ **Google Drive** (link công khai / Service Account → `gdrive_sync.py`) | BE/AI | 2.5 | T17 | T17 | **100%** | Hoàn thành |
| **5.9** | **[3c]** Tải ảnh qua **SFTP** (`FileZilla`/`Cyberduck`) + `atmoz/sftp` & `sftp_watcher.py` | BE/Ops | 2.5 | T17 | T17 | **100%** | Hoàn thành |
| **6.1** | Tinh chỉnh UI/UX Cổng VĐV (B2C Mobile-First): Hero, Selfie/Bib Search, Lightbox, Checkout | UI/FE | 2.0 | T18 | T18 | **100%** | Hoàn thành |
| **6.2** | Tinh chỉnh UI/UX Admin Portal & Album Workspace: Design System, responsive, toast, Upload UI | UI/FE | 1.5 | T18 | T18 | **100%** | Hoàn thành |
| **6.3** | Tối ưu hiển thị, Accessibility & Cross-Device QA (iOS Safari, Android Chrome, Desktop, Takedown) | FE/QA | 1.5 | T18 | T18 | **100%** | Hoàn thành |
| **7.1** | Thiết lập Hạ tầng Cloud Miễn phí (Vercel Hobby, Supabase Free, Cloudflare R2 Free, Upstash Redis, Tunnel) | DevOps/BE | 2.0 | T19 | T19 | **100%** | Hoàn thành |
| **7.2** | Cấu hình Production, Bảo mật HTTPS Cookie, VietQR/Free Event & Monitoring (UptimeRobot/Telegram) | DevOps/BE | 1.5 | T19 | T19 | **100%** | Hoàn thành |
| **7.3** | Chạy thử Thực tế (Live Pilot) trên mạng Internet, đo SLA 4G/Wi-Fi & Báo cáo nghiệm thu | PM/QA | 1.5 | T19 | T19 | **50%** | Sẵn sàng chạy Live Pilot |
| **BUF** | Buffer dự phòng rủi ro tích hợp, fix bug phát sinh khi chạy thử | PM | 11.0 | T1 | T19 | 13.6% | Dùng 1.5 MD; còn 9.5 MD tự do |
