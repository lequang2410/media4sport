# KẾ HOẠCH TRIỂN KHAI DỰ ÁN MEDIA4SPORT.COM
**Nền tảng Web Thể thao Tích hợp AI: Nhận diện Khuôn mặt, Số Bib & Video**  
*Tài liệu Quản trị Dự án Tổng thể & Lộ trình Triển khai (19 Tuần / 104 Manday — Chiến lược B2C Paid/Free Event, Admin Workspace Đa nguồn, Hybrid PC/NAS, Solo Founder + AI)*

| Thông tin kiểm soát tài liệu | Chi tiết |
| :--- | :--- |
| **Phiên bản hiện tại (Version)** | **v1.5** (Cập nhật tiến độ hoàn thành toàn bộ **GĐ 5: WBS `5.1 → 5.9`** & **CR-004**; tinh gọn phạm vi bằng việc loại bỏ các hạng mục Release 2.1 / 2.2 không còn phù hợp; Baseline **104 MD / 19 Tuần**) |
| **Ngày cập nhật** | 23/12/2026 |
| **Người lập / Vai trò** | Chủ dự án (Founder) & Cố vấn Quản trị Dự án (PM) |
| **Trạng thái** | Đã thay thế bởi **v1.6** (`Kehoach_TrienKhai_Media4Sport_v1_6.md` — `CR-005`) |

---

## NHẬT KÝ THAY ĐỔI PHIÊN BẢN (CHANGE LOG)

| Phiên bản | Ngày | Người cập nhật | Nội dung thay đổi / Tinh chỉnh | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| v1.0 | 18/12/2026 | PM | Khởi tạo bản kế hoạch tổng thể, kiến trúc kỹ thuật đề xuất, nhân sự 5 người và quản trị rủi ro. | Bản nháp (Draft) |
| v1.1 | 18/12/2026 | PM | Chuyển Go-live Giai đoạn 1 sang **B2C** (VietQR tự động, Tiled Watermark); đưa **Bib OCR** lên GĐ1 song song **Face Recognition**; tối ưu cho **Solo Founder + AI**. | Đã cập nhật |
| v1.2 | 19/12/2026 | PM | Bổ sung kiến trúc **Hybrid (Cloud + PC/NAS)**, Backend 2 mặt phẳng, Database `PostgreSQL + pgvector`, cấu trúc WBS `X.1/X.2/X.3` và 2 mốc Gate. | Đã thay thế |
| v1.3 | 21/12/2026 | Founder / PM | Phê duyệt `CR-002` (`0.5 MD` Buffer): Hỗ trợ 2 chế độ sự kiện (`pricing_mode`: `paid` / `free`), màn hình `/admin/events` và migration `0003`. | Đã thay thế |
| v1.4 | 21/12/2026 | Founder / PM | Phê duyệt `CR-003` (`3.5 MD` Buffer): Migration `0004` (`1.0 MD` — đã hoàn thành), Quick-Win Finisher Frame & Finish Clip (`2.5 MD`) và cập nhật quản trị rủi ro Nghị định 13. | Đã thay thế bởi v1.5 |
| **v1.5** | **23/12/2026** | **Founder / PM** | • **Hoàn thành `CR-004` (`+18.0 MD` — `WBS 5.2 → 5.9`, nâng Baseline `86 → 104 MD / 19 Tuần`):**<br>&nbsp;&nbsp;1. **Admin Portal 4 tab chính (`5.2 → 5.4`):** `Tổng quan` (KPI + ≤30 sự kiện gần đây + Việc cần làm), `Sự kiện & album`, `Đơn hàng`, `Doanh thu` + Xác thực Admin (`middleware.ts`).<br>&nbsp;&nbsp;2. **Workspace chi tiết Album 5 sub-tabs (`5.5 → 5.6`):** `Tổng quan album`, `Chỉnh sửa sự kiện/album`, `Cấu hình logo riêng` (**6 vị trí** Trên/Dưới × Trái/Trung tâm/Phải + căn lề `px` + đóng preview/tải về), `Tên miền riêng`, `Cấu hình kinh doanh (Bán / Miễn phí)`.<br>&nbsp;&nbsp;3. **Tải ảnh chủ động 3 nguồn + Chế độ Trực tiếp (`5.7 → 5.9`):** Từ **Máy tính** (kéo-thả thư mục, dedup SHA-256, Presigned R2), **Google Drive** (link công khai / Service Account → `gdrive_sync.py`), và **SFTP** (`FileZilla`/`Cyberduck`/`WinSCP` → `sftp_watcher.py`).<br>• **Chuyển các task tối ưu & mở rộng còn lại sang GĐ 6 (`6.1 → 6.3`):** `6.1` Finisher Frame & Finish Clip (`CR-003b`), `6.2` Cron NAS Cold Archive, `6.3` Prototype AI Video.<br>• **Tinh gọn định hướng sản phẩm (23/12/2026):** **Loại bỏ hoàn toàn kế hoạch Release 2.1 và Release 2.2** (không triển khai Gói năm/Subscription, Zalo ZNS, Digital Photobook, Marketplace Thợ ảnh) để tập trung tuyệt đối vào vận hành cốt lõi B2C, Admin Workspace và GĐ 6. | **Đã thay thế bởi v1.6** |

