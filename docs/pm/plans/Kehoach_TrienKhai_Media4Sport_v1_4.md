# KẾ HOẠCH TRIỂN KHAI DỰ ÁN MEDIA4SPORT.COM
**Nền tảng Web Thể thao Tích hợp AI: Nhận diện Khuôn mặt, Số Bib & Video**  
*Tài liệu Quản trị Dự án Tổng thể & Lộ trình Triển khai (16 Tuần / 86 Manday — Chiến lược B2C linh hoạt Paid/Free Event, Quick-Win Upsell, Hybrid PC/NAS, Solo Founder + AI)*

| Thông tin kiểm soát tài liệu | Chi tiết |
| :--- | :--- |
| **Phiên bản hiện tại (Version)** | **v1.4** (Cập nhật **CR-003** từ phân tích đối thủ **BibPix**: Mở rộng Schema `0004` đa môn/đa sản phẩm/đa nhiếp ảnh gia, Quick-Win **Finisher Frame & Finish Clip 9:16**, phân kỳ **Release 2.1 / 2.2** & chính sách Nghị định 13 hai cấp) |
| **Ngày cập nhật** | 21/12/2026 |
| **Người lập / Vai trò** | Chủ dự án (Founder) & Cố vấn Quản trị Dự án (PM) |
| **Trạng thái** | Active Baseline — Đã phê duyệt **CR-003**, đang triển khai GĐ 5 (`67.5 / 86 MD` hoàn tất; quỹ Buffer đã cấp phát `4.0 / 11.0 MD`, còn dự phòng `7.0 MD`) |

---

## NHẬT KÝ THAY ĐỔI PHIÊN BẢN (CHANGE LOG)

| Phiên bản | Ngày | Người cập nhật | Nội dung thay đổi / Tinh chỉnh | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| v1.0 | 18/12/2026 | PM | Khởi tạo bản kế hoạch tổng thể, kiến trúc kỹ thuật đề xuất, nhân sự 5 người và quản trị rủi ro. | Bản nháp (Draft) |
| v1.1 | 18/12/2026 | PM | Chuyển Go-live Giai đoạn 1 sang **B2C** (VietQR tự động, Tiled Watermark); đưa **Bib OCR** lên GĐ1 song song **Face Recognition**; chuyển **AI Video** sang GĐ2; tối ưu cho **Solo Founder + AI**. | Đã cập nhật |
| v1.2 | 19/12/2026 | PM | • Bổ sung chi tiết **Kiến trúc Hybrid (Cloud + PC/NAS riêng)**.<br>• Đặc tả chi tiết **Backend (2 mặt phẳng API/Worker)** & **Database Schema (`PostgreSQL + pgvector`)**.<br>• Chia nhỏ 5 giai đoạn theo cấu trúc **X.1 / X.2 / X.3**, ước lượng Manday và **2 mốc Gate (Go/No-Go)**. | Đã thay thế bởi v1.3 |
| v1.3 | 21/12/2026 | Founder / PM | • **Cập nhật WBS 1.1 (`CR-002`, `0.5 MD`):** Hỗ trợ 2 chế độ sự kiện (`pricing_mode`: `paid` nhập giá tay / `free` tặng miễn phí 0đ tự cấp `entitlements`), màn hình `/admin/events` và migration `0003_event_pricing_mode.sql`. | Đã thay thế bởi v1.4 |
| **v1.4** | **21/12/2026** | **Founder / PM** | • **Phê duyệt `CR-003` (`3.5 MD` từ Buffer — còn lại `7.0 MD` dự phòng) từ phân tích đối thủ BibPix:**<br>&nbsp;&nbsp;1. **Schema-ready (`0004` — `1.0 MD`):** Bổ sung `events.organizer`, `events.categories` (JSONB thay cho `distances` để dùng đa môn: Chạy bộ 5K–42K, Pickleball/Hyrox); `media_assets.photographer_id`, `checkpoint`, `r2_thumb_key`; mở rộng `order_items` (`asset_id` nullable, `item_type`: `photo`/`clip`/`frame`/`photobook`/`subscription`, `metadata` JSONB).<br>&nbsp;&nbsp;2. **Quick-Win Upsell (`2.5 MD` — mở rộng Task 5.3):** Tách **5.3a** làm **Khung Finisher/Poster (4:5, 9:16)** bằng `sharp` & **Finish Clip 9:16** ghép từ ảnh tĩnh (`FFmpeg` + nhạc + thành tích, 0 chi phí GPU); **5.3b** giữ nguyên Prototype AI Video Tracking thật.<br>&nbsp;&nbsp;3. **Quy hoạch rõ Giai đoạn 2 thành Release 2.1 (Retention: `users` song song Guest Checkout, `subscriptions` Gói năm, `notifications` ưu tiên Email/Web Push → bật Zalo OA/ZNS khi có OA xác thực, Digital Photobook) & Release 2.2 (AI Video Highlight thật, Marketplace Thợ ảnh, In ấn đối tác).**<br>&nbsp;&nbsp;4. **Cập nhật Nghị định 13 (2 mức dữ liệu sinh trắc học):** Phân tách rõ khách vãng lai (xóa vector tạm ≤ 24h) và thành viên Opt-in Gói năm (`avatar_vector` có đồng thuận riêng & nút xóa vĩnh viễn 1 chạm). | **Bản hiện tại (v1.4)** |

