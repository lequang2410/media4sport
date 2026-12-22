-- ============================================================================
-- Media4Sport.com — Sample Seed Data for Local Dev & QA
-- WBS Task: 2.1
-- ============================================================================

INSERT INTO events (slug, name, sport_type, event_date, location, single_photo_price_vnd, combo_all_price_vnd, status)
VALUES
  (
    'saigon-pickleball-open-2026',
    'Saigon Pickleball Open 2026',
    'pickleball',
    '2026-12-27',
    'TP. Hồ Chí Minh',
    39000,
    249000,
    'published'
  ),
  (
    'vietnam-hyrox-challenge-2027',
    'Vietnam Hyrox Challenge 2027',
    'hyrox',
    '2027-01-17',
    'TP. Hồ Chí Minh',
    39000,
    249000,
    'draft'
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO albums (event_id, name, location_tag, sort_order)
SELECT e.id, v.name, v.location_tag, v.sort_order
FROM events e
CROSS JOIN (
  VALUES
    ('Sân Trung Tâm (Court 1)', 'court-1', 1),
    ('Sân 2 - 4 (Vòng loại)', 'court-2-4', 2),
    ('Lễ Trao Giải', 'podium', 3)
) AS v(name, location_tag, sort_order)
WHERE e.slug = 'saigon-pickleball-open-2026'
  AND NOT EXISTS (
    SELECT 1 FROM albums a WHERE a.event_id = e.id AND a.name = v.name
  );
