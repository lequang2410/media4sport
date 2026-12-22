# KẾ HOẠCH TRIỂN KHAI DỰ ÁN MEDIA4SPORT.COM
**Nền tảng Web Thể thao Tích hợp AI: Nhận diện Khuôn mặt, Số Bib & Video**  
*Tài liệu Quản trị Dự án Tổng thể & Lộ trình Triển khai (19 Tuần / 104 Manday — Chiến lược B2C Paid/Free Event, Admin Workspace Đa nguồn, Hybrid PC/NAS, Solo Founder + AI)*

| Thông tin kiểm soát tài liệu | Chi tiết |
| :--- | :--- |
| **Phiên bản hiện tại (Version)** | **v1.5** (Phê duyệt **CR-004**: Đưa cụm **Admin Portal Đa Tab, Setup Chi tiết Album/Logo/Tên miền & Tải ảnh Đa nguồn PC/Google Drive/SFTP** lên **WBS 5.2 → 5.9**; đẩy các task cuối GĐ 5 cũ sang **GĐ 6: WBS 6.1 → 6.3**; Baseline **104 MD / 19 Tuần**) |
| **Ngày cập nhật** | 22/12/2026 |
| **Người lập / Vai trò** | Chủ dự án (Founder) & Cố vấn Quản trị Dự án (PM) |
| **Trạng thái** | Active Baseline — Đã hoàn tất `68.5 / 104 MD` (WBS `1.1 → 5.1`, `CR-002`, `CR-003a`), chuẩn bị triển khai cuốn chiếu `WBS 5.2 → 5.9` |

---

## NHẬT KÝ THAY ĐỔI PHIÊN BẢN (CHANGE LOG)

| Phiên bản | Ngày | Người cập nhật | Nội dung thay đổi / Tinh chỉnh | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| v1.0 | 18/12/2026 | PM | Khởi tạo bản kế hoạch tổng thể, kiến trúc kỹ thuật đề xuất, nhân sự 5 người và quản trị rủi ro. | Bản nháp (Draft) |
| v1.1 | 18/12/2026 | PM | Chuyển Go-live Giai đoạn 1 sang **B2C** (VietQR tự động, Tiled Watermark); đưa **Bib OCR** lên GĐ1 song song **Face Recognition**; chuyển **AI Video** sang GĐ2; tối ưu cho **Solo Founder + AI**. | Đã cập nhật |
| v1.2 | 19/12/2026 | PM | Bổ sung kiến trúc **Hybrid (Cloud + PC/NAS)**, Backend 2 mặt phẳng, Database `PostgreSQL + pgvector`, cấu trúc WBS `X.1/X.2/X.3` và 2 mốc Gate. | Đã thay thế |
| v1.3 | 21/12/2026 | Founder / PM | Phê duyệt `CR-002` (`0.5 MD` Buffer): Hỗ trợ 2 chế độ sự kiện (`pricing_mode`: `paid` / `free`), màn hình `/admin/events` và migration `0003`. | Đã thay thế |
| v1.4 | 21/12/2026 | Founder / PM | Phê duyệt `CR-003` (`3.5 MD` Buffer từ phân tích BibPix): Migration `0004` (`1.0 MD` — đã hoàn thành), Quick-Win Finisher Frame & Finish Clip (`2.5 MD`), phân kỳ Release 2.1/2.2 và Nghị định 13 hai mức. | Đã thay thế bởi v1.5 |
| **v1.5** | **22/12/2026** | **Founder / PM** | • **Phê duyệt `CR-004` (`+18.0 MD`, nâng Baseline từ `86 MD` → `104 MD / 19 Tuần`, giữ nguyên `7.0 MD` Buffer tự do):**<br>&nbsp;&nbsp;1. **Đẩy cụm Admin Portal & Upload Đa nguồn lên `WBS 5.2 → 5.9` (`18.0 MD`):**<br>&nbsp;&nbsp;&nbsp;&nbsp;– **Admin 4 tab chính:** `Tổng quan` (KPI + tối đa 30 sự kiện gần đây + Việc cần làm), `Sự kiện & album`, `Đơn hàng`, `Doanh thu`.<br>&nbsp;&nbsp;&nbsp;&nbsp;– **Workspace chi tiết Album (5 sub-tabs):** `Tổng quan album`, `Chỉnh sửa sự kiện/album`, `Cấu hình logo riêng` (**6 vị trí** Trên/Dưới × Trái/Trung tâm/Phải + tinh chỉnh khoảng cách mép lề `px` + tick linh hoạt đóng lên ảnh xem trước và/hoặc ảnh tải về), `Tên miền riêng`, `Cấu hình kinh doanh (Bán / Miễn phí)`.<br>&nbsp;&nbsp;&nbsp;&nbsp;– **Tải ảnh chủ động 3 nguồn + Chế độ Trực tiếp:** Từ **Máy tính** (kéo-thả cả thư mục, dedup SHA-256, Presigned R2), từ **Google Drive** (dán link thư mục công khai / chia sẻ Service Account, không cần OAuth trình duyệt), và qua **SFTP** (`FileZilla` / `Cyberduck` / `WinSCP`).<br>&nbsp;&nbsp;2. **Chuyển các hạng mục cuối GĐ 5 cũ sang Giai đoạn 6 (`WBS 6.1 → 6.3`):** `6.1` Finisher Frame & Finish Clip (`CR-003b`), `6.2` Cron NAS Cold Archive (`3.0 MD`), `6.3` Prototype AI Video (`5.0 MD`).<br>&nbsp;&nbsp;3. **Giữ gọn phạm vi:** Không triển khai ví `Credit`, `Import CSV danh sách BIB`, `Khung & màu`, `Ảnh khách mời` trong v1.5. | **Bản hiện tại (v1.5)** |

