# CHECKLIST GO-LIVE PRODUCTION B2C (TASK 5.1)

## 1. Xác nhận Điều kiện Tiên quyết
- [ ] Đã vượt qua **Gate 1** (Luồng B2C + VietQR + Signed URL ổn định).
- [ ] Đã vượt qua **Gate 2** (Benchmark AI đạt SLA + Load test 1.000 user + Soft-launch thành công).

## 2. Cấu hình Production & Bảo mật
- [ ] `NODE_ENV=production` và `PAYOS_CHECKSUM_KEY` đã cấu hình đầy đủ trên Vercel (bật bắt buộc xác thực chữ ký HMAC).
- [ ] Bucket `media4sport-private` tắt hoàn toàn Public Access; Bucket `media4sport-public` chỉ serve qua `cdn.media4sport.com`.
- [ ] `WORKER_AUTH_TOKEN` đổi sang chuỗi ngẫu nhiên ≥ 32 ký tự và đồng bộ giữa Vercel & PC/Cloud GPU Worker.
- [ ] Đã bật Cloudflare Rate Limiting bổ sung cho `/api/search/face` và `/api/takedown`.

## 3. Giám sát & Cảnh báo (Alerting)
- [ ] UptimeRobot / BetterStack ping `GET https://media4sport.com/api/health` mỗi 5 phút → Alert Telegram.
- [ ] Cron gọi `GET https://media4sport.com/api/internal/monitor` (kèm `Authorization: Bearer <WORKER_AUTH_TOKEN>`) mỗi 5 phút để giám sát Queue AI, Worker Heartbeat, đơn `underpaid` và `takedown_requests`.
- [ ] Đã kiểm tra nhận thành công tin nhắn test từ Telegram Alert Bot.
