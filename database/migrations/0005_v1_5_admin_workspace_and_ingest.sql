-- ============================================================================
-- Media4Sport.com — Plan v1.5 Schema Expansion (CR-004 / WBS 5.2)
-- Admin Workspace Đa Tab, Cấu hình Logo 6 vị trí, Tên miền riêng & Ingest Đa nguồn
-- Target: PostgreSQL 15+ (Supabase / Local pgvector) — Idempotent
-- ============================================================================

-- 1. EVENTS: ảnh bìa, tỉnh thành, hiển thị, bật/tắt AI search, tên miền riêng, logo & live ingest
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS cover_r2_key TEXT,
  ADD COLUMN IF NOT EXISTS province TEXT,
  ADD COLUMN IF NOT EXISTS visibility TEXT NOT NULL DEFAULT 'public',
  ADD COLUMN IF NOT EXISTS enable_bib_search BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS enable_face_search BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS custom_domain TEXT,
  ADD COLUMN IF NOT EXISTS logo_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS live_ingest_enabled BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE events
  DROP CONSTRAINT IF EXISTS events_visibility_check;

ALTER TABLE events
  ADD CONSTRAINT events_visibility_check
  CHECK (visibility IN ('public', 'unlisted'));

CREATE UNIQUE INDEX IF NOT EXISTS uq_events_custom_domain
  ON events (LOWER(custom_domain))
  WHERE custom_domain IS NOT NULL AND BTRIM(custom_domain) <> '';

CREATE INDEX IF NOT EXISTS idx_events_public_listing
  ON events (status, visibility, event_date DESC, created_at DESC);

-- 2. ALBUMS: cho phép cấu hình logo riêng override cho từng album con
ALTER TABLE albums
  ADD COLUMN IF NOT EXISTS logo_config JSONB;

-- 3. MEDIA_ASSETS: tên file gốc, ảnh nổi bật & nguồn ingest
ALTER TABLE media_assets
  ADD COLUMN IF NOT EXISTS original_filename TEXT,
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS ingest_source TEXT NOT NULL DEFAULT 'web';

ALTER TABLE media_assets
  DROP CONSTRAINT IF EXISTS media_assets_ingest_source_check;

ALTER TABLE media_assets
  ADD CONSTRAINT media_assets_ingest_source_check
  CHECK (ingest_source IN ('web', 'gdrive', 'sftp', 'cli'));

CREATE INDEX IF NOT EXISTS idx_media_assets_event_featured
  ON media_assets (event_id, is_featured, captured_at DESC NULLS LAST)
  WHERE is_hidden = FALSE;

-- 4. INGEST_JOBS: theo dõi tiến độ & lịch sử đồng bộ Web Batch / Google Drive / SFTP
CREATE TABLE IF NOT EXISTS ingest_jobs (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id          UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  album_id          UUID REFERENCES albums(id) ON DELETE SET NULL,
  source_type       TEXT NOT NULL CHECK (source_type IN ('web', 'gdrive', 'sftp', 'cli')),
  source_uri        TEXT,
  status            TEXT NOT NULL DEFAULT 'queued'
                    CHECK (status IN ('queued', 'running', 'completed', 'partial', 'failed', 'cancelled')),
  total_files       INTEGER NOT NULL DEFAULT 0 CHECK (total_files >= 0),
  processed_files   INTEGER NOT NULL DEFAULT 0 CHECK (processed_files >= 0),
  duplicate_files   INTEGER NOT NULL DEFAULT 0 CHECK (duplicate_files >= 0),
  failed_files      INTEGER NOT NULL DEFAULT 0 CHECK (failed_files >= 0),
  checkpoint_cursor TEXT,
  error_log         JSONB NOT NULL DEFAULT '[]'::jsonb,
  started_at        TIMESTAMPTZ,
  finished_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ingest_jobs_event_created
  ON ingest_jobs (event_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ingest_jobs_status
  ON ingest_jobs (status, created_at DESC)
  WHERE status IN ('queued', 'running', 'failed');

-- 5. EVENT_SFTP_CREDENTIALS: tài khoản SFTP chroot cô lập theo từng sự kiện/album
CREATE TABLE IF NOT EXISTS event_sftp_credentials (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id           UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  album_id           UUID REFERENCES albums(id) ON DELETE SET NULL,
  username           TEXT NOT NULL UNIQUE,
  password_encrypted TEXT NOT NULL,
  sftp_dir           TEXT NOT NULL DEFAULT '/upload',
  is_active          BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at         TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
  last_rotated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_event_sftp_credentials_event
  ON event_sftp_credentials (event_id, is_active);

-- 6. ORDERS index bổ sung cho báo cáo doanh thu & tra cứu CSKH nhanh
CREATE INDEX IF NOT EXISTS idx_orders_status_paid_at
  ON orders (status, paid_at DESC NULLS LAST, created_at DESC);
