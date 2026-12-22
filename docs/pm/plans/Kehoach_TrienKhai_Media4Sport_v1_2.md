# KẾ HOẠCH TRIỂN KHAI DỰ ÁN MEDIA4SPORT.COM
**Nền tảng Web Thể thao Tích hợp AI: Nhận diện Khuôn mặt, Số Bib & Video**  
*Tài liệu Quản trị Dự án Tổng thể & Lộ trình Triển khai (16 Tuần / 84 Manday — Chiến lược B2C, Hybrid PC/NAS, Solo Founder + AI)*

| Thông tin kiểm soát tài liệu | Chi tiết |
| :--- | :--- |
| **Phiên bản hiện tại (Version)** | **v1.2** (Cập nhật kiến trúc **Hybrid PC/NAS**, chi tiết **Backend/DB**, WBS **X.1/X.2/X.3** & **84 Manday**) |
| **Ngày cập nhật** | 19/12/2026 |
| **Người lập / Vai trò** | Chủ dự án (Founder) & Cố vấn Quản trị Dự án (PM) |
| **Trạng thái** | Ready for Approval — Sẵn sàng chốt v2.0 và bắt đầu Sprint 1 |

---

## NHẬT KÝ THAY ĐỔI PHIÊN BẢN (CHANGE LOG)

| Phiên bản | Ngày | Người cập nhật | Nội dung thay đổi / Tinh chỉnh | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| v1.0 | 18/12/2026 | PM | Khởi tạo bản kế hoạch tổng thể, kiến trúc kỹ thuật đề xuất, nhân sự 5 người và quản trị rủi ro. | Bản nháp (Draft) |
| v1.1 | 18/12/2026 | PM | Chuyển Go-live Giai đoạn 1 sang **B2C** (VietQR tự động, Tiled Watermark); đưa **Bib OCR** lên GĐ1 song song **Face Recognition**; chuyển **AI Video** sang GĐ2; tối ưu cho **Solo Founder + AI**. | Đã cập nhật |
| **v1.2** | **19/12/2026** | **PM** | • Bổ sung chi tiết **Kiến trúc Hybrid (Cloud + PC/NAS riêng)** giúp giảm chi phí cố định mà vẫn đảm bảo an toàn traffic public.<br>• Đặc tả chi tiết **Backend (2 mặt phẳng API/Worker)** & **Database Schema (`PostgreSQL + pgvector`)**.<br>• Chia nhỏ 5 giai đoạn theo cấu trúc **X.1 / X.2 / X.3** để quản trị task chi tiết.<br>• Bổ sung bảng ước lượng **Manday (84 MD = 73 MD thuần + 11 MD buffer)** và **2 mốc Gate (Go/No-Go)**. | **Bản hiện tại (v1.2)** |
| v2.0 | — | — | (Phiên bản chốt chính thức kèm ngày bắt đầu để theo dõi burn-down) | — |

---

## 1. MÔ TẢ DỰ ÁN, ĐỊNH VỊ & PHẠM VI (SCOPE)

### 1.1. Mục tiêu tổng quát & Định vị chiến lược
Xây dựng nền tảng web thương mại điện tử ảnh/video thể thao tích hợp AI **Media4Sport.com**, phục vụ đa dạng các môn thể thao (Pickleball, Hyrox, Chạy bộ, Trail, Ba môn phối hợp, Đua xe...).

* **Giai đoạn 1 (Release 1 — Ảnh tĩnh đa năng):** Kết hợp đồng thời **Nhận diện khuôn mặt (Face Recognition)** và **Nhận diện số Bib (Bib OCR)** để tìm kiếm chính xác ngay cả khi VĐV bị che mặt (mũ, kính) hoặc thi đấu môn không có số Bib (Pickleball).
* **Giai đoạn 2 (Release 2 — AI Video Highlight):** Tập trung vào **AI Video Indexing & Auto-Highlight Reels** (tự động cắt clip dọc 5–10 giây chuẩn 9:16), tạo khác biệt vượt trội so với các nền tảng truyền thống.