---

## 1. MÔ TẢ DỰ ÁN, ĐỊNH VỊ & PHẠM VI (SCOPE)

### 1.1. Mục tiêu tổng quát & Định vị chiến lược
Xây dựng nền tảng web thương mại điện tử ảnh/video thể thao tích hợp AI **Media4Sport.com**, phục vụ đa dạng các môn thể thao (Pickleball, Hyrox, Chạy bộ, Trail, Ba môn phối hợp, Đua xe...).

* **Giai đoạn 1 (Release 1 — Ảnh tĩnh đa năng & Quick-Win Upsell):** Kết hợp đồng thời **Nhận diện khuôn mặt (Face Recognition)** và **Nhận diện số Bib (Bib OCR)**; hỗ trợ linh hoạt sự kiện bán có phí hoặc tặng miễn phí; bổ sung sản phẩm giá trị gia tăng không tốn GPU (**Finisher Frame 4:5/9:16** & **Finish Clip 9:16** từ bộ ảnh đã mua).
* **Giai đoạn 2A (Release 2.1 — Retention, Gói năm & Thông báo tự động):** Xây dựng kho ảnh đa giải cá nhân (`users`, `subscriptions`), tự động gom ảnh qua `avatar_vector` (Opt-in theo Nghị định 13), hệ thống thông báo tự động (`notifications`: Email/Web Push trước, kích hoạt **Zalo OA/ZNS** ngay khi hoàn tất xác thực OA) và **Digital Photobook** lật trang chia sẻ công khai.
* **Giai đoạn 2B (Release 2.2 — AI Video Highlight thật & Marketplace):** Tạo khác biệt vượt trội so với đối thủ bằng **AI Video Indexing & Auto-Highlight Reels** từ video quay thật 1080p/4K (`video_segments`), cổng Marketplace cho thợ ảnh tự do (`photographer_id`) và đối tác in ấn vật lý.