---

## 1. MÔ TẢ DỰ ÁN, ĐỊNH VỊ & PHẠM VI (SCOPE)

### 1.1. Mục tiêu tổng quát & Định vị chiến lược
Xây dựng nền tảng web thương mại điện tử ảnh/video thể thao tích hợp AI **Media4Sport.com**, phục vụ đa dạng các môn thể thao (Pickleball, Hyrox, Chạy bộ, Trail, Ba môn phối hợp, Đua xe...).

* **Lõi Vận hành B2C & Admin Workspace (GĐ 1–5 — Đã hoàn thành 100%):**
  * **Phía Vận động viên (B2C):** Tìm ảnh bằng **Khuôn mặt (InsightFace 512-dim)** và/hoặc **Số Bib (RapidOCR/PaddleOCR + YOLOv8)**; hỗ trợ linh hoạt sự kiện **Thu phí (VietQR)** hoặc **Miễn phí (0đ)**; tải ảnh gốc không watermark qua *Signed URL 15 phút*.
  * **Phía Quản trị (Admin Workspace — v1.5):** Trung tâm vận hành 4 tab (`Tổng quan`, `Sự kiện & album`, `Đơn hàng`, `Doanh thu`), cấu hình chi tiết từng Album (`Logo BTC/Nhà tài trợ 6 vị trí + căn lề px`, `Tên miền riêng`, `Bán/Miễn phí`, `Bật/tắt tìm Bib/Face`), và chủ động đẩy ảnh qua **Máy tính / Google Drive / SFTP** kèm `Chế độ trực tiếp`.
* **Giai đoạn hoàn thiện & Tối ưu (GĐ 6 — Đang chờ triển khai):**
  * Đóng **Khung Finisher/Poster (4:5, 9:16)** + **Finish Clip 9:16** từ ảnh tĩnh (0 GPU) để tăng giá trị đơn hàng.
  * Tự động chuyển file gốc lạnh từ R2 → **NAS Cold Archive** tối ưu chi phí lưu trữ dài hạn.
  * **Prototype AI Video (`video_segments`)** cắt highlight dọc 9:16.

### 1.2. Mô hình kinh doanh & Vận hành Sự kiện
1. **Sự kiện Thu phí (`pricing_mode = 'paid'`):** Admin nhập giá ảnh lẻ & giá Combo; VĐV mua không cần đăng nhập (Guest Checkout), thanh toán qua **VietQR (PayOS/SePay)** → mở khóa tải ảnh gốc trong `< 5 giây`.
2. **Sự kiện Miễn phí (`pricing_mode = 'free'`):** Dành cho giải do BTC/nhà tài trợ chi trả hoặc sự kiện cộng đồng. Giá khóa `0đ`, tự cấp `entitlements` tức thì. Admin có thể tick **đóng logo nhà tài trợ/BTC (6 vị trí + căn lề px)** ngay trên ảnh tải về để gia tăng giá trị cho nhà tài trợ.

---

## 2. KIẾN TRÚC KỸ THUẬT HYBRID (CLOUD + PC/NAS) & MULTI-SOURCE INGESTION