### 1.2. Mô hình kinh doanh ưu tiên (Go-Live Strategy)
* **Giai đoạn 1 (Go-Live — B2C):** VĐV quét mã QR tại giải → nhập **số Bib** hoặc tải **ảnh Selfie** → xem trước ảnh phủ **Tiled Watermark** → chọn mua lẻ hoặc **Gói Combo ("Tất cả ảnh của tôi")** → thanh toán tự động qua **VietQR (PayOS / SePay)** → nhận link tải file gốc không watermark (*Signed URL*) trong 1–2 chạm.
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
1. **Control / API Plane:** Xử lý auth, album, giỏ hàng, webhook thanh toán (**bắt buộc Idempotency Key**), rate limiting cho endpoint tìm kiếm selfie, và cấp **Signed URL** ngắn hạn cho file gốc sau khi xác nhận thanh toán.
2. **Async Job Plane:** Message Queue (Redis / BullMQ hoặc tương đương) điều phối các job: `ingest`, `watermark`, `bib_ocr`, `face_embed`, và (ở GĐ2) `video_probe`, `track`, `highlight_cut`. Có cơ chế retry với backoff và hash chống trùng ảnh.
* **Upload Workflow:** Upload trực tiếp từ trình duyệt/công cụ photographer qua **Presigned URL** lên R2 (hoặc đồng bộ FTP/Rclone vào NAS staging) để không nghẽn server API.

### 2.3. Thiết kế Database (`PostgreSQL + pgvector`)
Sử dụng 1 cụm PostgreSQL duy nhất (khuyến nghị **Supabase**) cho cả dữ liệu nghiệp vụ và vector:
* **Các bảng cốt lõi (Giai đoạn 1):**
  * `events`, `albums`: Quản lý giải đấu, cấu hình giá lẻ/combo, trạng thái.
  * `media_assets`: Lưu metadata ảnh/video, kích thước, hash chống trùng, trạng thái xử lý AI.
  * `bib_detections`: `asset_id`, `bib_number`, `bbox`, `confidence`, cờ `needs_review`.
  * `face_embeddings`: `asset_id`, `bbox`, cột `vector` (InsightFace), `confidence`.
  * `orders`, `order_items`, `entitlements`: Quản lý đơn hàng, thanh toán VietQR, quyền tải file gốc.
  * `takedown_requests`: Quản lý yêu cầu gỡ/làm mờ ảnh theo Nghị định 13/2023/NĐ-CP.
* **Chỉ mục (Index) tối ưu hiệu năng:**
  * B-tree/GIN cho `(event_id, bib_number)` và cờ `needs_review`.
  * **HNSW / IVFFlat** cho `face_embeddings` kèm bộ lọc theo `event_id` để giữ latency < 1.5 giây.
* **Mở rộng Giai đoạn 2 (Video):** Bổ sung bảng `video_segments` (`asset_id`, `start_ms`, `end_ms`, `track_id`, `bib_number`, `representative_face_id`) để gom các frame liên tiếp thành khoảng thời gian xuất hiện.

---

## 3. CAM KẾT CHẤT LƯỢNG (SLA) & CHÍNH SÁCH DỮ LIỆU

| Hạng mục | Chỉ số mục tiêu (KPI / SLA) | Ghi chú kỹ thuật |
| :--- | :--- | :--- |
| **Độ chính xác AI (Ảnh tĩnh)** | Khuôn mặt ≥ 95%<br>Số Bib ≥ 90% | Đo kiểm trên bộ ảnh thực tế (nắng gắt, ngược sáng, mưa, blur). |
| **Tốc độ xử lý (Throughput)** | ≥ 15.000 - 20.000 ảnh/giờ | Kết hợp PC GPU worker (nội bộ) và auto-scale Cloud GPU (Modal/RunPod) khi cao điểm. |
| **Tốc độ tìm kiếm (Latency)** | < 1.5 giây / lượt tìm kiếm | Truy vấn `pgvector` HNSW lọc theo `event_id`. |
| **Xác nhận thanh toán VietQR** | < 5 giây sau chuyển khoản | Webhook idempotent, tự động tạo `entitlements` và mở khóa Signed URL. |
| **Vòng đời dữ liệu (Lifecycle)** | Lưu nóng trên R2: 30–90 ngày | Sau thời gian này cron tự chuyển file gốc sang NAS Cold Archive. |

---

## 4. LỘ TRÌNH TRIỂN KHAI CHI TIẾT (WBS X.1 / X.2 / X.3 & 84 MANDAY)

*Nguyên tắc quy đổi:* **1 MD (Manday)** = 1 ngày công hiệu quả (~6–7 giờ thực tế). Toàn bộ 5 giai đoạn được chia nhỏ thành các nhánh **X.1 / X.2 / X.3** để đưa thẳng vào công cụ quản lý task (Linear/Notion/Jira).

