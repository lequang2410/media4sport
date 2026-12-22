-- ============================================================================
-- Media4Sport.com — Plan v1.4 Schema Expansion (CR-003a)
-- - events: organizer, categories (JSONB đa môn thay cho distances)
-- - media_assets: photographer_id, checkpoint, r2_thumb_key
-- - order_items: asset_id nullable, item_type, metadata (JSONB)
-- ============================================================================

-- 1. EVENTS: bổ sung đơn vị tổ chức & hạng mục thi đấu đa môn
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS organizer TEXT,
  ADD COLUMN IF NOT EXISTS categories JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 2. MEDIA_ASSETS: bổ sung đa nhiếp ảnh gia, mốc chụp/checkpoint & thumbnail siêu nhẹ
ALTER TABLE media_assets
  ADD COLUMN IF NOT EXISTS photographer_id UUID,
  ADD COLUMN IF NOT EXISTS checkpoint TEXT,
  ADD COLUMN IF NOT EXISTS r2_thumb_key TEXT;

CREATE INDEX IF NOT EXISTS idx_media_assets_event_checkpoint
  ON media_assets(event_id, checkpoint)
  WHERE is_hidden = FALSE AND checkpoint IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_media_assets_photographer
  ON media_assets(photographer_id)
  WHERE photographer_id IS NOT NULL;

-- 3. ORDER_ITEMS: mở rộng đa sản phẩm (photo, clip, frame, photobook, subscription)
ALTER TABLE order_items
  ALTER COLUMN asset_id DROP NOT NULL;

ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS item_type TEXT NOT NULL DEFAULT 'photo',
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE order_items
  DROP CONSTRAINT IF EXISTS order_items_item_type_check;

ALTER TABLE order_items
  ADD CONSTRAINT order_items_item_type_check
  CHECK (item_type IN ('photo', 'clip', 'frame', 'photobook', 'subscription'));

-- Cho phép mua đồng thời cả ảnh gốc ('photo') lẫn khung/clip ('frame', 'clip') cho cùng 1 asset trong 1 đơn
ALTER TABLE order_items
  DROP CONSTRAINT IF EXISTS uq_order_items_order_asset;

CREATE UNIQUE INDEX IF NOT EXISTS uq_order_items_order_asset_type
  ON order_items(order_id, asset_id, item_type)
  WHERE asset_id IS NOT NULL;