### 2.1. Chiến lược Hybrid (Tuân thủ Rule 02)
* **Public Edge & Core (Cloud — Vercel + Supabase + Cloudflare R2):** Phục vụ toàn bộ Web B2C, Admin UI, API Control Plane, Webhook VietQR, Custom Domain Rewrite (`middleware.ts`), và lưu trữ nóng (`Public Bucket` chứa Thumb ~20KB + Preview ~120KB; `Private Bucket` chứa ảnh gốc).
* **Private Compute & Multi-Source Ingest Plane (On-Prem PC/NAS hoặc VPS Staging):**
  * **Tải từ Máy tính (`5.7` — Đã xong):** Trình duyệt tính SHA-256 (Web Crypto) để dedup, đẩy thẳng lên `R2 Private Bucket` qua **Presigned PUT URL** (không nghẽn Next.js API).
  * **Tải từ Google Drive (`5.8` — Đã xong) & SFTP (`5.9` — Đã xong):** `backend/ingest-worker/` (`gdrive_sync.py` & `sftp_watcher.py` kết nối `atmoz/sftp`) stream ảnh trực tiếp lên `R2 Private Bucket`, sinh WebP Preview/Thumb (kèm Logo riêng nếu bật) lên `R2 Public Bucket` và đẩy job vào Redis AI Queue.
  * **AI Workers (`backend/ai-worker/`):** Kéo job từ Redis qua VPN/Token, tự động tắt Bib OCR khi sự kiện tắt cờ `enable_bib_search` (chống đọc nhầm số sân & tăng tốc 2.5×).

### 2.2. Thiết kế Database (`PostgreSQL + pgvector` — Migration `0001` → `0005` Đã hoàn thành)
* **GĐ 1–4 (`0001` → `0004`):** `events` (`pricing_mode`, `organizer`, `categories`), `albums`, `media_assets` (`photographer_id`, `checkpoint`, `r2_thumb_key`), `bib_detections`, `face_embeddings` (HNSW 512-dim), `orders`, `order_items` (`item_type`, `metadata`), `payment_webhook_events`, `entitlements`, `takedown_requests`, `biometric_consent_logs`, `video_segments`.
* **Mở rộng v1.5 (`0005_v1_5_admin_workspace_and_ingest.sql` — Đã triển khai):**
  * `events`: `cover_r2_key`, `province`, `visibility` (`'public' | 'unlisted'`), `enable_bib_search`, `enable_face_search`, `custom_domain` (UNIQUE), `logo_config` (JSONB: `logo_r2_key`, `vertical_align` `top|bottom`, `horizontal_align` `left|center|right`, `margin_x_px`, `margin_y_px`, `scale_pct`, `opacity`, `apply_on_preview`, `apply_on_download`), `live_ingest_enabled`.
  * `albums`: `logo_config` (JSONB override riêng cho từng album con).
  * `media_assets`: `original_filename`, `is_featured`, `ingest_source` (`'web' | 'gdrive' | 'sftp' | 'cli'`).
  * Bảng mới `ingest_jobs` & `event_sftp_credentials`.

---

## 3. CAM KẾT CHẤT LƯỢNG (SLA) & CHÍNH SÁCH DỮ LIỆU

| Hạng mục | Chỉ số mục tiêu (KPI / SLA) | Kết quả đo thực tế gần nhất (8.533 ảnh) |
| :--- | :--- | :--- |
| **Độ chính xác AI (Ảnh tĩnh)** | Khuôn mặt ≥ 95% \| Số Bib ≥ 90% | 100% ảnh mẫu có mặt; 93.3% ảnh chạy đọc được Bib; `needs_review` 4.2% |
| **Tốc độ xử lý AI (Throughput)** | ≥ 15.000 – 20.000 ảnh/giờ | Face only: `~29.600/h` (1 worker) \| Face + Bib: `~23.000/h` (2 workers) |
| **Tốc độ tìm kiếm (Latency)** | < 1.5 giây / lượt | Bib: `1 – 28 ms` DB \| Selfie AI: `358 – 527 ms` toàn trình *(nhanh hơn 3–4× SLA)* |
| **Mở khóa ảnh gốc** | < 5 giây (VietQR) / Tức thì (Miễn phí) | Đã đạt ở E2E local; chờ nghiệm thu Production |
| **Vòng đời lưu trữ (Lifecycle)** | Lưu nóng trên R2: 30–90 ngày | Chuyển sang NAS Cold Archive ở WBS `6.2` |

