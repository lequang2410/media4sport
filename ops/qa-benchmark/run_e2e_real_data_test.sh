#!/usr/bin/env bash
# ============================================================================
# Media4Sport.com — End-to-End Real-Data Test Runner
# Kiểm thử trọn luồng trên ảnh thi đấu thật:
#   1. Healthcheck (PostgreSQL+pgvector + R2/MinIO)
#   2. Presigned Upload ảnh thật -> Private Bucket + SHA-256 Dedup
#   3. Sinh WebP Preview + Tiled Watermark -> Public Bucket + Push AI Queue
#   4. Tạo đơn B2C -> Webhook VietQR (test Idempotency 2 lần) -> Tải gốc Signed URL
#   5. Đối chiếu SHA-256 file tải về khớp 100% ảnh gốc
#   6. Chạy bộ test bảo mật & Nghị định 13 (Task 4.2)
#
# Usage: ./ops/qa-benchmark/run_e2e_real_data_test.sh [BASE_URL] [PHOTOS_DIR]
# ============================================================================
set -euo pipefail

BASE_URL="${1:-http://localhost:3000}"
PHOTOS_DIR="${2:-ops/qa-benchmark/dataset}"
TMP_OUT="/tmp/m4s_e2e_download.jpg"

echo "=== [1/6] Kiểm tra Healthcheck tại $BASE_URL/api/health ==="
HEALTH=$(curl -s "$BASE_URL/api/health")
echo "$HEALTH"
echo "$HEALTH" | grep -q '"status":"ok"' || {
  echo "ERROR: Hệ thống chưa sẵn sàng (cần bật Docker pgvector/Redis/MinIO và npm run dev)."
  exit 1
}

echo "=== [2/6] Tìm ảnh thật trong $PHOTOS_DIR ==="
FIRST_PHOTO=$(find "$PHOTOS_DIR" -maxdepth 1 -type f \( -iname "*.jpg" -o -iname "*.jpeg" -o -iname "*.png" \) | head -n 1 || true)
if [[ -z "$FIRST_PHOTO" ]]; then
  echo "ERROR: Không tìm thấy file ảnh (.jpg/.jpeg/.png) trong $PHOTOS_DIR"
  echo "Hãy copy ít nhất 1 ảnh thi đấu thật vào $PHOTOS_DIR rồi chạy lại."
  exit 1
fi
echo "   Sử dụng ảnh thật: $FIRST_PHOTO"

SHA256=$(shasum -a 256 "$FIRST_PHOTO" | awk '{print $1}')
FILE_SIZE=$(wc -c < "$FIRST_PHOTO" | tr -d ' ')
CONTENT_TYPE="image/jpeg"
if [[ "${FIRST_PHOTO##*.}" =~ ^[Pp][Nn][Gg]$ ]]; then
  CONTENT_TYPE="image/png"
fi

echo "=== [3/6] Lấy sự kiện mẫu & Upload Presigned PUT (SHA-256: ${SHA256:0:12}...) ==="
EVENT_ID=$(curl -s "$BASE_URL/api/events" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['events'][0]['id'])")
echo "   Event ID: $EVENT_ID"

PRESIGN_RES=$(curl -s -X POST "$BASE_URL/api/admin/uploads/presign" \
  -H "Content-Type: application/json" \
  -d "{\"event_id\":\"$EVENT_ID\",\"sha256_hash\":\"$SHA256\",\"content_type\":\"$CONTENT_TYPE\",\"file_size_bytes\":$FILE_SIZE}")
echo "   Presign response: $PRESIGN_RES"

ASSET_ID=$(echo "$PRESIGN_RES" | python3 -c "import sys,json; print(json.load(sys.stdin)['asset_id'])")
IS_DUP=$(echo "$PRESIGN_RES" | python3 -c "import sys,json; print(str(json.load(sys.stdin).get('duplicate', False)).lower())")