### 1.2. Mô hình kinh doanh & Triển khai Sự kiện (Go-Live Strategy)
* **Giai đoạn 1 (Go-Live — B2C linh hoạt theo từng Sự kiện — `CR-002` & `CR-003`):**
  VĐV quét mã QR tại giải → nhập **số Bib** hoặc chụp/tải **ảnh Selfie** → xem lưới ảnh siêu nhanh (`r2_thumb_key`) & xem chi tiết phủ **Tiled Watermark** (`r2_preview_key`). Tùy chế độ phát hành mà **Admin chọn khi khởi tạo Event**:
  1. **Sự kiện Bán theo định giá nhập vào (`pricing_mode = 'paid'`):** Admin nhập giá ảnh lẻ, giá Combo và các tùy chọn Upsell (Khung Finisher / Finish Clip) → VĐV mua **không cần đăng nhập (Guest Checkout)**, thanh toán qua **VietQR (PayOS / SePay)** *(mọi app ngân hàng & MoMo đều quét được VietQR; ví điện tử tích hợp trực tiếp sẽ cân nhắc ở GĐ2)* → nhận link tải file gốc không watermark (*Signed URL 15 phút*) trong 1–2 chạm.
  2. **Sự kiện Tặng miễn phí cho VĐV (`pricing_mode = 'free'`):** Dành cho giải đấu do BTC / nhà tài trợ chi trả hoặc sự kiện cộng đồng. Giá tự động khóa `0đ` → VĐV chọn ảnh và bấm **"Nhận ảnh gốc miễn phí"** → hệ thống tự mở khóa quyền tải (`entitlements`) ngay lập tức (bỏ qua bước VietQR) → tải file gốc không watermark qua *Signed URL 15 phút*.
* **Giai đoạn 2 (Mở rộng doanh thu định kỳ & B2B):**
  * **Release 2.1:** Mở bán **Gói năm (`annual_pass`) / Event Pass (`subscriptions`)** giúp VĐV lưu giữ & tự động gom ảnh xuyên suốt mọi giải đấu, tặng kèm Digital Photobook & thông báo tự động khi có ảnh mới.
  * **Release 2.2:** Mở bán gói **Combo Ảnh + Video Highlight thật**, chế độ **B2B / White-label** (đóng khung logo nhà tài trợ cho BTC) và cổng **Marketplace Thợ ảnh**.

---

## 2. KIẾN TRÚC KỸ THUẬT HYBRID (CLOUD + PC/NAS) & CHI TIẾT BACKEND/DB

### 2.1. Chiến lược tận dụng PC riêng & NAS riêng (Mô hình Hybrid)
Để giảm chi phí cố định (OpEx) nhưng **không tạo điểm lỗi đơn (SPOF)** trong ngày giải:
* **Public Edge & Core (Cloud / Managed — phục vụ trực tiếp người dùng):**
  * Frontend **Next.js (Vercel)** + API + Auth + Webhook VietQR (idempotent).
  * Lưu trữ **Cloudflare R2 + CDN** (tách bucket `Public` chứa ảnh thumbnail ~40KB + preview WebP ~150KB có watermark và `Private` chứa ảnh gốc; **miễn phí 100% egress**).
  * **KHÔNG** host Database chính, API thanh toán hay serve ảnh preview trực tiếp từ mạng gia đình.
* **Private Compute & Archive (On-prem PC & NAS riêng):**
  * **PC riêng (GPU NVIDIA):** Làm **AI Dev & Batch Worker nội bộ** (chạy thử/fine-tune trên 10.000+ ảnh thực tế, xử lý batch ảnh/video qua VPN **Tailscale/WireGuard + worker token** để không đốt tiền GPU thuê theo giờ).
  * **NAS riêng:** Làm **Cold Archive / Backup 3-2-1** cho file gốc JPEG/MP4 sau 30–90 ngày và làm **Staging / Ingestion buffer** cho bộ ảnh thô của thợ ảnh trước khi đồng bộ lên Cloud.