---

## 4. LỘ TRÌNH TRIỂN KHAI CHI TIẾT — BASELINE v1.5 (`104 MANDAY / 19 TUẦN`)

*Nguyên tắc quy đổi:* **1 MD (Manday)** = 1 ngày công hiệu quả (~6–7 giờ thực tế). Ngày bắt đầu kế hoạch: **21/12/2026**.

| Mã WBS | Hạng mục công việc chi tiết | Est. MD | Tuần | Trạng thái | Ghi chú quản trị |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **GĐ 1** | **Khởi động, Phân tích & Kiến trúc Hybrid (`1.1 → 1.3`)** | **11.0** | T1–T2 | ✅ 100% | Đã nghiệm thu & cập nhật v1.5 |
| **GĐ 2** | **Hạ tầng lõi, Web B2C & Thanh toán (`2.1 → 2.3`) [GATE 1]** | **19.0** | T3–T6 | ✅ 100% | Đã xong code + `CR-002` Paid/Free |
| **GĐ 3** | **Engine AI Ảnh tĩnh & Kiểm duyệt (`3.1 → 3.3`)** | **21.0** | T7–T10 | ✅ 100% | InsightFace CoreML + RapidOCR/PaddleOCR + Selfie Service |
| **GĐ 4** | **QA/QC, Load Test & Thử nghiệm thực địa (`4.1 → 4.3`) [GATE 2]** | **13.0** | T11–T13 | ✅ 100% | Đã benchmark thực tế 3 dataset (`8.533` ảnh) |
| **GĐ 5** | **Go-Live B2C, Admin Workspace & Tải ảnh Đa nguồn (`v1.5`)** | **21.0** | **T14–T17** | ✅ **100%** | **Hoàn thành toàn bộ `5.1 → 5.9` (`CR-004`)** |
| **5.1** | Go-live production monitoring (`/api/health`, `/api/internal/monitor`), SOP CSKH | 3.0 | T14 | ✅ 100% | Hoàn thành |
| **5.2** | Migration `0005` + Khung giao diện Admin Dark Sidebar & Xác thực Admin (`middleware.ts`) | 2.0 | T15 | ✅ 100% | `0005_v1_5_admin_workspace_and_ingest.sql`, `AdminShell.tsx`, `admin-auth.ts` |
| **5.3** | **[Mục 1a, 1b]** Tab **Tổng quan** (KPI + ≤30 sự kiện gần đây + Việc cần làm) & Tab **Sự kiện & Album** | 2.0 | T15 | ✅ 100% | `/admin`, `/admin/events`, `/api/admin/overview`, `/api/admin/events` |
| **5.4** | **[Mục 1c, 1d]** Tab **Đơn hàng** (lọc trạng thái, tìm mã đơn, CSKH) & Tab **Doanh thu** (tháng/sự kiện, CSV) | 2.5 | T15 | ✅ 100% | `/admin/orders`, `/admin/revenue`, `/api/admin/revenue/export` |
| **5.5** | **[Mục 2a, 2b, 2e]** Chi tiết Album (`/admin/events/[slug]`): **Tổng quan album**, **Chỉnh sửa** & **Kinh doanh** | 2.5 | T16 | ✅ 100% | `AlbumOverviewTab`, `EditEventTab`, `PricingTab` |
| **5.6** | **[Mục 2c, 2d]** Chi tiết Album: **Cấu hình Logo riêng** (6 vị trí + căn lề `px`, đóng preview/tải về) & **Tên miền** | 2.0 | T16 | ✅ 100% | `LogoConfigTab`, `DomainConfigTab`, `logo-config.ts`, `/api/events/by-domain` |
| **5.7** | **[Mục 3a]** Admin Tải ảnh từ **Máy tính** (kéo-thả thư mục, dedup SHA-256, Presigned R2, Live Mode) | 2.0 | T16 | ✅ 100% | `UploadCenterPanel.tsx`, `/api/admin/events/[slug]/ingest-jobs` |
| **5.8** | **[Mục 3b]** Đồng bộ ảnh từ **Google Drive** (dán link công khai / chia sẻ Service Account → R2 → AI) | 2.5 | T17 | ✅ 100% | `backend/ingest-worker/gdrive_sync.py`, `/api/admin/events/[slug]/ingest/gdrive` |
| **5.9** | **[Mục 3c]** Tải ảnh qua **SFTP** (`FileZilla`/`Cyberduck`/`WinSCP`) + SFTP Watcher đẩy R2 & AI | 2.5 | T17 | ✅ 100% | `backend/ingest-worker/sftp_watcher.py`, `/api/admin/events/[slug]/sftp` |
| **GĐ 6** | **Tối ưu Lưu trữ Lạnh, Upsell & AI Video** | **8.0** *(+2.5)* | **T18–T19** | ⬜ **0%** | **Hạng mục còn lại cuối cùng của Baseline v1.5** |
| **6.1** | `CR-003b` *(+2.5 MD Buffer)*: Sinh **Khung Finisher/Poster (4:5, 9:16)** & **Finish Clip 9:16** từ ảnh tĩnh | *(2.5)* | T18 | ⬜ 0% | Quick-Win tăng AOV, 0 chi phí GPU |
| **6.2** | Cron chuyển file gốc lạnh từ R2 sang NAS Cold Archive & tối ưu chi phí / index DB | 3.0 | T18 | ⬜ 0% | Chuyển từ `5.2` cũ |
| **6.3** | Prototype AI Video thật (`video_segments`, FFmpeg 1–2 fps + tracking + highlight dọc 9:16) | 5.0 | T19 | ⬜ 0% | Mở rộng tính năng AI Video trên nền tảng |
| **BUF** | Quỹ Buffer dự phòng rủi ro tích hợp, fix bug production (~11%) | **11.0** | T1–T19 | 🟦 13.6% | Đã dùng `1.5 MD` (`CR-002`, `CR-003a`), cấp phát `2.5 MD` (`6.1`), còn **`7.0 MD` tự do** |
| **TỔNG** | **Tổng khối lượng Baseline v1.5 (`CR-001` → `CR-004`)** | **104.0** | **19 Tuần** | **83.2%** | **`93.0 MD` thuần + `11.0 MD` Buffer (`86.5 MD` đã hoàn thành)** |