| Mã WBS | Hạng mục công việc chi tiết | Est. MD | Vai trò / Ghi chú quản trị |
| :--- | :--- | :---: | :--- |
| **GĐ 1** | **Khởi động, Phân tích & Kiến trúc Hybrid** | **11** | |
| **1.1** | Phạm vi B2C, giá lẻ/combo, chính sách hoàn/tải lại, Nghị định 13 (consent, xóa vector tạm sau 24h, takedown) | 3 | PM/PO (rà soát kỹ điều khoản dữ liệu khuôn mặt) |
| **1.2** | Thiết kế ERD (`media_assets`, `bib_detections`, `face_embeddings`, `entitlements`), bucket public/private, presigned URL & idempotency | 4 | Backend/DB |
| **1.3** | Kiến trúc Hybrid PC/NAS (Tailscale/VPN + worker token), wireframe mobile-first (tải 1 chạm iOS, tìm Bib + Selfie), chốt ngưỡng `needs_review` | 4 | Architect/UI |
| **GĐ 2** | **Hạ tầng lõi, Web B2C & Thanh toán** | **19** | |
| **2.1** | Khởi tạo PostgreSQL + `pgvector`, Cloudflare R2/CDN, CI/CD, monitoring cơ bản | 5 | DevOps/Backend |
| **2.2** | Upload presigned/FTP staging, sinh WebP preview + Tiled Watermark, quản lý album/ảnh | 7 | Full-stack |
| **2.3** | Giỏ hàng, checkout VietQR tự động (webhook idempotent), cấp Signed URL tải gốc, lịch sử tải | 7 | Full-stack (**Mốc Gate 1: Go/No-Go**) |
| **GĐ 3** | **Engine AI Ảnh tĩnh (Bib OCR + Face) & Kiểm duyệt** | **21** | |
| **3.1** | Dựng job queue (Redis/BullMQ), kết nối PC GPU worker (hoặc Cloud GPU) an toàn, xử lý retry & dedup | 6 | Backend/AI |
| **3.2** | Pipeline **YOLOv8 + PaddleOCR** (Bib) và **InsightFace** (Face), lưu confidence & index theo giải | 9 | AI Eng (DoD: kèm bộ test Pickleball/Hyrox) |
| **3.3** | Search UI kết hợp Bib/Selfie + rate limit, màn hình Admin sửa nhanh các ca `needs_review` | 6 | Full-stack |
| **GĐ 4** | **QA/QC, Load Test & Thử nghiệm thực địa** | **13** | |
| **4.1** | Benchmark AI trên ảnh thực tế (ngược sáng, mưa, mờ chuyển động), tinh chỉnh ngưỡng confidence | 5 | AI/QA |
| **4.2** | Load test (1.000+ user), test webhook trùng/lỗi, kiểm tra bảo mật Signed URL & luồng takedown | 4 | QA/Backend |
| **4.3** | Soft-launch 1 giải nhỏ/buổi đấu, đo SLA (tốc độ xử lý, search latency), chốt SOP & backup NAS | 4 | PM/QA (**Mốc Gate 2: Go/No-Go**) |
| **GĐ 5** | **Go-Live B2C, Vận hành & Chuẩn bị Giai đoạn 2 (Video)** | **11** | |
| **5.1** | Go-live production, alert queue/disk/webhook, quy trình CSKH & gỡ ảnh | 3 | Ops/PM |
| **5.2** | Cron chuyển file gốc cũ từ R2 sang NAS Cold Archive, tối ưu chi phí & index DB | 3 | Backend/Ops |
| **5.3** | Thiết kế schema `video_segments`, prototype FFmpeg (1–2 frame/giây) + tracking + cắt highlight dọc 9:16 | 5 | AI/Backend (mở đầu GĐ2) |
| **Buffer** | Dự phòng rủi ro tích hợp, đổi scope nhỏ, fix bug production (~15%) | **11** | PM kiểm soát qua Change Request |
| **TỔNG** | **Tổng khối lượng ước lượng toàn bộ kế hoạch v1.2** | **84 MD** | **~73 MD thuần + 11 MD buffer (Lưu ý: tổng cột trong Excel là 86 MD = 75 thuần + 11 buffer)** |

### Hai mốc kiểm soát chất lượng (Gate Go/No-Go)
* **Gate 1 (Sau 2.3):** Luồng B2C + VietQR + tải gốc không watermark phải hoạt động trơn tru mới dồn lực sang làm AI.
* **Gate 2 (Sau 4.3):** Đạt ngưỡng độ chính xác (Bib ≥ 90%, Face ≥ 95%) và SLA tốc độ trên giải thử nghiệm mới mở bán rộng rãi.

---