if [[ "$IS_DUP" == "false" ]]; then
  UPLOAD_URL=$(echo "$PRESIGN_RES" | python3 -c "import sys,json; print(json.load(sys.stdin)['upload_url'])")
  curl -s -f -X PUT "$UPLOAD_URL" -H "Content-Type: $CONTENT_TYPE" --data-binary "@$FIRST_PHOTO" > /dev/null
  echo "   Upload ảnh gốc lên Private Bucket thành công!"

  COMPLETE_RES=$(curl -s -X POST "$BASE_URL/api/admin/uploads/complete" \
    -H "Content-Type: application/json" \
    -d "{\"asset_id\":\"$ASSET_ID\",\"generate_preview_inline\":true}")
  echo "   Complete (WebP + Tiled Watermark + Queue): $COMPLETE_RES"
else
  echo "   Ảnh đã tồn tại (SHA-256 dedup hoạt động chuẩn!), tiếp tục test luồng mua hàng với asset_id=$ASSET_ID"
fi

echo "=== [4/6] Tạo đơn hàng B2C & Test Webhook VietQR Idempotent ==="
ORDER_RES=$(curl -s -X POST "$BASE_URL/api/orders" \
  -H "Content-Type: application/json" \
  -d "{\"event_id\":\"$EVENT_ID\",\"order_type\":\"single_pack\",\"asset_ids\":[\"$ASSET_ID\"],\"customer_email\":\"qa-test@media4sport.com\"}")
ORDER_CODE=$(echo "$ORDER_RES" | python3 -c "import sys,json; print(json.load(sys.stdin)['order']['order_code'])")
AMOUNT=$(echo "$ORDER_RES" | python3 -c "import sys,json; print(json.load(sys.stdin)['order']['total_amount_vnd'])")
ACCESS_TOKEN=$(echo "$ORDER_RES" | python3 -c "import sys,json; print(json.load(sys.stdin)['access_token'])")
echo "   Created Order: $ORDER_CODE ($AMOUNT VND)"

TX_REF="E2E-TX-$(date +%s)"
WH_PAYLOAD="{\"provider\":\"payos\",\"data\":{\"reference\":\"$TX_REF\",\"orderCode\":\"$ORDER_CODE\",\"amount\":$AMOUNT}}"
WH1=$(curl -s -X POST "$BASE_URL/api/webhooks/vietqr" -H "Content-Type: application/json" -d "$WH_PAYLOAD")
WH2=$(curl -s -X POST "$BASE_URL/api/webhooks/vietqr" -H "Content-Type: application/json" -d "$WH_PAYLOAD")
echo "   Webhook Call 1: $WH1"
echo "   Webhook Call 2 (Idempotency): $WH2"
echo "$WH2" | grep -q '"idempotent":true' || { echo "ERROR: Webhook không idempotent!"; exit 1; }

echo "=== [5/6] Tải ảnh gốc qua Signed URL & Đối chiếu SHA-256 ==="
DL_RES=$(curl -s "$BASE_URL/api/orders/$ORDER_CODE/download/$ASSET_ID?token=$ACCESS_TOKEN")
DL_URL=$(echo "$DL_RES" | python3 -c "import sys,json; print(json.load(sys.stdin)['download_url'])")
curl -s -f "$DL_URL" -o "$TMP_OUT"
DL_SHA256=$(shasum -a 256 "$TMP_OUT" | awk '{print $1}')

if [[ "$SHA256" == "$DL_SHA256" ]]; then
  echo "   PASS: File gốc tải qua Signed URL khớp 100% SHA-256 ($DL_SHA256)!"
else
  echo "   FAIL: SHA-256 không khớp ($SHA256 != $DL_SHA256)"
  exit 1
fi

echo "=== [6/6] Chạy bộ test bảo mật & Nghị định 13 ==="
bash ops/qa-benchmark/test_security_and_webhooks.sh "$BASE_URL"

echo "🎉 HOÀN TẤT TEST E2E TRÊN DỮ LIỆU THẬT THÀNH CÔNG 100%!"