---

## 5. QUẢN TRỊ RỦI RO BỔ SUNG CHO v1.5

| Rủi ro mới (v1.5) | Mức độ | Biện pháp phòng ngừa & Xử lý |
| :--- | :---: | :--- |
| **Lộ thông tin quản trị / SFTP Credentials** | Cao | Bắt buộc xác thực Admin Session (`HttpOnly` signed cookie) cho toàn bộ `/admin/*` & `/api/admin/*`; tài khoản SFTP chroot cô lập từng sự kiện, tự động hết hạn sau ngày giải và có nút Reset mật khẩu 1 chạm. |
| **Nghẽn Vercel API khi upload hàng nghìn ảnh từ trình duyệt / Drive / SFTP** | Cao | Trình duyệt dùng **Presigned PUT** trực tiếp lên R2; Google Drive & SFTP chạy qua `backend/ingest-worker/` độc lập trên PC/NAS/VPS Staging. |
| **Google Drive giới hạn băng thông / quota API khi folder > 5.000 ảnh** | Trung bình | Dùng cơ chế retry exponential backoff, ghi nhận checkpoint vào `ingest_jobs` để tự động nối tiếp (resume) mà không tải lại ảnh đã trùng SHA-256. |
| **Đóng logo nhà tài trợ bị lệch trên ảnh dọc vs. ảnh ngang (`5.6`)** | Trung bình | Tính kích thước logo theo tỷ lệ phần trăm chiều rộng ảnh + khoảng cách `margin_x_px`/`margin_y_px` độc lập và cung cấp khung **Live Preview** trên cả ảnh ngang & dọc ngay trong trang cấu hình. |
| **Rủi ro nền tảng (Hybrid PC/NAS, VietQR, Nghị định 13)** | Cao | Giữ nguyên toàn bộ biện pháp phòng ngừa cốt lõi: không lưu vector selfie khách vãng lai (xử lý RAM-only trên `selfie_service.py`), cổng Takedown không cần đăng nhập, Rate Limiting chống quét danh tính (xem `docs/pm/governance/risk_register.md`). |
