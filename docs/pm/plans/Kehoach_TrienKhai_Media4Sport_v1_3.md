# KẾ HOẠCH TRIỂN KHAI DỰ ÁN MEDIA4SPORT.COM
**Nền tảng Web Thể thao Tích hợp AI: Nhận diện Khuôn mặt, Số Bib & Video**  
*Tài liệu Quản trị Dự án Tổng thể & Lộ trình Triển khai (16 Tuần / 86 Manday — Chiến lược B2C linh hoạt Paid/Free Event, Hybrid PC/NAS, Solo Founder + AI)*

| Thông tin kiểm soát tài liệu | Chi tiết |
| :--- | :--- |
| **Phiên bản hiện tại (Version)** | **v1.3** (Cập nhật **CR-002 / WBS 1.1**: Hỗ trợ Event **Bán theo định giá nhập vào** & Event **Tặng miễn phí cho VĐV** chọn khi Admin khởi tạo Event; đồng bộ Baseline **86 MD**) |
| **Ngày cập nhật** | 21/12/2026 |
| **Người lập / Vai trò** | Chủ dự án (Founder) & Cố vấn Quản trị Dự án (PM) |
| **Trạng thái** | Active Baseline — Đang triển khai GĐ 5 (hoàn tất Task 1.1 – 5.1 & CR-002) |

---

## NHẬT KÝ THAY ĐỔI PHIÊN BẢN (CHANGE LOG)

| Phiên bản | Ngày | Người cập nhật | Nội dung thay đổi / Tinh chỉnh | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| v1.0 | 18/12/2026 | PM | Khởi tạo bản kế hoạch tổng thể, kiến trúc kỹ thuật đề xuất, nhân sự 5 người và quản trị rủi ro. | Bản nháp (Draft) |
| v1.1 | 18/12/2026 | PM | Chuyển Go-live Giai đoạn 1 sang **B2C** (VietQR tự động, Tiled Watermark); đưa **Bib OCR** lên GĐ1 song song **Face Recognition**; chuyển **AI Video** sang GĐ2; tối ưu cho **Solo Founder + AI**. | Đã cập nhật |
| v1.2 | 19/12/2026 | PM | • Bổ sung chi tiết **Kiến trúc Hybrid (Cloud + PC/NAS riêng)**.<br>• Đặc tả chi tiết **Backend (2 mặt phẳng API/Worker)** & **Database Schema (`PostgreSQL + pgvector`)**.<br>• Chia nhỏ 5 giai đoạn theo cấu trúc **X.1 / X.2 / X.3**, ước lượng Manday và **2 mốc Gate (Go/No-Go)**. | Đã thay thế bởi v1.3 |
| **v1.3** | **21/12/2026** | **Founder / PM** | • **Cập nhật WBS 1.1 (`CR-002`):** Bổ sung chế độ triển khai sự kiện (`pricing_mode`) do Admin chọn ngay khi khởi tạo Event:<br>&nbsp;&nbsp;1. **Bán theo định giá nhập vào (`paid`):** Admin tự nhập giá ảnh lẻ & giá Combo theo từng giải, thanh toán qua VietQR.<br>&nbsp;&nbsp;2. **Tặng miễn phí cho VĐV (`free`):** Giá tự động khóa `0đ`, hệ thống tự cấp `entitlements` (`free_gift`) trong 1 transaction bỏ qua VietQR, VĐV tải ảnh gốc không watermark qua Signed URL 15 phút.<br>• Bổ sung màn hình **Admin Khởi tạo & Quản lý Sự kiện (`/admin/events`)** và migration `0003_event_pricing_mode.sql`.<br>• Đồng bộ tổng khối lượng **86 MD** (`75 MD` thuần + `11 MD` buffer; đã dùng `0.5 MD` cho `CR-002`, còn `10.5 MD`). | **Bản hiện tại (v1.3)** |

---

## 1. MÔ TẢ DỰ ÁN, ĐỊNH VỊ & PHẠM VI (SCOPE)

### 1.1. Mục tiêu tổng quát & Định vị chiến lược
Xây dựng nền tảng web thương mại điện tử ảnh/video thể thao tích hợp AI **Media4Sport.com**, phục vụ đa dạng các môn thể thao (Pickleball, Hyrox, Chạy bộ, Trail, Ba môn phối hợp, Đua xe...).

