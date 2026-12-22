#!/usr/bin/env bash
# ============================================================================
# Media4Sport.com — NAS Staging Ingestion Script (Task 2.2)
# Đồng bộ ảnh thô từ thư mục NAS của thợ ảnh lên Cloudflare R2 Private Bucket
# Yêu cầu: đã cài rclone và cấu hình remote `r2-media4sport`
# ============================================================================
set -euo pipefail

EVENT_ID="${1:-}"
SOURCE_DIR="${2:-/volume1/media4sport/staging}"

if [[ -z "$EVENT_ID" ]]; then
  echo "Usage: $0 <event_uuid> [source_dir]"
  exit 1
fi

echo "[Media4Sport NAS Ingest] Syncing $SOURCE_DIR -> r2-media4sport:media4sport-private/events/$EVENT_ID/staging/"
rclone copy "$SOURCE_DIR" "r2-media4sport:media4sport-private/events/$EVENT_ID/staging/" \
  --include "*.{jpg,jpeg,JPG,JPEG}" \
  --transfers 8 \
  --checkers 16 \
  --checksum \
  --fast-list \
  --progress

echo "[Media4Sport NAS Ingest] Done."