### 2.2. Thiết kế Backend (Modular Monolith + Async Worker)
Tách rõ **2 mặt phẳng (planes)** để dễ bảo trì với 1 người:
1. **Control / API Plane:** Xử lý quản lý sự kiện (`paid` / `free`, `organizer`, `categories`), album/checkpoint, giỏ hàng đa loại sản phẩm (`photo`, `clip`, `frame`, `photobook`, `subscription`), webhook thanh toán VietQR (**bắt buộc Idempotency Key**), luồng tự cấp `entitlements` `0đ` cho sự kiện miễn phí (`free_gift`), rate limiting cho endpoint tìm kiếm selfie, và cấp **Signed URL** ngắn hạn (15 phút) cho file gốc.
2. **Async Job Plane:** Message Queue (Redis / BullMQ hoặc tương đương) điều phối các job: `ingest`, `thumb_and_watermark`, `bib_ocr`, `face_embed`, `finisher_frame`, `finish_clip_slideshow`, và (ở GĐ2B) `video_probe`, `track`, `highlight_cut`. Có cơ chế retry với backoff và hash SHA-256 chống trùng ảnh.
* **Upload Workflow:** Upload trực tiếp từ trình duyệt/công cụ photographer qua **Presigned URL** lên R2 (hoặc đồng bộ FTP/Rclone vào NAS staging) để không nghẽn server API.

### 2.3. Thiết kế Database (`PostgreSQL + pgvector`)
Sử dụng 1 cụm PostgreSQL duy nhất (khuyến nghị **Supabase**) cho cả dữ liệu nghiệp vụ và vector. **Giữ vững lợi thế thiết kế tách bảng AI của Media4Sport** (không gộp `bib_detections` & `face_embeddings` thành 1 bảng thưa):

* **Các bảng cốt lõi (Giai đoạn 1 — Migration `0001` → `0004`):**
  * `events`, `albums`: Quản lý giải đấu, `sport_type`, `organizer`, `categories` (JSONB linh hoạt cho cả `["5K","10K","21K","42K"]` lẫn `["Đôi nam","Đôi nữ","Pro","Open"]`), `pricing_mode` (`'paid' | 'free'`), định giá ảnh lẻ/combo.
  * `media_assets`: Lưu metadata ảnh/video, `photographer_id` (nullable — mở sẵn cho Marketplace), `checkpoint` (`start`, `finish`, `15km`, `court_1`...), `r2_original_key`, `r2_preview_key` (1280px watermark), `r2_thumb_key` (~400px siêu nhẹ cho lưới mobile), `sha256_hash`, vòng đời `storage_tier` (`hot_r2` / `cold_nas`), `ai_status`.
  * `bib_detections`: `asset_id`, `event_id`, `bib_number`, `bbox`, `confidence`, cờ `needs_review`, `is_verified`.
  * `face_embeddings`: `asset_id`, `event_id`, `bbox`, cột `embedding` (`VECTOR(512)` InsightFace), `confidence`.
  * `orders`, `order_items`, `payment_webhook_events`, `entitlements`:
    * `orders`: hỗ trợ Guest Checkout (`access_token_hash`), thanh toán VietQR (`single_pack`, `combo_all`) và đơn tặng miễn phí (`free_gift`).
    * `order_items` *(nâng cấp `0004`)*: cho phép `asset_id` `NULL` (khi mua gói năm/photobook), thêm `item_type` (`'photo' | 'clip' | 'frame' | 'photobook' | 'subscription'`) và `metadata` (JSONB: `ratio`, `template_id`, `finisher_name`, `category`, `finish_time`...).
  * `takedown_requests`, `biometric_consent_logs`: Quản lý yêu cầu gỡ/làm mờ ảnh và audit log đồng thuận theo Nghị định 13/2023/NĐ-CP.
* **Chỉ mục (Index) tối ưu hiệu năng:**
  * B-tree cho `(event_id, bib_number)`, `(event_id, checkpoint)`, và partial index cho cờ `needs_review`.
  * **HNSW** cho `face_embeddings` kèm bộ lọc theo `event_id` để giữ latency < 1.5 giây.