* **Giai đoạn 1 (Release 1 — Ảnh tĩnh đa năng):** Kết hợp đồng thời **Nhận diện khuôn mặt (Face Recognition)** và **Nhận diện số Bib (Bib OCR)** để tìm kiếm chính xác ngay cả khi VĐV bị che mặt (mũ, kính) hoặc thi đấu môn không có số Bib (Pickleball).
* **Giai đoạn 2 (Release 2 — AI Video Highlight):** Tập trung vào **AI Video Indexing & Auto-Highlight Reels** (tự động cắt clip dọc 5–10 giây chuẩn 9:16), tạo khác biệt vượt trội so với các nền tảng truyền thống.

### 1.2. Mô hình kinh doanh & Triển khai Sự kiện ưu tiên (Go-Live Strategy)
* **Giai đoạn 1 (Go-Live — B2C linh hoạt theo từng Sự kiện — `CR-002`):**
  VĐV quét mã QR tại giải → nhập **số Bib** hoặc chụp/tải **ảnh Selfie** → xem trước ảnh phủ **Tiled Watermark**. Tùy chế độ phát hành mà **Admin chọn khi khởi tạo Event**:
  1. **Sự kiện Bán theo định giá nhập vào (`pricing_mode = 'paid'`):** Admin nhập giá ảnh lẻ và giá Combo riêng cho giải → VĐV chọn mua lẻ hoặc **Gói Combo ("Tất cả ảnh của tôi")** → thanh toán tự động qua **VietQR (PayOS / SePay)** → nhận link tải file gốc không watermark (*Signed URL 15 phút*) trong 1–2 chạm.
  2. **Sự kiện Tặng miễn phí cho VĐV (`pricing_mode = 'free'`):** Dành cho giải đấu do BTC / nhà tài trợ chi trả hoặc sự kiện cộng đồng. Giá tự động khóa `0đ` → VĐV chọn ảnh và bấm **"Nhận ảnh gốc miễn phí"** → hệ thống tự mở khóa quyền tải (`entitlements`) ngay lập tức (bỏ qua bước VietQR) → tải file gốc không watermark qua *Signed URL 15 phút*.
* **Giai đoạn 2 (Mở rộng):** Mở bán gói Combo Ảnh + Video, bổ sung chế độ **B2B / White-label** (đóng khung logo nhà tài trợ cho BTC) và cổng Marketplace cho thợ ảnh tự do.

---

## 2. KIẾN TRÚC KỸ THUẬT HYBRID (CLOUD + PC/NAS) & CHI TIẾT BACKEND/DB

### 2.1. Chiến lược tận dụng PC riêng & NAS riêng (Mô hình Hybrid)
Để giảm chi phí cố định (OpEx) nhưng **không tạo điểm lỗi đơn (SPOF)** trong ngày giải:
* **Public Edge & Core (Cloud / Managed — phục vụ trực tiếp người dùng):**
  * Frontend **Next.js (Vercel)** + API + Auth + Webhook VietQR (idempotent).
  * Lưu trữ **Cloudflare R2 + CDN** (tách bucket `Public` chứa ảnh WebP có watermark và `Private` chứa ảnh gốc; **miễn phí 100% egress**).
  * **KHÔNG** host Database chính, API thanh toán hay serve ảnh preview trực tiếp từ mạng gia đình.
* **Private Compute & Archive (On-prem PC & NAS riêng):**
  * **PC riêng (GPU NVIDIA):** Làm **AI Dev & Batch Worker nội bộ** (chạy thử/fine-tune trên 10.000+ ảnh thực tế, xử lý batch ảnh/video qua VPN **Tailscale/WireGuard + worker token** để không đốt tiền GPU thuê theo giờ).
  * **NAS riêng:** Làm **Cold Archive / Backup 3-2-1** cho file gốc JPEG/MP4 sau 30–90 ngày và làm **Staging / Ingestion buffer** cho bộ ảnh thô của thợ ảnh trước khi đồng bộ lên Cloud.

