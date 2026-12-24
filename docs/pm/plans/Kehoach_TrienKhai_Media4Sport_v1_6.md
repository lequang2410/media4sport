# KẾ HOẠCH TRIỂN KHAI DỰ ÁN MEDIA4SPORT.COM
**Nền tảng Web Thể thao Tích hợp AI: Nhận diện Khuôn mặt & Số Bib**  
*Tài liệu Quản trị Dự án Tổng thể & Lộ trình Triển khai (19 Tuần / 106 Manday — Chiến lược B2C Paid/Free Event, Admin Workspace Đa nguồn, Tinh chỉnh UI/UX & Chạy thử Mạng Thực tế Free-Tier, Solo Founder + AI)*

| Thông tin kiểm soát tài liệu | Chi tiết |
| :--- | :--- |
| **Phiên bản hiện tại (Version)** | **v1.6** (Ban hành `CR-005`: Loại bỏ WBS 6 cũ của v1.5; bổ sung **GĐ 6: Tinh chỉnh UI/UX toàn dự án** và **GĐ 7: Triển khai & Chạy thử trên mạng thực tế bằng giải pháp miễn phí**; Baseline **106 MD / 19 Tuần**) |
| **Ngày cập nhật** | 23/12/2026 |
| **Người lập / Vai trò** | Chủ dự án (Founder) & Cố vấn Quản trị Dự án (PM) |
| **Trạng thái** | Active Baseline — Đã hoàn tất **`95.75 / 106.0 MD` (`90.3%`)** (`WBS 1.1 → 7.2` hoàn tất 100%; `WBS 7.3` đạt 50% — đã xong bộ công cụ & runbook, chờ chạy Live Pilot trên tài khoản Cloud thật của Founder; còn `9.5 MD` Buffer tự do) |

---

## NHẬT KÝ THAY ĐỔI PHIÊN BẢN (CHANGE LOG)

| Phiên bản | Ngày | Người cập nhật | Nội dung thay đổi / Tinh chỉnh | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| v1.0 | 18/12/2026 | PM | Khởi tạo bản kế hoạch tổng thể, kiến trúc kỹ thuật đề xuất, nhân sự 5 người và quản trị rủi ro. | Bản nháp (Draft) |
| v1.1 | 18/12/2026 | PM | Chuyển Go-live Giai đoạn 1 sang **B2C** (VietQR tự động, Tiled Watermark); đưa **Bib OCR** lên GĐ1 song song **Face Recognition**; tối ưu cho **Solo Founder + AI**. | Đã cập nhật |
| v1.2 | 19/12/2026 | PM | Bổ sung kiến trúc **Hybrid (Cloud + PC/NAS)**, Backend 2 mặt phẳng, Database `PostgreSQL + pgvector`, cấu trúc WBS `X.1/X.2/X.3` và 2 mốc Gate. | Đã thay thế |
| v1.3 | 21/12/2026 | Founder / PM | Phê duyệt `CR-002` (`0.5 MD` Buffer): Hỗ trợ 2 chế độ sự kiện (`pricing_mode`: `paid` / `free`), màn hình `/admin/events` và migration `0003`. | Đã thay thế |
| v1.4 | 21/12/2026 | Founder / PM | Phê duyệt `CR-003` (`3.5 MD` Buffer): Migration `0004` (`1.0 MD` — đã hoàn thành), Quick-Win Finisher Frame & Finish Clip (`2.5 MD`) và cập nhật quản trị rủi ro Nghị định 13. | Đã thay thế |
| v1.5 | 23/12/2026 | Founder / PM | Hoàn thành `CR-004` (`+18.0 MD` — `WBS 5.2 → 5.9`): Admin Portal 4 tab, Album Workspace 5 sub-tabs (Logo 6 vị trí + căn lề `px`, Tên miền riêng), Tải ảnh 3 nguồn (Máy tính / Google Drive / SFTP) + Live Mode; loại bỏ Release 2.1/2.2. | Đã thay thế bởi v1.6 |
| **v1.6** | **23/12/2026** | **Founder / PM** | • **Phê duyệt `CR-005` (Tái ưu tiên chất lượng trải nghiệm & kiểm chứng thực tế trước khi mở rộng tính năng phụ):**<br>&nbsp;&nbsp;1. **Bỏ toàn bộ WBS 6 cũ của v1.5** (`6.1` Finisher Frame/Clip `CR-003b`, `6.2` Cron NAS Cold Archive, `6.3` Prototype AI Video) — giảm `-8.0 MD` thuần và **giải phóng lại `2.5 MD` Buffer** (nâng quỹ Buffer tự do từ `7.0 MD` → **`9.5 MD`**).<br>&nbsp;&nbsp;2. **Bổ sung GĐ 6 mới (`WBS 6.1 → 6.3`, `5.0 MD`):** **Tinh chỉnh UI/UX toàn dự án** (Cổng VĐV B2C Mobile-First, Admin Portal & Album Workspace, Usability & Responsive Cross-Device).<br>&nbsp;&nbsp;3. **Bổ sung GĐ 7 mới (`WBS 7.1 → 7.3`, `5.0 MD`):** **Triển khai & Chạy thử trên Môi trường Mạng thực tế với Giải pháp Miễn phí (Zero-Cost Stack)** (Vercel Hobby + Supabase Free + Cloudflare R2 Free + Upstash Redis Free + Cloudflare Tunnel/Tailscale nối PC Worker nội bộ → Live Pilot trên Internet thật).<br>• **Baseline v1.6:** **`106.0 MD` / 19 Tuần** (`95.0 MD` thuần + `11.0 MD` Buffer). | **Bản hiện tại (v1.6)** |

