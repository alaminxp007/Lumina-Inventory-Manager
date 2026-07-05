-- Product Categories seed — idempotent (ON CONFLICT (id) DO NOTHING)
-- Mirrors the exact state of the product_categories table in production.
-- warranty_months: 0 = no warranty badge shown, >0 = warranty badge shown.

INSERT INTO product_categories (id, name, product_type, parent_id, warranty_months) VALUES
  -- ── Equipment: parent categories ──────────────────────────────────────────
  (1,  'ONU',                'equipment', NULL,  12),
  (2,  'Patch Cord',         'equipment', NULL,   0),
  (3,  'TJ',                 'equipment', NULL,   0),
  (14, 'Splitter',           'equipment', NULL,   0),
  (17, 'Switch',             'equipment', NULL,  12),
  (20, 'Switch (Manageable)','equipment', NULL,  12),
  (22, 'Cable Tie',          'equipment', NULL,   0),
  (24, 'Router',             'equipment', NULL,  12),
  -- ── Fiber: parent category ────────────────────────────────────────────────
  (4,  'Fiber',              'fiber',     NULL,   0),
  -- ── ONU sub-categories ────────────────────────────────────────────────────
  (6,  'GPON',               'equipment', 1,     12),
  (7,  'XPON',               'equipment', 1,     12),
  (26, 'EPON',               'equipment', 1,     12),
  -- ── Patch Cord sub-categories ─────────────────────────────────────────────
  (8,  'LC-LC',              'equipment', 2,      0),
  (9,  'SC-SC',              'equipment', 2,      0),
  -- ── TJ sub-categories ─────────────────────────────────────────────────────
  (10, '2 Port',             'equipment', 3,      0),
  (11, '4 Port',             'equipment', 3,      0),
  -- ── Fiber sub-categories ──────────────────────────────────────────────────
  (12, '2 Core',             'fiber',     4,      0),
  (13, '4 Core',             'fiber',     4,      0),
  -- ── Splitter sub-categories ───────────────────────────────────────────────
  (15, '1:2 Splitter',       'equipment', 14,     0),
  (16, '1:4 Splitter',       'equipment', 14,     0),
  -- ── Switch sub-categories ─────────────────────────────────────────────────
  (18, '8 Port Switch',      'equipment', 17,    12),
  (19, '24 Port Switch',     'equipment', 17,    12),
  -- ── Switch (Manageable) sub-categories ───────────────────────────────────
  (21, '24 Port Switch',     'equipment', 20,    12),
  -- ── Cable Tie sub-categories ──────────────────────────────────────────────
  (23, '10" Cable Tie',      'equipment', 22,     0),
  -- ── Router sub-categories ─────────────────────────────────────────────────
  (25, 'TP-Link',            'equipment', 24,    12)
ON CONFLICT (id) DO NOTHING;

SELECT setval('product_categories_id_seq', (SELECT MAX(id) FROM product_categories));