### 2.2. Thiết kế Backend (Modular Monolith + Async Worker)
Tách rõ **2 mặt phẳng (planes)** để dễ bảo trì với 1 người:
1. **Control / API Plane:** Xử lý quản lý sự kiện (`paid` / `free`), album, giỏ hàng, webhook thanh toán VietQR (**bắt buộc Idempotency Key**), luồng tự cấp `entitlements` `0đ` cho sự kiện miễn phí (`free_gift`), rate limiting cho endpoint tìm kiếm selfie, và cấp **Signed URL** ngắn hạn (15 phút) cho file gốc sau khi xác nhận `entitlements`.
2. **Async Job Plane:** Message Queue (Redis / BullMQ hoặc tương đương) điều phối các job: `ingest`, `watermark`, `bib_ocr`, `face_embed`, và (ở GĐ2) `video_probe`, `track`, `highlight_cut`. Có cơ chế retry với backoff và hash chống trùng ảnh.
* **Upload Workflow:** Upload trực tiếp từ trình duyệt/công cụ photographer qua **Presigned URL** lên R2 (hoặc đồng bộ FTP/Rclone vào NAS staging) để không nghẽn server API.

### 2.3. Thiết kế Database (`PostgreSQL + pgvector`)
Sử dụng 1 cụm PostgreSQL duy nhất (khuyến nghị **Supabase**) cho cả dữ liệu nghiệp vụ và vector:
* **Các bảng cốt lõi (Giai đoạn 1):**
  * `events`, `albums`: Quản lý giải đấu, chế độ phát hành (`pricing_mode`: `'paid' | 'free'`), định giá ảnh lẻ/combo (ràng buộc nhất quán: `free` → `0đ`, `paid` → `> 0đ`), trạng thái.
  * `media_assets`: Lưu metadata ảnh/video, kích thước, hash chống trùng, trạng thái xử lý AI.
  * `bib_detections`: `asset_id`, `bib_number`, `bbox`, `confidence`, cờ `needs_review`.
  * `face_embeddings`: `asset_id`, `bbox`, cột `vector` (InsightFace 512-dim), `confidence`.
  * `orders`, `order_items`, `entitlements`: Quản lý đơn hàng có phí (`single_pack`, `combo_all`, thanh toán VietQR) và đơn tặng miễn phí (`free_gift`, `0đ`, mở khóa tức thì), quyền tải file gốc.
  * `takedown_requests`, `biometric_consent_logs`: Quản lý yêu cầu gỡ/làm mờ ảnh và audit log đồng thuận theo Nghị định 13/2023/NĐ-CP.
* **Chỉ mục (Index) tối ưu hiệu năng:**
  * B-tree cho `(event_id, bib_number)` và partial index cho cờ `needs_review`.
  * **HNSW** cho `face_embeddings` kèm bộ lọc theo `event_id` để giữ latency < 1.5 giây.
* **Mở rộng Giai đoạn 2 (Video):** Bổ sung bảng `video_segments` (`asset_id`, `start_ms`, `end_ms`, `track_id`, `bib_number`, `representative_face_id`) để gom các frame liên tiếp thành khoảng thời gian xuất hiện.

---

## 3. CAM KẾT CHẤT LƯỢNG (SLA) & CHÍNH SÁCH DỮ LIỆU

| Hạng mục | Chỉ số mục tiêu (KPI / SLA) | Ghi chú kỹ thuật |
| :--- | :--- | :--- |
| **Độ chính xác AI (Ảnh tĩnh)** | Khuôn mặt ≥ 95%<br>Số Bib ≥ 90% | Đo kiểm trên bộ ảnh thực tế (nắng gắt, ngược sáng, mưa, blur). |
| **Tốc độ xử lý (Throughput)** | ≥ 15.000 - 20.000 ảnh/giờ | Kết hợp PC GPU worker (nội bộ) và auto-scale Cloud GPU (Modal/RunPod) khi cao điểm. |
| **Tốc độ tìm kiếm (Latency)** | < 1.5 giây / lượt tìm kiếm | Truy vấn `pgvector` HNSW lọc theo `event_id`. |
| **Xác nhận mở khóa ảnh gốc** | < 5 giây (VietQR) / Tức thì (Event miễn phí) | Webhook idempotent cho event `paid`; cấp ngay `entitlements` trong 1 transaction cho event `free`. |
| **Vòng đời dữ liệu (Lifecycle)** | Lưu nóng trên R2: 30–90 ngày | Sau thời gian này cron tự chuyển file gốc sang NAS Cold Archive. |

---

## 4. LỘ TRÌNH TRIỂN KHAI CHI TIẾT (WBS X.1 / X.2 / X.3 & 86 MANDAY)