---

## 1. MÔ TẢ DỰ ÁN, ĐỊNH VỊ & PHẠM VI (SCOPE)

### 1.1. Mục tiêu tổng quát & Định vị chiến lược
Xây dựng nền tảng web thương mại điện tử ảnh thể thao tích hợp AI **Media4Sport.com**, phục vụ đa dạng các môn thể thao (Pickleball, Hyrox, Chạy bộ, Trail, Ba môn phối hợp, Đua xe...).

* **Lõi Vận hành B2C & Admin Workspace (GĐ 1–5 — Đã hoàn thành 100%):**
  * **Phía Vận động viên (B2C):** Tìm ảnh bằng **Khuôn mặt (InsightFace 512-dim)** và/hoặc **Số Bib (RapidOCR/PaddleOCR + YOLOv8)**; hỗ trợ linh hoạt sự kiện **Thu phí (VietQR)** hoặc **Miễn phí (0đ)**; tải ảnh gốc không watermark qua *Signed URL 15 phút*.
  * **Phía Quản trị (Admin Workspace):** Trung tâm vận hành 4 tab (`Tổng quan`, `Sự kiện & album`, `Đơn hàng`, `Doanh thu`), cấu hình chi tiết từng Album (`Logo BTC/Nhà tài trợ 6 vị trí + căn lề px`, `Tên miền riêng`, `Bán/Miễn phí`, `Bật/tắt tìm Bib/Face`), và chủ động đẩy ảnh qua **Máy tính / Google Drive / SFTP** kèm `Chế độ trực tiếp`.
* **Giai đoạn hoàn thiện Trải nghiệm & Chạy thử Mạng Thực tế (GĐ 6 & GĐ 7 — Ưu tiên hiện tại của v1.6):**
  * **GĐ 6 (Tinh chỉnh UI/UX):** Nâng tầm thẩm mỹ, độ mượt và tỷ lệ chuyển đổi trên cả trang VĐV (Mobile-First) và Admin Portal trước khi đón người dùng thật.
  * **GĐ 7 (Triển khai & Live Pilot Miễn phí):** Đưa toàn bộ hệ thống lên môi trường mạng Internet thực tế với **chi phí hạ tầng = 0đ/tháng** (tận dụng tối đa các gói Free Tier uy tín + kết nối PC Worker tại nhà qua Tunnel bảo mật) để chạy thử thực địa, đo đạc thực tế trước khi quyết định đầu tư nâng cấp gói trả phí.