* **Mở rộng Giai đoạn 2A (Release 2.1 — Retention & Growth):**
  * `users`: Tài khoản tùy chọn (giữ song song Guest Checkout), `phone`, `email`, `role` (`runner`, `photographer`, `admin`), `zalo_id`, `avatar_vector` (`VECTOR(512)` HNSW — chỉ lưu khi Opt-in).
  * `subscriptions`: `user_id`, `plan_type` (`annual_pass`, `event_pass`), `storage_limit_gb`, `used_storage_gb`, `start_date`, `end_date`, `status`.
  * `notifications`: `user_id`, `channel` (`email`, `web_push`, `zalo_zns`), `template_id`, `payload` (JSONB), `status`, `sent_at`.
* **Mở rộng Giai đoạn 2B (Release 2.2 — AI Video):**
  * `video_segments` *(đã tạo sẵn trong `0001`)*: `asset_id`, `event_id`, `start_ms`, `end_ms`, `track_id`, `bib_number`, `representative_face_id`.

---

## 3. CAM KẾT CHẤT LƯỢNG (SLA) & CHÍNH SÁCH DỮ LIỆU

| Hạng mục | Chỉ số mục tiêu (KPI / SLA) | Ghi chú kỹ thuật |
| :--- | :--- | :--- |
| **Độ chính xác AI (Ảnh tĩnh)** | Khuôn mặt ≥ 95%<br>Số Bib ≥ 90% | Đo kiểm trên bộ ảnh thực tế (nắng gắt, ngược sáng, mưa, blur). |
| **Tốc độ xử lý (Throughput)** | ≥ 15.000 - 20.000 ảnh/giờ | Kết hợp PC GPU worker (nội bộ) và auto-scale Cloud GPU (Modal/RunPod) khi cao điểm. |
| **Tốc độ tìm kiếm (Latency)** | < 1.5 giây / lượt tìm kiếm | Truy vấn `pgvector` HNSW lọc theo `event_id`; hiển thị lưới ảnh bằng `r2_thumb_key`. |
| **Xác nhận mở khóa ảnh gốc** | < 5 giây (VietQR) / Tức thì (Event miễn phí) | Webhook idempotent cho event `paid`; cấp ngay `entitlements` trong 1 transaction cho event `free`. |
| **Vòng đời dữ liệu (Lifecycle)** | Lưu nóng trên R2: 30–90 ngày | Sau thời gian này cron tự chuyển file gốc sang NAS Cold Archive. |

---

## 4. LỘ TRÌNH TRIỂN KHAI CHI TIẾT (WBS X.1 / X.2 / X.3 & 86 MANDAY)

*Nguyên tắc quy đổi:* **1 MD (Manday)** = 1 ngày công hiệu quả (~6–7 giờ thực tế). Ngày bắt đầu kế hoạch: **21/12/2026**.

