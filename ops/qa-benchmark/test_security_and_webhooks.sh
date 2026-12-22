#!/usr/bin/env bash
# ============================================================================
# Media4Sport Security, Idempotent Webhook & Decree 13 Integration Test (Task 4.2)
# Usage: ./ops/qa-benchmark/test_security_and_webhooks.sh http://localhost:3000
# ============================================================================
set -euo pipefail

BASE_URL="${1:-http://localhost:3000}"

echo "1. Testing Decree 13 Consent Guard (must reject consent_accepted=false with HTTP 400)..."
CODE=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/api/search/face" \
  -H "Content-Type: application/json" \
  -d '{"event_id":"00000000-0000-0000-0000-000000000000","consent_accepted":false,"embedding":[]}')
test "$CODE" -eq 400 && echo "   PASS (HTTP 400)" || (echo "   FAIL (HTTP $CODE)"; exit 1)

echo "2. Testing Signed Download URL Authorization Guard (missing token must return HTTP 401)..."
CODE=$(curl -s -o /dev/null -w "%{http_code}" \
  "$BASE_URL/api/orders/M4S261221TEST/download/00000000-0000-0000-0000-000000000000")
test "$CODE" -eq 401 && echo "   PASS (HTTP 401)" || (echo "   FAIL (HTTP $CODE)"; exit 1)

echo "3. Testing Idempotent VietQR Webhook (sending same reference twice)..."
TX_REF="TX-TEST-$(date +%s)"
PAYLOAD="{\"provider\":\"payos\",\"data\":{\"reference\":\"$TX_REF\",\"orderCode\":\"M4S_NONEXISTENT\",\"amount\":39000}}"
RESP1=$(curl -s -X POST "$BASE_URL/api/webhooks/vietqr" -H "Content-Type: application/json" -d "$PAYLOAD")
RESP2=$(curl -s -X POST "$BASE_URL/api/webhooks/vietqr" -H "Content-Type: application/json" -d "$PAYLOAD")
echo "   Call 1: $RESP1"
echo "   Call 2: $RESP2"
echo "$RESP2" | grep -q '"idempotent":true' && echo "   PASS (Duplicate webhook ignored)" || (echo "   FAIL"; exit 1)

echo "All Task 4.2 security & idempotency tests passed!"