### 1.2. Mô hình kinh doanh & Vận hành Sự kiện
1. **Sự kiện Thu phí (`pricing_mode = 'paid'`):** Admin nhập giá ảnh lẻ & giá Combo; VĐV mua không cần đăng nhập (Guest Checkout), thanh toán qua **VietQR (PayOS/SePay)** → mở khóa tải ảnh gốc trong `< 5 giây`.
2. **Sự kiện Miễn phí (`pricing_mode = 'free'`):** Dành cho giải do BTC/nhà tài trợ chi trả hoặc sự kiện cộng đồng. Giá khóa `0đ`, tự cấp `entitlements` tức thì. Admin có thể tick **đóng logo nhà tài trợ/BTC (6 vị trí + căn lề px)** ngay trên ảnh tải về để gia tăng giá trị cho nhà tài trợ.

---

## 2. KIẾN TRÚC KỸ THUẬT HYBRID (CLOUD FREE-TIER + PC/NAS) & MULTI-SOURCE INGESTION

### 2.1. Chiến lược Triển khai Mạng Thực tế Miễn phí (Zero-Cost Stack — GĐ 7)
Tuân thủ tuyệt đối **Rule 02** (tách Public Edge trên Cloud khỏi Private Compute tại nhà), toàn bộ hệ thống chạy thử được lắp ghép bằng các dịch vụ **Free Tier chính hãng**:

| Thành phần kiến trúc | Giải pháp Miễn phí (Free Tier) | Hạn mức Free Tier & Đủ dùng cho Live Pilot | Lộ trình nâng cấp khi tăng trưởng |
| :--- | :--- | :--- | :--- |
| **Web B2C, Admin UI & Control API** | **Vercel Hobby (Free)** | 100GB bandwidth/tháng, HTTPS tự động, custom domain, CI/CD từ GitHub | Vercel Pro (\$20/tháng) |
| **Database (`PostgreSQL + pgvector`)** | **Supabase Free Tier** | 500MB database (đủ ~50.000–80.000 face embeddings + metadata), có sẵn `pgvector` HNSW | Supabase Pro (\$25/tháng) |
| **Object Storage & CDN Ảnh** | **Cloudflare R2 Free Tier** | **10GB lưu trữ/tháng, 0đ phí Egress**, 1 triệu Class A / 10 triệu Class B ops; hỗ trợ Public Bucket & Presigned URL Private Bucket | Pay-as-you-go (\$0.015/GB/tháng, vẫn 0đ Egress) |
| **Message Queue & Rate Limit** | **Upstash Redis Free Tier** | 256MB RAM, 10.000–500.000 commands/tháng (TLS Serverless thân thiện với Vercel) | Upstash Pay-as-you-go |
| **AI Worker & Selfie AI Service** | **PC/Mac cá nhân** nối qua **Cloudflare Tunnel (Free)** hoặc **Tailscale (Free)** | **0đ GPU Cloud**: `ai-worker` kéo job outbound từ Upstash Redis; `selfie_service.py` nhận request HTTPS bảo mật bằng `WORKER_AUTH_TOKEN` qua Cloudflare Tunnel | Modal / RunPod Serverless GPU khi cao điểm |
| **Monitoring & Cảnh báo** | **UptimeRobot Free** + **Telegram Bot (Free)** | Ping `/api/health` & `/api/internal/monitor` mỗi 5 phút, bắn cảnh báo qua Telegram | Giữ nguyên hoặc thêm Sentry Free |

### 2.2. Thiết kế Database (`PostgreSQL + pgvector` — Migration `0001` → `0005` Đã hoàn thành)
* **GĐ 1–4 (`0001` → `0004`):** `events` (`pricing_mode`, `organizer`, `categories`), `albums`, `media_assets` (`photographer_id`, `checkpoint`, `r2_thumb_key`), `bib_detections`, `face_embeddings` (HNSW 512-dim), `orders`, `order_items`, `payment_webhook_events`, `entitlements`, `takedown_requests`, `biometric_consent_logs`, `video_segments`.
* **Mở rộng v1.5 (`0005_v1_5_admin_workspace_and_ingest.sql` — Đã triển khai):**
  * `events`: `cover_r2_key`, `province`, `visibility`, `enable_bib_search`, `enable_face_search`, `custom_domain`, `logo_config` (JSONB 6 vị trí + căn lề `px`), `live_ingest_enabled`.
  * `albums`: `logo_config` (JSONB override riêng cho từng album con).
  * `media_assets`: `original_filename`, `is_featured`, `ingest_source` (`'web' | 'gdrive' | 'sftp' | 'cli'`).
  * Bảng mới `ingest_jobs` & `event_sftp_credentials`.

