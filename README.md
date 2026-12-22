# Media4Sport.com

**Nền tảng Web Thể thao Tích hợp AI: Nhận diện Khuôn mặt, Số Bib & Video**  
*Mô hình vận hành: Solo Founder + AI | Chiến lược GĐ1: B2C (Pickleball, Hyrox, Chạy bộ...) | Kiến trúc: Hybrid (Cloud + PC/NAS)*

## Sơ đồ kiến trúc tổng quan

```text
                       Dịch vụ bên thứ ba (Thanh toán VietQR · AI API · Email/Alerts)
                                                   │
Người dùng ──► [ Frontend ] ◄── API ──► [ Backend & AI Worker ] ──► [ Database (PostgreSQL + pgvector) ]
             (web · Next.js)            (xử lý logic · AI · quyền) ──► [ File Storage (R2 / MinIO / NAS) ]
```

## Cấu trúc thư mục dự án

```text
Media4sport/
├── frontend/                   # Giao diện người dùng (Next.js App Router) + API Layer
│   ├── src/
│   │   ├── app/                # Giao diện Web B2C, Admin, Takedown
│   │   ├── app/api/            # API Gateway & Route Handlers (kết nối Frontend ↔ Backend/DB/R2)
│   │   └── lib/                # Kết nối DB, R2 Storage, VietQR, Redis Queue, Watermark, Alerts
│   ├── public/                 # Tài nguyên tĩnh
│   └── package.json
│
├── backend/                    # Xử lý logic nền & AI Worker
│   └── ai-worker/              # Python AI Pipeline (YOLOv8 + PaddleOCR + InsightFace + Selfie Service)
│
├── database/                   # Database (PostgreSQL + pgvector)
│   └── migrations/             # SQL Schema, HNSW Vector Indexes & Seed data
│
├── storage/                    # File storage (ảnh, video — Cloudflare R2 / MinIO / NAS)
│   ├── r2-cors-policy.json     # Chính sách CORS cho R2 private bucket
│   └── nas-rclone-ingest.sh    # Script đồng bộ ảnh gốc từ PC/NAS lên Cloud R2
│
├── ops/                        # Hạ tầng, kiểm thử & vận hành
│   ├── infra/                  # Docker Compose (Postgres, Redis, MinIO) & hướng dẫn setup
│   ├── qa-benchmark/           # AI Benchmark, E2E test, Security test, k6 load test
│   └── sop/                    # Quy trình vận hành (Event Day, Backup 3-2-1, CSKH, Go-Live)
│
├── docs/                       # Tài liệu quản trị & đặc tả dự án
│   ├── pm/                     # Kế hoạch, tiến độ, rủi ro, change request, gates
│   └── specs/                  # Đặc tả nghiệp vụ, pháp lý (NĐ13), ERD, kiến trúc Hybrid & UI
│
├── .agent/                     # Quy tắc tự động (Rules) cho AI Agent
└── .github/                    # GitHub Actions CI/CD
```

## Chạy nhanh môi trường Local

```bash
# 1. Khởi chạy Database (PostgreSQL+pgvector), Redis và File Storage giả lập (MinIO)
docker compose -f ops/infra/docker-compose.yml up -d

# 2. Chạy Frontend & API (Next.js)
cd frontend && npm install && npm run dev

# 3. Chạy Backend AI Worker (Python)
cd backend/ai-worker && python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt && python worker.py
```

## Mốc kiểm soát chính (Gates)
- **Gate 1 (Sau Task 2.3 — Tuần 6):** Luồng B2C + VietQR (idempotent) + tải gốc không watermark (Signed URL) vận hành ổn định.
- **Gate 2 (Sau Task 4.3 — Tuần 13):** Đạt SLA độ chính xác (Face ≥ 95%, Bib ≥ 90%), search latency < 1.5s trên giải thử nghiệm thực tế.