---

## 1. MÔ TẢ DỰ ÁN, ĐỊNH VỊ & PHẠM VI (SCOPE)

### 1.1. Mục tiêu tổng quát & Định vị chiến lược
Xây dựng nền tảng web thương mại điện tử ảnh/video thể thao tích hợp AI **Media4Sport.com**, phục vụ đa dạng các môn thể thao (Pickleball, Hyrox, Chạy bộ, Trail, Ba môn phối hợp, Đua xe...).

* **Release 1 (GĐ 1–5 — B2C Ảnh tĩnh + Admin Workspace & Tải ảnh Đa nguồn):**
  * **Phía Vận động viên (B2C):** Tìm ảnh bằng **Khuôn mặt (InsightFace 512-dim)** và/hoặc **Số Bib (RapidOCR/PaddleOCR + YOLOv8)**; hỗ trợ linh hoạt sự kiện **Thu phí (VietQR)** hoặc **Miễn phí (0đ)**; tải ảnh gốc không watermark qua *Signed URL 15 phút*.
  * **Phía Quản trị (Admin Workspace — v1.5):** Trung tâm vận hành 4 tab (`Tổng quan`, `Sự kiện & album`, `Đơn hàng`, `Doanh thu`), cấu hình chi tiết từng Album (`Logo BTC/Nhà tài trợ 6 vị trí + căn lề px`, `Tên miền riêng`, `Bán/Miễn phí`, `Bật/tắt tìm Bib/Face`), và chủ động đẩy ảnh qua **Máy tính / Google Drive / SFTP** kèm `Chế độ trực tiếp`.
* **Release 1.5 (GĐ 6 — Tối ưu OpEx & Quick-Win Upsell):** Đóng **Khung Finisher/Poster (4:5, 9:16)** + **Finish Clip 9:16** từ ảnh tĩnh (0 GPU), tự động chuyển file lạnh R2 → NAS Cold Archive, và Prototype AI Video thật (`video_segments`).
* **Release 2.1 (Retention, Gói năm & Thông báo tự động):** Tài khoản `users` (song song Guest Checkout), Gói năm (`subscriptions`), tự động gom ảnh đa giải (`avatar_vector` Opt-in theo Nghị định 13), thông báo đa kênh (`Email/Web Push` → bật `Zalo OA/ZNS` khi có OA xác thực), Digital Photobook.
* **Release 2.2 (AI Video Highlight & Marketplace):** AI Video Highlight 9:16 từ video quay thật 1080p/4K, cổng Marketplace Thợ ảnh (`photographer_id`) & đối tác in ấn vật lý.

### 1.2. Mô hình kinh doanh & Vận hành Sự kiện
1. **Sự kiện Thu phí (`pricing_mode = 'paid'`):** Admin nhập giá ảnh lẻ & giá Combo; VĐV mua không cần đăng nhập (Guest Checkout), thanh toán qua **VietQR (PayOS/SePay)** → mở khóa tải ảnh gốc trong `< 5 giây`.
2. **Sự kiện Miễn phí (`pricing_mode = 'free'`):** Dành cho giải do BTC/nhà tài trợ chi trả hoặc sự kiện cộng đồng. Giá khóa `0đ`, tự cấp `entitlements` tức thì. Admin có thể tick **đóng logo nhà tài trợ/BTC (6 vị trí + căn lề px)** ngay trên ảnh tải về để gia tăng giá trị cho nhà tài trợ.

