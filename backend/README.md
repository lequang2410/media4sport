# Backend & AI Processing

Thư mục này chứa tầng xử lý nền và AI của Media4Sport:

- **`ai-worker/`**: Python AI Worker chạy trên PC/GPU cục bộ hoặc Cloud GPU:
  - `worker.py`: Consumer đọc job từ Redis Queue, tải ảnh từ Private R2, chạy AI và đẩy kết quả về API.
  - `pipeline.py`: YOLOv8 (Bib Detection) + PaddleOCR (Đọc số Bib) + InsightFace (Trích xuất Face Embedding 512-d).
  - `selfie_service.py`: Service trích xuất vector khuôn mặt từ ảnh selfie tìm kiếm (xóa ngay sau khi xử lý theo NĐ13).

> **Lưu ý kiến trúc (Next.js + Vercel):**  
> Các endpoint REST API (`/api/*`) và lớp tích hợp dịch vụ bên thứ ba (Thanh toán VietQR, R2 Presigned URL, Email/Telegram Alerts, kiểm tra quyền) hiện nằm trong `frontend/src/app/api/` và `frontend/src/lib/` để deploy gọn 1-click trên Vercel (`Root Directory = frontend`) mà không phải quản lý thêm server API riêng.
