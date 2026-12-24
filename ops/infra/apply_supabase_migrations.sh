#!/usr/bin/env bash
# ==============================================================================
# Media4Sport.com — Apply SQL Migrations (0001 -> 0005) lên Supabase Free Tier
# Cách dùng:
#   DATABASE_URL="postgresql://postgres:...@db.<ref>.supabase.co:5432/postgres?sslmode=require" \
#   bash ops/infra/apply_supabase_migrations.sh
# ==============================================================================
set -euo pipefail

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "❌ Thiếu biến môi trường DATABASE_URL."
  echo "   VD: DATABASE_URL='postgresql://postgres:PASS@db.xxx.supabase.co:5432/postgres?sslmode=require' bash $0"
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MIGRATIONS_DIR="$(cd "${SCRIPT_DIR}/../../database/migrations" && pwd)"

echo "🔌 Kiểm tra kết nối Supabase & bật extension pgvector..."
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "CREATE EXTENSION IF NOT EXISTS pgcrypto; CREATE EXTENSION IF NOT EXISTS vector;"

for file in \
  "0001_initial_schema.sql" \
  "0002_seed_sample_event.sql" \
  "0003_event_pricing_mode.sql" \
  "0004_v1_4_schema_expansion.sql" \
  "0005_v1_5_admin_workspace_and_ingest.sql"
do
  path="${MIGRATIONS_DIR}/${file}"
  echo "🚀 Đang chạy migration: ${file}..."
  if [[ "$file" == "0001_initial_schema.sql" || "$file" == "0002_seed_sample_event.sql" ]]; then
    # 0001/0002 có thể đã chạy ở lần trước; bỏ qua nếu bảng events đã tồn tại
    EXISTS=$(psql "$DATABASE_URL" -tAc "SELECT to_regclass('public.events') IS NOT NULL;")
    if [[ "$file" == "0001_initial_schema.sql" && "$EXISTS" == "t" ]]; then
      echo "   ⏭️  Bảng events đã tồn tại, bỏ qua 0001."
      continue
    fi
    if [[ "$file" == "0002_seed_sample_event.sql" ]]; then
      SEED_EXISTS=$(psql "$DATABASE_URL" -tAc "SELECT EXISTS(SELECT 1 FROM events WHERE slug = 'saigon-pickleball-open-2026');" || echo "f")
      if [[ "$SEED_EXISTS" == "t" ]]; then
        echo "   ⏭️  Sự kiện mẫu đã tồn tại, bỏ qua 0002."
        continue
      fi
    fi
  fi
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$path"
done

echo "✅ Hoàn tất toàn bộ migration 0001 -> 0005 trên Supabase!"
psql "$DATABASE_URL" -c "SELECT extname, extversion FROM pg_extension WHERE extname IN ('vector', 'pgcrypto');"