*Nguyên tắc quy đổi:* **1 MD (Manday)** = 1 ngày công hiệu quả (~6–7 giờ thực tế). Ngày bắt đầu kế hoạch: **21/12/2026**.

| Mã WBS | Hạng mục công việc chi tiết | Est. MD | Vai trò / Ghi chú quản trị |
| :--- | :--- | :---: | :--- |
| **GĐ 1** | **Khởi động, Phân tích & Kiến trúc Hybrid** | **11** | *Đã hoàn thành 100%* |
| **1.1** | Phạm vi B2C, **chế độ Event bán theo định giá nhập tay / tặng miễn phí cho VĐV (`CR-002`)**, chính sách hoàn/tải lại, Nghị định 13 (consent, xóa vector tạm sau 24h, takedown) | 3 | PM/PO (đã cập nhật Baseline v2.1) |
| **1.2** | Thiết kế ERD (`events.pricing_mode`, `media_assets`, `bib_detections`, `face_embeddings`, `orders`/`entitlements` hỗ trợ `free_gift`), bucket public/private, presigned URL & idempotency | 4 | Backend/DB (Migration `0001` – `0003`) |
| **1.3** | Kiến trúc Hybrid PC/NAS (Tailscale/VPN + worker token), wireframe mobile-first (tải 1 chạm iOS, tìm Bib + Selfie), chốt ngưỡng `needs_review` | 4 | Architect/UI |
| **GĐ 2** | **Hạ tầng lõi, Web B2C & Thanh toán** | **19** | *Đã hoàn thành 100%* |
| **2.1** | Khởi tạo PostgreSQL + `pgvector`, Cloudflare R2/CDN, CI/CD, monitoring cơ bản | 5 | DevOps/Backend |
| **2.2** | **Admin khởi tạo Event (chọn Paid nhập giá / Free tặng VĐV)**, upload presigned/FTP staging, sinh WebP preview + Tiled Watermark, quản lý album/ảnh | 7 | Full-stack (`/admin/events`) |
| **2.3** | Giỏ hàng, checkout VietQR tự động (webhook idempotent) + **luồng nhận ảnh miễn phí 0đ (`free_gift`)**, cấp Signed URL tải gốc, lịch sử tải | 7 | Full-stack (**Mốc Gate 1: Go/No-Go**) |
| **GĐ 3** | **Engine AI Ảnh tĩnh (Bib OCR + Face) & Kiểm duyệt** | **21** | *Đã hoàn thành 100%* |
| **3.1** | Dựng job queue (Redis/BullMQ), kết nối PC GPU worker (hoặc Cloud GPU) an toàn, xử lý retry & dedup | 6 | Backend/AI |
| **3.2** | Pipeline **YOLOv8 + PaddleOCR** (Bib) và **InsightFace** (Face), lưu confidence & index theo giải | 9 | AI Eng (kèm bộ test thực tế) |
| **3.3** | Search UI kết hợp Bib/Selfie (chụp camera trực tiếp & thư viện) + rate limit, màn hình Admin sửa nhanh các ca `needs_review` | 6 | Full-stack |
| **GĐ 4** | **QA/QC, Load Test & Thử nghiệm thực địa** | **13** | *Đã hoàn thành 100%* |
| **4.1** | Benchmark AI trên ảnh thực tế (ngược sáng, mưa, mờ chuyển động), tinh chỉnh ngưỡng confidence | 5 | AI/QA |
| **4.2** | Load test (1.000+ user), test webhook trùng/lỗi, kiểm tra bảo mật Signed URL & luồng takedown | 4 | QA/Backend |
| **4.3** | Soft-launch 1 giải nhỏ/buổi đấu, đo SLA (tốc độ xử lý, search latency), chốt SOP & backup NAS | 4 | PM/QA (**Mốc Gate 2: Go/No-Go**) |
| **GĐ 5** | **Go-Live B2C, Vận hành & Chuẩn bị Giai đoạn 2 (Video)** | **11** | *Đã xong 5.1 (3/11 MD)* |
| **5.1** | Go-live production, alert queue/disk/webhook, quy trình CSKH & gỡ ảnh | 3 | Ops/PM (Hoàn thành) |
| **5.2** | Cron chuyển file gốc cũ từ R2 sang NAS Cold Archive, tối ưu chi phí & index DB | 3 | Backend/Ops (Chưa bắt đầu) |
| **5.3** | Thiết kế schema `video_segments`, prototype FFmpeg (1–2 frame/giây) + tracking + cắt highlight dọc 9:16 | 5 | AI/Backend (mở đầu GĐ2) |
| **Buffer** | Dự phòng rủi ro tích hợp, đổi scope nhỏ, fix bug production (~15%) | **11** | **Đã dùng `0.5 MD` (`CR-002`), còn lại `10.5 MD`** |
| **TỔNG** | **Tổng khối lượng Baseline v1.3 / v2.0** | **86 MD** | **`75 MD` thuần + `11 MD` buffer (CR-001 & CR-002)** |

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
  * **GPU:** Tận dụng tối đa **PC riêng** cho dev/test và batch nhỏ; chỉ thuê Serverless GPU (**Modal / RunPod**) khi giải lớn cần throughput cao (~$8 – $20 / 10.000 ảnh).
  * **Thanh toán VietQR (PayOS / SePay):** Phí rất thấp hoặc miễn phí tùy gói (áp dụng cho Event `paid`; Event `free` không phát sinh phí cổng thanh toán).

