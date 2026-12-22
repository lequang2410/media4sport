-- ============================================================================
-- Media4Sport.com — Event Pricing Mode (Paid Custom Pricing vs Free Gift)
-- CR-002 / WBS 1.1 & 1.2
-- ============================================================================

-- 1. Thêm cột pricing_mode cho bảng events ('paid' | 'free')
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS pricing_mode TEXT NOT NULL DEFAULT 'paid';

ALTER TABLE events
  DROP CONSTRAINT IF EXISTS events_pricing_mode_check;

ALTER TABLE events
  ADD CONSTRAINT events_pricing_mode_check
  CHECK (pricing_mode IN ('paid', 'free'));

-- Ràng buộc nhất quán giữa pricing_mode và giá:
-- - Nếu 'free': giá ảnh lẻ & combo bắt buộc = 0
-- - Nếu 'paid': giá ảnh lẻ & combo bắt buộc > 0
ALTER TABLE events
  DROP CONSTRAINT IF EXISTS events_pricing_consistency_check;

ALTER TABLE events
  ADD CONSTRAINT events_pricing_consistency_check
  CHECK (
    (pricing_mode = 'free' AND single_photo_price_vnd = 0 AND combo_all_price_vnd = 0)
    OR
    (pricing_mode = 'paid' AND single_photo_price_vnd > 0 AND combo_all_price_vnd > 0)
  );

-- 2. Mở rộng orders cho luồng tặng ảnh miễn phí ('free_gift')
ALTER TABLE orders
  DROP CONSTRAINT IF EXISTS orders_order_type_check;

ALTER TABLE orders
  ADD CONSTRAINT orders_order_type_check
  CHECK (order_type IN ('single_pack', 'combo_all', 'free_gift'));

ALTER TABLE orders
  DROP CONSTRAINT IF EXISTS orders_payment_provider_check;

ALTER TABLE orders
  ADD CONSTRAINT orders_payment_provider_check
  CHECK (payment_provider IN ('payos', 'sepay', 'manual', 'free_gift'));
