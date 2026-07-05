-- Product Categories seed — idempotent (ON CONFLICT (id) DO NOTHING)
-- Inserts all parent and sub-categories with explicit IDs.

INSERT INTO product_categories (id, name, product_type, parent_id) VALUES
  -- ── Equipment: parent categories ──────────────────────────────────────────
  (1,  'ONU',                'equipment', NULL),
  (2,  'Patch Cord',         'equipment', NULL),
  (3,  'TJ',                 'equipment', NULL),
  (14, 'Splitter',           'equipment', NULL),
  (17, 'Switch',             'equipment', NULL),
  (20, 'Switch (Manageable)','equipment', NULL),
  (22, 'Cable Tie',          'equipment', NULL),
  (24, 'Router',             'equipment', NULL),
  -- ── Fiber: parent category ────────────────────────────────────────────────
  (4,  'Fiber',              'fiber',     NULL),
  -- ── ONU sub-categories ────────────────────────────────────────────────────
  (5,  'EPON',               'equipment', 1),
  (6,  'GPON',               'equipment', 1),
  (7,  'XPON',               'equipment', 1),
  -- ── Patch Cord sub-categories ─────────────────────────────────────────────
  (8,  'LC-LC',              'equipment', 2),
  (9,  'SC-SC',              'equipment', 2),
  -- ── TJ sub-categories ─────────────────────────────────────────────────────
  (10, '2 Port',             'equipment', 3),
  (11, '4 Port',             'equipment', 3),
  -- ── Fiber sub-categories ──────────────────────────────────────────────────
  (12, '2 Core',             'fiber',     4),
  (13, '4 Core',             'fiber',     4),
  -- ── Splitter sub-categories ───────────────────────────────────────────────
  (15, '1:2 Splitter',       'equipment', 14),
  (16, '1:4 Splitter',       'equipment', 14),
  -- ── Switch sub-categories ─────────────────────────────────────────────────
  (18, '8 Port Switch',      'equipment', 17),
  (19, '24 Port Switch',     'equipment', 17),
  -- ── Switch (Manageable) sub-categories ───────────────────────────────────
  (21, '24 Port Switch',     'equipment', 20),
  -- ── Cable Tie sub-categories ──────────────────────────────────────────────
  (23, '10" Cable Tie',      'equipment', 22),
  -- ── Router sub-categories ─────────────────────────────────────────────────
  (25, 'TP-Link',            'equipment', 24)
ON CONFLICT (id) DO NOTHING;

SELECT setval('product_categories_id_seq', (SELECT MAX(id) FROM product_categories));