---

## 3. CAM KẾT CHẤT LƯỢNG (SLA) & TIÊU CHÍ NGHIỆM THU LIVE PILOT

| Hạng mục | Chỉ số mục tiêu (KPI / SLA) | Kết quả đo thực tế gần nhất (8.533 ảnh) |
| :--- | :--- | :--- |
| **Độ chính xác AI (Ảnh tĩnh)** | Khuôn mặt ≥ 95% \| Số Bib ≥ 90% | 100% ảnh mẫu có mặt; 93.3% ảnh chạy đọc được Bib; `needs_review` 4.2% |
| **Tốc độ xử lý AI (Throughput)** | ≥ 15.000 – 20.000 ảnh/giờ | Face only: `~29.600/h` (1 worker) \| Face + Bib: `~23.000/h` (2 workers) |
| **Tốc độ tìm kiếm (Latency)** | < 1.5 giây / lượt | Local: Bib `1–28 ms` \| Selfie AI `358–527 ms` *(sẽ đo lại trên mạng 4G/Internet ở WBS 7.3)* |
| **Mở khóa ảnh gốc** | < 5 giây (VietQR) / Tức thì (Miễn phí) | Đã đạt ở E2E local; nghiệm thu trên mạng thực tế ở WBS `7.3` |
| **Trải nghiệm UI/UX (WBS 6)** | Mobile Lighthouse Performance ≥ 85, 0 lỗi vỡ layout iOS/Android | Nghiệm thu ở WBS `6.3` |

---

## 4. LỘ TRÌNH TRIỂN KHAI CHI TIẾT — BASELINE v1.6 (`106 MANDAY / 19 TUẦN`)

*Nguyên tắc quy đổi:* **1 MD (Manday)** = 1 ngày công hiệu quả (~6–7 giờ thực tế). Ngày bắt đầu kế hoạch: **21/12/2026**.

