#!/usr/bin/env bash
# ==============================================================================
# Media4Sport.com — Khởi chạy Home AI Worker + Selfie Service + Cloudflare Tunnel
# Chạy trên máy Mac/PC cá nhân (0đ GPU Cloud) để phục vụ Live Pilot trên Vercel
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AI_DIR="$(cd "${SCRIPT_DIR}/../../backend/ai-worker" && pwd)"
PORT="${SELFIE_SERVICE_PORT:-8081}"

if ! command -v cloudflared >/dev/null 2>&1; then
  echo "⚠️  Chưa cài cloudflared. Cài nhanh trên macOS bằng: brew install cloudflared"
  exit 1
fi

cd "$AI_DIR"

PYTHON_BIN="python3"
if [[ -x ".venv/bin/python" ]]; then
  PYTHON_BIN="./.venv/bin/python"
elif [[ -d ".venv" ]]; then
  # shellcheck disable=SC1091
  source ".venv/bin/activate"
fi

echo "🚀 [1/3] Khởi động Selfie Embedding Service (RAM-only, cổng :${PORT})..."
"$PYTHON_BIN" selfie_service.py &
SELFIE_PID=$!

echo "🚀 [2/3] Khởi động Hybrid AI Worker (kéo job từ Upstash Redis)..."
"$PYTHON_BIN" worker.py &
WORKER_PID=$!

cleanup() {
  echo ""
  echo "🛑 Đang tắt Selfie Service (${SELFIE_PID}) và AI Worker (${WORKER_PID})..."
  kill "$SELFIE_PID" "$WORKER_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "🌐 [3/3] Mở Cloudflare Tunnel tới http://localhost:${PORT}..."
echo "   👉 Copy URL https://*.trycloudflare.com hiện ra bên dưới và dán vào biến SELFIE_SERVICE_URL trên Vercel!"
echo ""

if [[ "$(uname)" == "Darwin" ]] && command -v caffeinate >/dev/null 2>&1; then
  # Giữ máy Mac không tự ngủ trong suốt thời gian chạy thử Live Pilot
  caffeinate -i cloudflared tunnel --url "http://localhost:${PORT}"
else
  cloudflared tunnel --url "http://localhost:${PORT}"
fi
