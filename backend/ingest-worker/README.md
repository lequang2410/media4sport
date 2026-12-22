# Media4Sport Multi-Source Ingest Worker (WBS 5.8 & 5.9)

Dịch vụ chạy độc lập trên PC/NAS hoặc VPS Staging để nạp ảnh từ **Google Drive** và **SFTP** trực tiếp lên Cloudflare R2 + kích hoạt AI Queue (không làm nghẽn Vercel API).

## Cài đặt
```bash
cd backend/ingest-worker
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

## Chạy các Worker
- **Google Drive Sync (`WBS 5.8`):** `python gdrive_sync.py`
- **SFTP Watcher (`WBS 5.9`):** `python sftp_watcher.py`

## Kiểm thử
```bash
python -m unittest test_ingest_worker.py -v
```