| Mã WBS | Hạng mục công việc chi tiết | Est. MD | Tuần | Trạng thái | Ghi chú quản trị |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **GĐ 1** | **Khởi động, Phân tích & Kiến trúc Hybrid (`1.1 → 1.3`)** | **11.0** | T1–T2 | ✅ 100% | Đã nghiệm thu |
| **GĐ 2** | **Hạ tầng lõi, Web B2C & Thanh toán (`2.1 → 2.3`) [GATE 1]** | **19.0** | T3–T6 | ✅ 100% | Đã xong code + `CR-002` Paid/Free |
| **GĐ 3** | **Engine AI Ảnh tĩnh & Kiểm duyệt (`3.1 → 3.3`)** | **21.0** | T7–T10 | ✅ 100% | InsightFace CoreML + RapidOCR/PaddleOCR + Selfie Service |
| **GĐ 4** | **QA/QC, Load Test & Thử nghiệm thực địa (`4.1 → 4.3`) [GATE 2]** | **13.0** | T11–T13 | ✅ 100% | Đã benchmark thực tế 3 dataset (`8.533` ảnh) |
| **GĐ 5** | **Go-Live B2C, Admin Workspace & Tải ảnh Đa nguồn (`5.1 → 5.9`)** | **21.0** | **T14–T17** | ✅ **100%** | Hoàn thành toàn bộ `5.1 → 5.9` (`CR-004`) |
| **5.1** | Go-live production monitoring (`/api/health`, `/api/internal/monitor`), SOP CSKH | 3.0 | T14 | ✅ 100% | Hoàn thành |
| **5.2** | Migration `0005` + Khung giao diện Admin Dark Sidebar & Xác thực Admin (`middleware.ts`) | 2.0 | T15 | ✅ 100% | Hoàn thành |
| **5.3** | **[1a, 1b]** Tab **Tổng quan** (KPI + ≤30 sự kiện gần đây + Việc cần làm) & Tab **Sự kiện & Album** | 2.0 | T15 | ✅ 100% | Hoàn thành |
| **5.4** | **[1c, 1d]** Tab **Đơn hàng** (lọc, tra cứu, CSKH) & Tab **Doanh thu** (tháng/sự kiện, CSV) | 2.5 | T15 | ✅ 100% | Hoàn thành |
| **5.5** | **[2a, 2b, 2e]** Chi tiết Album: **Tổng quan album**, **Chỉnh sửa** & **Kinh doanh** | 2.5 | T16 | ✅ 100% | Hoàn thành |
| **5.6** | **[2c, 2d]** Chi tiết Album: **Cấu hình Logo riêng** (6 vị trí + căn lề `px`) & **Tên miền** | 2.0 | T16 | ✅ 100% | Hoàn thành |
| **5.7** | **[3a]** Admin Tải ảnh từ **Máy tính** (kéo-thả thư mục, dedup SHA-256, Presigned R2, Live Mode) | 2.0 | T16 | ✅ 100% | Hoàn thành |
| **5.8** | **[3b]** Đồng bộ ảnh từ **Google Drive** (link công khai / Service Account → `gdrive_sync.py`) | 2.5 | T17 | ✅ 100% | Hoàn thành |
| **5.9** | **[3c]** Tải ảnh qua **SFTP** (`FileZilla`/`Cyberduck`/`WinSCP`) + SFTP Watcher | 2.5 | T17 | ✅ 100% | Hoàn thành |
| **GĐ 6** | **Tinh chỉnh UI/UX Toàn Dự Án (`6.1 → 6.3` — Mới theo `CR-005`)** | **5.0** | **T18** | ✅ **100%** | **Hoàn thành toàn bộ `6.1 → 6.3` (Build & Typecheck pass)** |
| **6.1** | **Tinh chỉnh UI/UX Cổng VĐV (B2C Mobile-First):** Nâng cấp Hero/Event Picker, nén Selfie client-side, Lightbox vuốt chạm & phím tắt, giỏ hàng & Checkout VietQR / Free, skeleton loading, Toast | 2.0 | T18 | ✅ 100% | Hoàn thành (`page.tsx`, `ToastProvider.tsx`) |
| **6.2** | **Tinh chỉnh UI/UX Admin Portal & Event Workspace:** Chuẩn hóa Design System (`Be Vietnam Pro`), responsive sidebar/drawer (`Esc`), skeleton loading & sub-tab Workspace, ẩn/hiện mật khẩu | 1.5 | T18 | ✅ 100% | Hoàn thành (`AdminShell.tsx`, `admin/events/[slug]`, `admin/login`) |
| **6.3** | **Tối ưu Hiển thị, Accessibility & Cross-Device QA:** Lazy-load `r2_thumb_key`, safe-area iOS (`pb-safe`), tương phản/focus-visible, trang 404 & Cổng Takedown tự điền `asset_id` | 1.5 | T18 | ✅ 100% | Hoàn thành (`takedown/page.tsx`, `not-found.tsx`, `globals.css`) |
| **GĐ 7** | **Triển khai & Chạy thử Mạng Thực tế bằng Giải pháp Miễn phí (`7.1 → 7.3` — Mới theo `CR-005`)** | **5.0** | **T19** | 🟨 **85%** | **Xong 100% code/config/script (`7.1 → 7.2`); chờ chạy Live Pilot thật (`7.3`)** |
| **7.1** | **Thiết lập Hạ tầng Cloud Free Tier:** Auto-SSL Pooler **Supabase Free** (`db.ts`), TLS **Upstash Redis** (`queue.ts`, giảm `<5k` cmds/ngày trên `worker.py`), CORS **Cloudflare R2** (`r2_cors_policy.json`), **Vercel Hobby** (`vercel.json` `sin1`) & script migration | 2.0 | T19 | ✅ 100% | Hoàn thành (`db.ts`, `queue.ts`, `worker.py`, `vercel.json`) |
| **7.2** | **Cấu hình Production, Bảo mật & Monitoring Miễn phí:** Template `.env.production.example` & `.env.free-tier.example`, chuẩn hóa `SELFIE_SERVICE_URL` qua **Cloudflare Tunnel** (`start_home_worker_tunnel.sh`), `/api/health?deep=1` cho UptimeRobot | 1.5 | T19 | ✅ 100% | Hoàn thành (`selfie-upload`, `health`, `start_home_worker_tunnel.sh`) |
| **7.3** | **Chạy thử Thực tế (Live Pilot) trên Internet & Báo cáo Nghiệm thu:** Script kiểm chứng tự động (`verify_live_pilot.mjs`) + hướng dẫn triển khai chi tiết (`FREE_TIER_DEPLOY_GUIDE.md`); chờ Founder gắn tài khoản Cloud thật để chạy test 4G/Wi-Fi | 1.5 | T19 | 🟨 50% | Sẵn sàng chạy Live Pilot (`verify_live_pilot.mjs`) |
| **BUF** | Quỹ Buffer dự phòng rủi ro tích hợp, fix bug phát sinh khi chạy thử (~10.4%) | **11.0** | T1–T19 | 🟦 13.6% | Đã dùng `1.5 MD` (`CR-002`, `CR-003a`), giải phóng `2.5 MD` (`CR-003b`), còn **`9.5 MD` tự do** |
| **TỔNG** | **Tổng khối lượng Baseline v1.6 (`CR-001` → `CR-005`)** | **106.0** | **19 Tuần** | **90.3%** | **`95.0 MD` thuần + `11.0 MD` Buffer (`95.75 MD` đã hoàn thành)** |