## 5. CƠ CẤU NGUỒN LỰC & BỘ CÔNG CỤ AI (SOLO FOUNDER + AI)

| Vai trò | Cách thực hiện | Công cụ đề xuất |
| :--- | :--- | :--- |
| **PM / Product Owner** | Chủ dự án trực tiếp quản trị MD, 2 mốc Gate, định giá B2C và làm việc với BTC/thợ ảnh. | Notion / Linear + Gemini / ChatGPT |
| **UI/UX Designer** | Dùng AI tạo giao diện chuẩn Mobile-first từ mô tả, xuất thẳng code Tailwind CSS. | v0.dev / Lovable / Figma AI |
| **Full-stack & AI Dev** | Chủ dự án lập trình với sự hỗ trợ viết code, debug và tối ưu thuật toán từ AI. | Cursor IDE / Claude Code / GitHub Copilot |
| **QA / Tester** | Tự động hóa test bằng AI và kiểm thử thực địa. | Playwright + K6 (Load test) |

---

## 6. DỰ TOÁN NGÂN SÁCH SƠ BỘ (LEAN BUDGET BASELINE)

* **Công cụ AI hỗ trợ dev:** ~$60 – $100 / tháng (Cursor Pro, Claude/ChatGPT Plus, v0).
* **Hạ tầng Cloud cố định (OpEx nền):** ~$30 – $50 / tháng (Vercel + Supabase + Cloudflare R2 cơ bản — giảm mạnh nhờ đẩy lưu trữ lạnh về NAS).
* **Chi phí Biến đổi (theo giải đấu):**
  * **GPU:** Tận dụng tối đa **PC riêng** cho dev/test và batch nhỏ; chỉ thuê Serverless GPU (**Modal / RunPod**) khi giải lớn cần throughput cao (~$8 – $20 / 10.000 ảnh).
  * **Thanh toán VietQR (PayOS / SePay):** Phí rất thấp hoặc miễn phí tùy gói.

---

## 7. QUẢN TRỊ RỦI RO TRỌNG YẾU (RISK MANAGEMENT)

| Rủi ro | Mức độ | Biện pháp phòng ngừa & Xử lý |
| :--- | :--- | :--- |
| **Mất điện / rớt mạng tại nhà (khi dùng PC/NAS)** | Cao | Tuyệt đối không đặt DB chính, API thanh toán hay serve ảnh preview ở nhà; PC chỉ kéo job qua queue, nếu ngắt kết nối tự fallback sang Cloud GPU. |
| **Thất thoát doanh thu (tải lậu / xóa watermark bằng AI)** | Cao | Phủ **Tiled Watermark** đều khắp ảnh preview WebP (~150KB); file gốc nằm ở bucket `Private`, chỉ trả qua *Signed URL* sau khi Webhook báo thanh toán thành công. |
| **Đội chi phí GPU khi xử lý Video (GĐ2)** | Rất cao | Trích xuất tối đa 1–2 frame/giây kết hợp Object Tracking; resize 720p khi đưa vào AI, chỉ cắt clip gốc 1080p/4K sau khi VĐV thanh toán. |
| **Sai sót nhận diện Bib / Khuôn mặt** | Trung bình – Cao | Tìm kiếm kết hợp (nhập Bib hoặc tải Selfie); gắn cờ `needs_review` cho ảnh độ tin cậy thấp để Admin duyệt nhanh. |
| **Pháp lý dữ liệu sinh trắc học (Nghị định 13/2023/NĐ-CP)** | Cao | Checkbox đồng ý trước khi tải selfie; tự xóa vector selfie tạm sau 24 giờ; cổng **Yêu cầu gỡ ảnh (Takedown Request)** không cần đăng nhập; Rate Limiting chống quét danh tính. |
| **Trễ tiến độ (Solo Founder)** | Trung bình – Cao | Tuân thủ kỷ luật **Scope Freeze** và kiểm soát chặt **11 MD Buffer** qua Change Request; tuyệt đối không làm Desktop App hay AI Video trước khi qua Gate 2. |

---

## 8. GHI CHÚ & BƯỚC TIẾP THEO (CHỐT v2.0)
Bản kế hoạch **v1.2** đã đồng bộ hoàn chỉnh. Để chốt **v2.0** và bắt đầu chạy **Sprint 1 (1.1)**, cần xác nhận:
1. Thông số **PC & NAS** (VRAM GPU, dung lượng ổ cứng NAS, tốc độ upload mạng nhà).
2. Ngày bắt đầu thực tế để quy đổi **84–86 MD** ra lịch tuần cụ thể (Calendar Date).