| Mã WBS | Hạng mục công việc chi tiết | Est. MD | Vai trò / Ghi chú quản trị |
| :--- | :--- | :---: | :--- |
| **GĐ 1** | **Khởi động, Phân tích & Kiến trúc Hybrid** | **11** | *Đã hoàn thành 100%* |
| **1.1** | Phạm vi B2C, chế độ Event bán nhập giá / tặng miễn phí (`CR-002`), Nghị định 13 (chính sách 2 mức sinh trắc học), gỡ ảnh | 3 | PM/PO (đã cập nhật v1.4) |
| **1.2** | Thiết kế ERD (`events`, `media_assets`, `bib_detections`, `face_embeddings`, `orders`/`order_items`/`entitlements`), bucket public/private, presigned URL & idempotency | 4 | Backend/DB (Migration `0001`–`0003` xong; `0004` trong `CR-003`) |
| **1.3** | Kiến trúc Hybrid PC/NAS (Tailscale/VPN + worker token), wireframe mobile-first (tải 1 chạm iOS, tìm Bib + Selfie), chốt ngưỡng `needs_review` | 4 | Architect/UI |
| **GĐ 2** | **Hạ tầng lõi, Web B2C & Thanh toán** | **19** | *Đã hoàn thành 100%* |
| **2.1** | Khởi tạo PostgreSQL + `pgvector`, Cloudflare R2/CDN, CI/CD, monitoring cơ bản | 5 | DevOps/Backend |
| **2.2** | Admin khởi tạo Event (Paid/Free), upload presigned/FTP staging, sinh WebP preview + Tiled Watermark, quản lý album/ảnh | 7 | Full-stack (`/admin/events`) |
| **2.3** | Giỏ hàng, checkout VietQR tự động (webhook idempotent) + luồng nhận ảnh miễn phí 0đ (`free_gift`), cấp Signed URL tải gốc, lịch sử tải | 7 | Full-stack (**Mốc Gate 1: Go/No-Go**) |
| **GĐ 3** | **Engine AI Ảnh tĩnh (Bib OCR + Face) & Kiểm duyệt** | **21** | *Đã hoàn thành 100%* |
| **3.1** | Dựng job queue (Redis/BullMQ), kết nối PC GPU worker (hoặc Cloud GPU) an toàn, xử lý retry & dedup | 6 | Backend/AI |
| **3.2** | Pipeline **YOLOv8 + PaddleOCR** (Bib) và **InsightFace** (Face), lưu confidence & index theo giải | 9 | AI Eng (kèm bộ test thực tế) |
| **3.3** | Search UI kết hợp Bib/Selfie (chụp camera trực tiếp & thư viện) + rate limit, màn hình Admin sửa nhanh các ca `needs_review` | 6 | Full-stack |
| **GĐ 4** | **QA/QC, Load Test & Thử nghiệm thực địa** | **13** | *Đã hoàn thành 100%* |
| **4.1** | Benchmark AI trên ảnh thực tế (ngược sáng, mưa, mờ chuyển động), tinh chỉnh ngưỡng confidence | 5 | AI/QA |
| **4.2** | Load test (1.000+ user), test webhook trùng/lỗi, kiểm tra bảo mật Signed URL & luồng takedown | 4 | QA/Backend |
| **4.3** | Soft-launch 1 giải nhỏ/buổi đấu, đo SLA (tốc độ xử lý, search latency), chốt SOP & backup NAS | 4 | PM/QA (**Mốc Gate 2: Go/No-Go**) |
| **GĐ 5** | **Go-Live B2C, Quick-Win Upsell & Chuẩn bị Giai đoạn 2** | **11** | *Đã xong 5.1 (3/11 MD)* |
| **5.1** | Go-live production, alert queue/disk/webhook, quy trình CSKH & gỡ ảnh | 3 | Ops/PM (Hoàn thành) |
| **5.2** | Cron chuyển file gốc cũ từ R2 sang NAS Cold Archive, tối ưu chi phí & index DB | 3 | Backend/Ops (Chưa bắt đầu) |
| **5.3** | **5.3a (`CR-003` — `+2.5 MD` Buffer):** Sinh **Khung Finisher/Poster (4:5, 9:16)** bằng `sharp` + **Finish Clip 9:16** từ ảnh tĩnh (`FFmpeg` + nhạc + thành tích).<br>**5.3b (`5 MD` gốc):** Prototype AI Video thật (`video_segments`, FFmpeg 1–2 fps + tracking + highlight dọc 9:16). | 5 *(+2.5 CR)* | AI/Backend (Chưa bắt đầu) |
| **Buffer** | Dự phòng rủi ro tích hợp, đổi scope nhỏ, fix bug production (~15%) | **11** | **Đã dùng `0.5 MD` (`CR-002`), đã cấp phát `3.5 MD` (`CR-003`: `1.0 MD` Migration `0004` + `2.5 MD` 5.3a), còn dự phòng `7.0 MD`** |
| **TỔNG** | **Tổng khối lượng Baseline v1.4 / v2.0** | **86 MD** | **`75 MD` thuần + `11 MD` buffer (CR-001, CR-002, CR-003)** |