---

## 5. QUẢN TRỊ RỦI RO BỔ SUNG CHO v1.6 (UI/UX & FREE-TIER LIVE PILOT)

| Rủi ro mới (v1.6) | Mức độ | Biện pháp phòng ngừa & Xử lý |
| :--- | :---: | :--- |
| **Supabase Free Tier tự tạm ngủ (Pause) sau 7 ngày không có traffic hoặc chạm trần 500MB DB** | Trung bình | UptimeRobot ping `/api/health` mỗi 5–10 phút giữ DB luôn thức; giới hạn tập ảnh Pilot ở mức 3.000–10.000 ảnh (chỉ tốn ~80–150MB DB kể cả index HNSW). |
| **Vercel Hobby giới hạn Timeout Serverless (10s) & kích thước Request Body (4.5MB)** | Cao | Ảnh upload luôn dùng **Presigned PUT trực tiếp lên R2** (không qua Vercel API); ảnh Selfie được nén client-side về `< 800KB` (Canvas resize max 1024px) trước khi gửi lên `/api/search/face`. |
| **Cloudflare Tunnel tới PC chạy Selfie Service bị đứt khi máy tính nhà ngủ/tắt** | Cao | Cấu hình `caffeinate`/Prevent Sleep trong khung giờ chạy thử Pilot; hiển thị thông báo thân thiện trên UI (tự động giữ nguyên tìm kiếm theo số Bib nếu Selfie AI tạm nghỉ) và bắn cảnh báo Telegram qua `/api/internal/monitor`. |
| **Upstash Redis Free Tier giới hạn số lệnh/ngày nếu Worker poll quá dày** | Trung bình | Tăng `brpop` timeout lên `20–30s` và chu kỳ heartbeat lên `60s` trong chế độ Free Tier để tiêu thụ `< 3.000` commands/ngày. |
| **Rủi ro nền tảng (Bảo mật Admin/SFTP, VietQR, Nghị định 13)** | Cao | Giữ nguyên toàn bộ biện pháp phòng ngừa cốt lõi: Admin `HttpOnly` Secure cookie, không lưu ảnh/vector selfie khách (RAM-only), cổng Takedown công khai, Rate Limiting (xem `docs/pm/governance/risk_register.md`). |
