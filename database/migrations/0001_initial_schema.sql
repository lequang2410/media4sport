-- ============================================================================
-- Media4Sport.com — Initial Database Schema (Phase 1 + Phase 2 Video Ready)
-- Target: PostgreSQL 15+ (Supabase) with pgvector
-- WBS Task: 1.2
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

-- ----------------------------------------------------------------------------
-- 1. EVENTS & ALBUMS
-- ----------------------------------------------------------------------------
CREATE TABLE events (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug                    TEXT NOT NULL UNIQUE,
    name                    TEXT NOT NULL,
    sport_type              TEXT NOT NULL CHECK (sport_type IN ('pickleball', 'hyrox', 'running', 'trail', 'triathlon', 'motorsport', 'other')),
    event_date              DATE NOT NULL,
    location                TEXT,
    single_photo_price_vnd  INTEGER NOT NULL DEFAULT 39000 CHECK (single_photo_price_vnd >= 0),
    combo_all_price_vnd     INTEGER NOT NULL DEFAULT 249000 CHECK (combo_all_price_vnd >= 0),
    hot_storage_days        INTEGER NOT NULL DEFAULT 60,
    status                  TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE albums (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id                UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    name                    TEXT NOT NULL,
    location_tag            TEXT,
    sort_order              INTEGER NOT NULL DEFAULT 0,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_albums_event_id ON albums(event_id, sort_order);

-- ----------------------------------------------------------------------------
-- 2. MEDIA ASSETS (Ảnh gốc + Preview + Vòng đời lưu trữ Hybrid R2/NAS)
-- ----------------------------------------------------------------------------
CREATE TABLE media_assets (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id                UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    album_id                UUID REFERENCES albums(id) ON DELETE SET NULL,
    media_type              TEXT NOT NULL DEFAULT 'photo' CHECK (media_type IN ('photo', 'video')),
    sha256_hash             TEXT NOT NULL,
    r2_original_key         TEXT NOT NULL,
    r2_preview_key          TEXT,
    nas_archive_path        TEXT,
    storage_tier            TEXT NOT NULL DEFAULT 'hot_r2' CHECK (storage_tier IN ('hot_r2', 'cold_nas', 'deleted')),
    width                   INTEGER,
    height                  INTEGER,
    file_size_bytes         BIGINT,
    ai_status               TEXT NOT NULL DEFAULT 'pending' CHECK (ai_status IN ('pending', 'queued', 'processing', 'done', 'failed')),
    ai_error_message        TEXT,
    is_hidden               BOOLEAN NOT NULL DEFAULT FALSE,
    captured_at             TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_media_assets_event_hash UNIQUE (event_id, sha256_hash)
);

CREATE INDEX idx_media_assets_event_visible ON media_assets(event_id, is_hidden, captured_at DESC);
CREATE INDEX idx_media_assets_ai_status ON media_assets(ai_status) WHERE ai_status IN ('pending', 'queued', 'failed');
CREATE INDEX idx_media_assets_cold_migration ON media_assets(storage_tier, created_at) WHERE storage_tier = 'hot_r2';

-- ----------------------------------------------------------------------------
-- 3. AI DETECTIONS: BIB OCR & FACE EMBEDDINGS
-- ----------------------------------------------------------------------------
CREATE TABLE bib_detections (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    asset_id                UUID NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
    event_id                UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    bib_number              TEXT NOT NULL,
    bbox                    JSONB, -- {"x": 0.1, "y": 0.2, "w": 0.15, "h": 0.08}
    confidence              REAL NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
    needs_review            BOOLEAN NOT NULL DEFAULT FALSE,
    is_verified             BOOLEAN NOT NULL DEFAULT FALSE,
    verified_at             TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tối ưu tìm kiếm theo số Bib trong 1 giải đấu
CREATE INDEX idx_bib_detections_event_bib ON bib_detections(event_id, bib_number);
-- Tối ưu màn hình Admin sửa nhanh ca needs_review
CREATE INDEX idx_bib_detections_needs_review ON bib_detections(event_id, confidence ASC) WHERE needs_review = TRUE AND is_verified = FALSE;

CREATE TABLE face_embeddings (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    asset_id                UUID NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
    event_id                UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    bbox                    JSONB,
    embedding               VECTOR(512) NOT NULL, -- InsightFace ArcFace 512-dim
    confidence              REAL NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
    needs_review            BOOLEAN NOT NULL DEFAULT FALSE,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- HNSW Index cho tìm kiếm tương đồng khuôn mặt (Cosine Distance)
CREATE INDEX idx_face_embeddings_hnsw ON face_embeddings USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
CREATE INDEX idx_face_embeddings_event_id ON face_embeddings(event_id);

-- ----------------------------------------------------------------------------
-- 4. ORDERS, VIETQR IDEMPOTENT WEBHOOKS & ENTITLEMENTS
-- ----------------------------------------------------------------------------
CREATE TABLE orders (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_code              TEXT NOT NULL UNIQUE, -- VD: M4S261221A1B2
    event_id                UUID NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
    customer_email          TEXT,
    customer_phone          TEXT,
    order_type              TEXT NOT NULL CHECK (order_type IN ('single_pack', 'combo_all')),
    total_amount_vnd        INTEGER NOT NULL CHECK (total_amount_vnd >= 0),
    paid_amount_vnd         INTEGER NOT NULL DEFAULT 0,
    payment_provider        TEXT NOT NULL DEFAULT 'payos' CHECK (payment_provider IN ('payos', 'sepay', 'manual')),
    payment_reference       TEXT,
    status                  TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'underpaid', 'overpaid', 'expired', 'refunded')),
    access_token_hash       TEXT NOT NULL, -- Hash của token dùng để tra cứu & tải lại không cần đăng nhập
    paid_at                 TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_orders_event_status ON orders(event_id, status, created_at DESC);

CREATE TABLE order_items (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id                UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    asset_id                UUID NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
    unit_price_vnd          INTEGER NOT NULL CHECK (unit_price_vnd >= 0),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_order_items_order_asset UNIQUE (order_id, asset_id)
);

CREATE TABLE payment_webhook_events (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider                TEXT NOT NULL,
    idempotency_key         TEXT NOT NULL UNIQUE, -- VD: payos:<transaction_id>
    order_id                UUID REFERENCES orders(id) ON DELETE SET NULL,
    raw_payload             JSONB NOT NULL,
    processed_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE entitlements (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id                UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    asset_id                UUID NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
    download_count          INTEGER NOT NULL DEFAULT 0,
    max_downloads           INTEGER NOT NULL DEFAULT 10,
    expires_at              TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_entitlements_order_asset UNIQUE (order_id, asset_id)
);

-- ----------------------------------------------------------------------------
-- 5. PRIVACY & TAKEDOWN REQUESTS (Nghị định 13/2023/NĐ-CP)
-- ----------------------------------------------------------------------------
CREATE TABLE takedown_requests (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    asset_id                UUID NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
    reason_code             TEXT NOT NULL CHECK (reason_code IN ('self_opt_out', 'sensitive_content', 'minor_protection', 'other')),
    action_requested        TEXT NOT NULL DEFAULT 'hide' CHECK (action_requested IN ('hide', 'blur_face')),
    requester_contact       TEXT NOT NULL,
    notes                   TEXT,
    status                  TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_review', 'resolved', 'rejected')),
    resolution_notes        TEXT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at             TIMESTAMPTZ
);

CREATE INDEX idx_takedown_pending ON takedown_requests(status, created_at ASC) WHERE status IN ('pending', 'in_review');

-- Audit log đồng thuận tìm kiếm Selfie (không lưu ảnh hay vector khuôn mặt)
CREATE TABLE biometric_consent_logs (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id                UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    consent_version         TEXT NOT NULL DEFAULT 'v1.0',
    ip_hash                 TEXT NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 6. PHASE 2 READY: VIDEO SEGMENTS (Mở đầu cho Task 5.3 & Release 2)
-- ----------------------------------------------------------------------------
CREATE TABLE video_segments (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    asset_id                UUID NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
    event_id                UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    start_ms                INTEGER NOT NULL CHECK (start_ms >= 0),
    end_ms                  INTEGER NOT NULL CHECK (end_ms > start_ms),
    track_id                TEXT,
    bib_number              TEXT,
    representative_face_id  UUID REFERENCES face_embeddings(id) ON DELETE SET NULL,
    confidence              REAL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_video_segments_event_bib ON video_segments(event_id, bib_number);