---

## 2. KIẾN TRÚC KỸ THUẬT HYBRID (CLOUD + PC/NAS) & MULTI-SOURCE INGESTION

### 2.1. Chiến lược Hybrid (Tuân thủ Rule 02)
* **Public Edge & Core (Cloud — Vercel + Supabase + Cloudflare R2):** Phục vụ toàn bộ Web B2C, Admin UI, API Control Plane, Webhook VietQR, Custom Domain Rewrite (`middleware.ts`), và lưu trữ nóng (`Public Bucket` chứa Thumb ~20KB + Preview ~120KB; `Private Bucket` chứa ảnh gốc).
* **Private Compute & Multi-Source Ingest Plane (On-Prem PC/NAS hoặc VPS Staging):**
  * **Tải từ Máy tính (`5.7`):** Trình duyệt tính SHA-256 (Web Crypto) để dedup, đẩy thẳng lên `R2 Private Bucket` qua **Presigned PUT URL** (không nghẽn Next.js API).
  * **Tải từ Google Drive (`5.8`) & SFTP (`5.9`):** `backend/ingest-worker/` (`gdrive_sync.py` & `sftp_watcher.py` kết nối `atmoz/sftp`) stream ảnh trực tiếp lên `R2 Private Bucket`, sinh WebP Preview/Thumb (kèm Logo riêng nếu bật) lên `R2 Public Bucket` và đẩy job vào Redis AI Queue.
  * **AI Workers (`backend/ai-worker/`):** Kéo job từ Redis qua VPN/Token, tự động tắt Bib OCR khi sự kiện tắt cờ `enable_bib_search` (chống đọc nhầm số sân & tăng tốc 2.5×).

### 2.2. Thiết kế Database (`PostgreSQL + pgvector` — Migration `0001` → `0005`)
* **GĐ 1–4 (`0001` → `0004` — Đã áp dụng):** `events` (`pricing_mode`, `organizer`, `categories`), `albums`, `media_assets` (`photographer_id`, `checkpoint`, `r2_thumb_key`), `bib_detections`, `face_embeddings` (HNSW 512-dim), `orders`, `order_items` (`item_type`, `metadata`), `payment_webhook_events`, `entitlements`, `takedown_requests`, `biometric_consent_logs`, `video_segments`.
* **Mở rộng v1.5 (`0005_v1_5_admin_workspace_and_ingest.sql` — WBS `5.2`):**
  * `events`: bổ sung `cover_r2_key`, `province`, `visibility` (`'public' | 'unlisted'`), `enable_bib_search`, `enable_face_search`, `custom_domain` (UNIQUE), `logo_config` (JSONB: `logo_r2_key`, `vertical_align` `top|bottom`, `horizontal_align` `left|center|right`, `margin_x_px`, `margin_y_px`, `scale_pct`, `opacity`, `apply_on_preview`, `apply_on_download`), `live_ingest_enabled`.
  * `albums`: bổ sung `logo_config` (JSONB override riêng cho từng album con).
  * `media_assets`: bổ sung `original_filename`, `is_featured`, `ingest_source` (`'web' | 'gdrive' | 'sftp' | 'cli'`).
  * Bảng mới `ingest_jobs`: theo dõi lịch sử & tiến độ đồng bộ Google Drive / SFTP / Web Batch (`total_files`, `processed_files`, `duplicate_files`, `failed_files`, `status`, `error_log`).
  * Bảng mới `event_sftp_credentials`: quản lý tài khoản SFTP riêng cô lập theo từng sự kiện/album (`username`, `password_encrypted`, `is_active`, `expires_at`).

---

## 3. CAM KẾT CHẤT LƯỢNG (SLA) & CHÍNH SÁCH DỮ LIỆU