---

## 7. QUẢN TRỊ RỦI RO TRỌNG YẾU (RISK MANAGEMENT)

| Rủi ro | Mức độ | Biện pháp phòng ngừa & Xử lý |
| :--- | :--- | :--- |
| **Mất điện / rớt mạng tại nhà (khi dùng PC/NAS)** | Cao | Tuyệt đối không đặt DB chính, API thanh toán hay serve ảnh preview ở nhà; PC chỉ kéo job qua queue, nếu ngắt kết nối tự fallback sang Cloud GPU. |
| **Thất thoát doanh thu / Crawl ảnh hàng loạt (Paid & Free)** | Cao | Phủ **Tiled Watermark** trên ảnh preview WebP (~150KB); file gốc nằm ở bucket `Private`, chỉ trả qua *Signed URL* (15 phút) sau khi có bản ghi `entitlements` hợp lệ (giới hạn `10 lượt/ảnh/đơn`, kể cả Event miễn phí). |
| **Cấu hình nhầm chế độ Paid/Free khi tạo Event** | Trung bình | Tách rõ 2 thẻ chọn trực quan khi Admin tạo Event trên `/admin/events`, kết hợp ràng buộc CHECK constraint ở tầng DB (`events_pricing_consistency_check`) và API validation. |
| **Đội chi phí GPU khi xử lý Video (GĐ2)** | Rất cao | Trích xuất tối đa 1–2 frame/giây kết hợp Object Tracking; resize 720p khi đưa vào AI, chỉ cắt clip gốc 1080p/4K sau khi VĐV thanh toán. |
| **Sai sót nhận diện Bib / Khuôn mặt** | Trung bình – Cao | Tìm kiếm kết hợp (nhập Bib hoặc chụp/tải Selfie); gắn cờ `needs_review` cho ảnh độ tin cậy thấp để Admin duyệt nhanh. |
| **Pháp lý dữ liệu sinh trắc học (Nghị định 13/2023/NĐ-CP)** | Cao | Checkbox đồng ý trước khi tải selfie; tự xóa vector selfie tạm sau 24 giờ; cổng **Yêu cầu gỡ ảnh (Takedown Request)** không cần đăng nhập; Rate Limiting chống quét danh tính. |
| **Trễ tiến độ (Solo Founder)** | Trung bình – Cao | Tuân thủ kỷ luật **Scope Freeze** và kiểm soát chặt quỹ Buffer (**còn `10.5 / 11.0 MD`**) qua Change Request; tuyệt đối không làm Desktop App hay AI Video trước khi qua Gate 2. |

---

## 8. TRẠNG THÁI HIỆN TẠI & BƯỚC TIẾP THEO (SAU v1.3)
- **Đã hoàn thành (`67.5 / 86 MD`):** Toàn bộ Task `1.1` → `5.1` và thay đổi `CR-002` (Event `paid` nhập giá / Event `free` tặng miễn phí cho VĐV).
- **Bước tiếp theo:**
  1. Triển khai **Task 5.2 (3 MD):** Cron chuyển file gốc cũ từ R2 sang NAS Cold Archive, tối ưu chi phí & index DB.
  2. Triển khai **Task 5.3 (5 MD):** Prototype AI Video (FFmpeg 1–2 fps + tracking + cắt highlight dọc 9:16) mở đầu Giai đoạn 2.