### Hai mốc kiểm soát chất lượng (Gate Go/No-Go)
* **Gate 1 (Sau 2.3):** Luồng B2C (cả Event bán có phí VietQR và Event tặng miễn phí `0đ`) + tải gốc không watermark phải hoạt động trơn tru mới dồn lực sang làm AI.
* **Gate 2 (Sau 4.3):** Đạt ngưỡng độ chính xác (Bib ≥ 90%, Face ≥ 95%) và SLA tốc độ trên giải thử nghiệm mới mở bán rộng rãi.

---

## 5. CƠ CẤU NGUỒN LỰC & BỘ CÔNG CỤ AI (SOLO FOUNDER + AI)

| Vai trò | Cách thực hiện | Công cụ đề xuất |
| :--- | :--- | :--- |
| **PM / Product Owner** | Chủ dự án trực tiếp quản trị MD, 2 mốc Gate, cấu hình chế độ sự kiện (Paid/Free) và làm việc với BTC/thợ ảnh. | Notion / Linear + Gemini / ChatGPT |
| **UI/UX Designer** | Dùng AI tạo giao diện chuẩn Mobile-first từ mô tả, xuất thẳng code Tailwind CSS. | v0.dev / Lovable / Figma AI |
| **Full-stack & AI Dev** | Chủ dự án lập trình với sự hỗ trợ viết code, debug và tối ưu thuật toán từ AI. | Cursor IDE / Claude Code / GitHub Copilot |
| **QA / Tester** | Tự động hóa test bằng AI và kiểm thử thực địa. | Playwright + K6 (Load test) |

---

## 6. DỰ TOÁN NGÂN SÁCH SƠ BỘ (LEAN BUDGET BASELINE)

* **Công cụ AI hỗ trợ dev:** ~$60 – $100 / tháng (Cursor Pro, Claude/ChatGPT Plus, v0).
* **Hạ tầng Cloud cố định (OpEx nền):** ~$30 – $50 / tháng (Vercel + Supabase + Cloudflare R2 cơ bản — giảm mạnh nhờ đẩy lưu trữ lạnh về NAS).
* **Chi phí Biến đổi (theo giải đấu):**
  * **GPU:** Tận dụng tối đa **PC riêng** cho dev/test và batch nhỏ; chỉ thuê Serverless GPU (**Modal / RunPod**) khi giải lớn cần throughput cao (~$8 – $20 / 10.000 ảnh). *Lưu ý: Khung Finisher & Finish Clip (5.3a) chạy thuần CPU (`sharp`/`FFmpeg`), không phát sinh chi phí GPU.*
  * **Thanh toán VietQR (PayOS / SePay):** Phí rất thấp hoặc miễn phí tùy gói (áp dụng cho Event `paid`; Event `free` không phát sinh phí cổng thanh toán).
  * **Thông báo (Release 2.1):** Email/Web Push gần như miễn phí; Zalo ZNS tính phí theo tin nhắn (~200–350đ/tin) khi kích hoạt OA xác thực.

---

## 7. QUẢN TRỊ RỦI RO TRỌNG YẾU (RISK MANAGEMENT)