| Hạng mục | Chỉ số mục tiêu (KPI / SLA) | Kết quả đo thực tế gần nhất (8.533 ảnh) |
| :--- | :--- | :--- |
| **Độ chính xác AI (Ảnh tĩnh)** | Khuôn mặt ≥ 95% \| Số Bib ≥ 90% | 100% ảnh mẫu có mặt; 93.3% ảnh chạy đọc được Bib; `needs_review` 4.2% |
| **Tốc độ xử lý AI (Throughput)** | ≥ 15.000 – 20.000 ảnh/giờ | Face only: `~29.600/h` (1 worker) \| Face + Bib: `~23.000/h` (2 workers) |
| **Tốc độ tìm kiếm (Latency)** | < 1.5 giây / lượt | `1 – 28 ms` DB (`~0.23s` HTTP — nhanh gấp 6.5× SLA) |
| **Mở khóa ảnh gốc** | < 5 giây (VietQR) / Tức thì (Miễn phí) | Đã đạt ở E2E local; chờ nghiệm thu Production |
| **Vòng đời lưu trữ (Lifecycle)** | Lưu nóng trên R2: 30–90 ngày | Chuyển sang NAS Cold Archive ở WBS `6.2` |

---

## 4. LỘ TRÌNH TRIỂN KHAI CHI TIẾT — BASELINE v1.5 (`104 MANDAY / 19 TUẦN`)

*Nguyên tắc quy đổi:* **1 MD (Manday)** = 1 ngày công hiệu quả (~6–7 giờ thực tế). Ngày bắt đầu kế hoạch: **21/12/2026**.

| Mã WBS | Hạng mục công việc chi tiết | Est. MD | Tuần | Trạng thái | Ghi chú quản trị |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **GĐ 1** | **Khởi động, Phân tích & Kiến trúc Hybrid (`1.1 → 1.3`)** | **11.0** | T1–T2 | ✅ 100% | Đã nghiệm thu & cập nhật v1.5 |
| **GĐ 2** | **Hạ tầng lõi, Web B2C & Thanh toán (`2.1 → 2.3`) [GATE 1]** | **19.0** | T3–T6 | ✅ 100% | Đã xong code + `CR-002` Paid/Free |
| **GĐ 3** | **Engine AI Ảnh tĩnh & Kiểm duyệt (`3.1 → 3.3`)** | **21.0** | T7–T10 | ✅ 100% | InsightFace CoreML + RapidOCR/PaddleOCR |
| **GĐ 4** | **QA/QC, Load Test & Thử nghiệm thực địa (`4.1 → 4.3`) [GATE 2]** | **13.0** | T11–T13 | ✅ 100% | Đã benchmark thực tế 3 dataset (`8.533` ảnh) |
| **GĐ 5** | **Go-Live B2C, Admin Workspace & Tải ảnh Đa nguồn (`v1.5`)** | **21.0** | **T14–T17** | 🟡 **14%** | **Đang triển khai cuốn chiếu từng phần** |
| **5.1** | Go-live production monitoring (`/api/health`, `/api/internal/monitor`), SOP CSKH | 3.0 | T14 | ✅ 100% | Hoàn thành |
| **5.2** | Migration `0005` + Khung giao diện Admin Dark Sidebar & Xác thực Admin (`middleware.ts`) | 2.0 | T15 | ⬜ 0% | `CR-004` — Nền tảng Admin v1.5 |
| **5.3** | **[Mục 1a, 1b]** Tab **Tổng quan** (KPI + ≤30 sự kiện gần đây + Việc cần làm) & Tab **Sự kiện & Album** | 2.0 | T15 | ⬜ 0% | `CR-004` — Lọc, tìm kiếm, Modal tạo Event |
| **5.4** | **[Mục 1c, 1d]** Tab **Đơn hàng** (lọc trạng thái, tìm mã đơn, CSKH) & Tab **Doanh thu** (tháng/sự kiện, CSV) | 2.5 | T15 | ⬜ 0% | `CR-004` — Quản trị đơn & tài chính |
| **5.5** | **[Mục 2a, 2b, 2e]** Chi tiết Album (`/admin/events/[slug]`): **Tổng quan album**, **Chỉnh sửa** & **Kinh doanh** | 2.5 | T16 | ⬜ 0% | `CR-004` — Ảnh bìa, ẩn/hiện, bật/tắt Bib/Face |
| **5.6** | **[Mục 2c, 2d]** Chi tiết Album: **Cấu hình Logo riêng** (6 vị trí + căn lề `px`, đóng preview/tải về) & **Tên miền** | 2.0 | T16 | ⬜ 0% | `CR-004` — Phương án A + Custom Domain |
| **5.7** | **[Mục 3a]** Admin Tải ảnh từ **Máy tính** (kéo-thả thư mục, dedup SHA-256, Presigned R2, Live Mode) | 2.0 | T16 | ⬜ 0% | `CR-004` — Upload trực tiếp không nghẽn API |
| **5.8** | **[Mục 3b]** Đồng bộ ảnh từ **Google Drive** (dán link công khai / chia sẻ Service Account → R2 → AI) | 2.5 | T17 | ⬜ 0% | `CR-004` — `gdrive_sync.py` (không OAuth phức tạp) |
| **5.9** | **[Mục 3c]** Tải ảnh qua **SFTP** (`FileZilla`/`Cyberduck`/`WinSCP`) + SFTP Watcher đẩy R2 & AI | 2.5 | T17 | ⬜ 0% | `CR-004` — Tài khoản SFTP riêng từng Album |
| **GĐ 6** | **Tối ưu Lưu trữ Lạnh, Upsell & Chuẩn bị GĐ 2 Video** | **8.0** *(+2.5)* | **T18–T19** | ⬜ **0%** | **Triển khai sau khi hoàn tất GĐ 5** |
| **6.1** | `CR-003b` *(+2.5 MD Buffer)*: Sinh **Khung Finisher/Poster (4:5, 9:16)** & **Finish Clip 9:16** từ ảnh tĩnh | *(2.5)* | T18 | ⬜ 0% | Quick-Win tăng AOV, 0 chi phí GPU |
| **6.2** | Cron chuyển file gốc lạnh từ R2 sang NAS Cold Archive & tối ưu chi phí / index DB | 3.0 | T18 | ⬜ 0% | Chuyển từ `5.2` cũ |
| **6.3** | Prototype AI Video thật (`video_segments`, FFmpeg 1–2 fps + tracking + highlight dọc 9:16) | 5.0 | T19 | ⬜ 0% | Chuyển từ `5.3b` cũ (mở đầu Release 2.2) |
| **BUF** | Quỹ Buffer dự phòng rủi ro tích hợp, fix bug production (~11%) | **11.0** | T1–T19 | 🟦 13.6% | Đã dùng `1.5 MD` (`CR-002`, `CR-003a`), cấp phát `2.5 MD` (`6.1`), còn **`7.0 MD` tự do** |
| **TỔNG** | **Tổng khối lượng Baseline v1.5 (`CR-001` → `CR-004`)** | **104.0** | **19 Tuần** | **65.9%** | **`93.0 MD` thuần + `11.0 MD` Buffer (`68.5 MD` đã hoàn thành)** |

