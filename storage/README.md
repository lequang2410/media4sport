# File Storage (Cloudflare R2 / MinIO / NAS)

Thư mục quản lý cấu hình và script cho tầng lưu trữ file (ảnh gốc độ phân giải cao & ảnh preview có watermark):

- **`r2-cors-policy.json`**: Cấu hình CORS áp dụng cho bucket `media4sport-private` để trình duyệt Admin upload ảnh trực tiếp qua Presigned PUT URL.
- **`nas-rclone-ingest.sh`**: Script đồng bộ hàng loạt ảnh gốc từ PC/NAS tại sự kiện lên Cloudflare R2.

## Phân tách 2 Bucket
- **`media4sport-public`** (`cdn.media4sport.com`): Chỉ lưu ảnh WebP preview đã đóng dấu Tiled Watermark.
- **`media4sport-private`**: Lưu ảnh gốc chất lượng cao, luôn khóa Private 100%, chỉ cấp quyền tải qua Signed URL ngắn hạn sau khi đơn hàng được thanh toán.