| Rủi ro | Mức độ | Biện pháp phòng ngừa & Xử lý |
| :--- | :--- | :--- |
| **Mất điện / rớt mạng tại nhà (khi dùng PC/NAS)** | Cao | Tuyệt đối không đặt DB chính, API thanh toán hay serve ảnh preview ở nhà; PC chỉ kéo job qua queue, nếu ngắt kết nối tự fallback sang Cloud GPU. |
| **Thất thoát doanh thu / Crawl ảnh hàng loạt (Paid & Free)** | Cao | Phủ **Tiled Watermark** trên ảnh preview WebP (~150KB); file gốc nằm ở bucket `Private`, chỉ trả qua *Signed URL* (15 phút) sau khi có bản ghi `entitlements` hợp lệ (giới hạn `10 lượt/ảnh/đơn`, kể cả Event miễn phí). |
| **Cấu hình nhầm chế độ Paid/Free khi tạo Event** | Trung bình | Tách rõ 2 thẻ chọn trực quan khi Admin tạo Event trên `/admin/events`, kết hợp ràng buộc CHECK constraint ở tầng DB (`events_pricing_consistency_check`) và API validation. |
| **Đội chi phí GPU khi xử lý Video (GĐ2)** | Rất cao | Ra mắt **Finish Clip từ ảnh tĩnh (5.3a)** bằng CPU trước để thu doanh thu sớm; với AI Video thật (5.3b / Release 2.2), trích xuất tối đa 1–2 frame/giây + Object Tracking ở 720p, chỉ cắt clip gốc 1080p/4K sau khi VĐV thanh toán. |
| **Sai sót nhận diện Bib / Khuôn mặt** | Trung bình – Cao | Tìm kiếm kết hợp (nhập Bib hoặc chụp/tải Selfie); gắn cờ `needs_review` cho ảnh độ tin cậy thấp để Admin duyệt nhanh. |
| **Pháp lý dữ liệu sinh trắc học (Nghị định 13/2023/NĐ-CP) — Chính sách 2 mức (`v1.4`)** | Cao | **Mức 1 (Khách vãng lai):** Checkbox đồng ý trước khi tải selfie; tự xóa vector selfie tạm ≤ 24h; cổng **Takedown** không cần đăng nhập; Rate Limiting chống quét danh tính.<br>**Mức 2 (Thành viên Gói năm — Release 2.1):** Chỉ lưu `users.avatar_vector` khi VĐV **Opt-in riêng** (ghi log `biometric_consent_logs` loại `persistent_profile`) và cung cấp nút **"Tắt tự động gom ảnh & xóa vĩnh viễn dữ liệu khuôn mặt"** 1 chạm. |
| **Chưa có Zalo OA xác thực khi lên Release 2.1** | Trung bình | Thiết kế bảng `notifications` đa kênh ngay từ đầu: chạy **Email + Web Push** trước và bật kênh **Zalo ZNS** ngay khi hoàn tất pháp nhân/HKD xác thực Zalo OA. |
| **Trễ tiến độ (Solo Founder)** | Trung bình – Cao | Tuân thủ kỷ luật **Scope Freeze** và kiểm soát chặt quỹ Buffer (**còn `7.0 / 11.0 MD`** sau `CR-002` & `CR-003`); giữ nguyên nguyên tắc không làm tài khoản/Gói năm hay Marketplace trước khi Go-Live GĐ 1 ổn định. |

---

## 8. TRẠNG THÁI HIỆN TẠI & BƯỚC TIẾP THEO (SAU v1.4)
* **Đã hoàn thành (`67.5 / 86 MD`):** Toàn bộ Task `1.1` → `5.1` và `CR-002` (Event `paid` / `free`).
* **Hạng mục còn lại của Baseline v1.4 (`11.5 MD` việc cần làm + `7.0 MD` Buffer dự phòng):**
  1. **CR-003a — Migration `0004` (`1.0 MD`):** Bổ sung `events` (`organizer`, `categories`), `media_assets` (`photographer_id`, `checkpoint`, `r2_thumb_key`), `order_items` (`asset_id` nullable, `item_type`, `metadata`).
  2. **Task 5.2 (`3.0 MD`):** Cron chuyển file gốc cũ từ R2 sang NAS Cold Archive, tối ưu chi phí & index DB.
  3. **Task 5.3a (`2.5 MD` — `CR-003b`):** Sinh **Khung Finisher/Poster (4:5, 9:16)** bằng `sharp` + **Finish Clip 9:16** từ bộ ảnh đã mua bằng `FFmpeg`.
  4. **Task 5.3b (`5.0 MD`):** Prototype AI Video thật (`video_segments`, FFmpeg 1–2 fps + tracking + cắt highlight dọc 9:16) mở đầu Release 2.2.