---

## 5. QUẢN TRỊ RỦI RO BỔ SUNG CHO v1.5

| Rủi ro mới (v1.5) | Mức độ | Biện pháp phòng ngừa & Xử lý |
| :--- | :---: | :--- |
| **Lộ thông tin quản trị / SFTP Credentials** | Cao | Bắt buộc xác thực Admin Session (`HttpOnly` signed cookie) cho toàn bộ `/admin/*` & `/api/admin/*`; tài khoản SFTP chroot cô lập từng sự kiện, tự động hết hạn sau ngày giải và có nút Reset mật khẩu 1 chạm. |
| **Nghẽn Vercel API khi upload hàng nghìn ảnh từ trình duyệt / Drive / SFTP** | Cao | Trình duyệt dùng **Presigned PUT** trực tiếp lên R2; Google Drive & SFTP chạy qua `backend/ingest-worker/` độc lập trên PC/NAS/VPS Staging. |
| **Google Drive giới hạn băng thông / quota API khi folder > 5.000 ảnh** | Trung bình | Dùng cơ chế retry exponential backoff, ghi nhận checkpoint vào `ingest_jobs` để tự động nối tiếp (resume) mà không tải lại ảnh đã trùng SHA-256. |
| **Đóng logo nhà tài trợ bị lệch trên ảnh dọc vs. ảnh ngang (`5.6`)** | Trung bình | Tính kích thước logo theo tỷ lệ phần trăm cạnh ngắn hoặc chiều rộng ảnh + khoảng cách `margin_x_px`/`margin_y_px` độc lập và cung cấp khung **Live Preview** trên cả ảnh ngang & dọc ngay trong trang cấu hình. |
| **Rủi ro nền tảng (Hybrid PC/NAS, VietQR, Nghị định 13 hai mức)** | Cao | Giữ nguyên toàn bộ biện pháp phòng ngừa từ Baseline v1.4 (xem `docs/pm/governance/risk_register.md`). |
