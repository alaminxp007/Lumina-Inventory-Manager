-- =============================================================================
-- Lumina Inventory Manager — Seed Data
-- Run with: psql $DATABASE_URL -f lib/db/seed.sql
-- Or via npm script: pnpm --filter @workspace/db seed
--
-- Idempotent: safe to re-run; existing rows (by id) are left untouched.
-- =============================================================================

-- ── Employees (default login accounts) ───────────────────────────────────────
-- Passwords: admin@isp.com & rafiq@isp.com → admin123 | sumon@isp.com → emp123
-- Hash = sha256(password + "isp_salt_2024")
INSERT INTO employees (name, phone, email, password_hash, role, status)
VALUES
  ('Sojol Ahmed',    '0000000000', 'admin@isp.com', '2b1732369a24461c25f7c6f0f802c101fef046f372ed7823eba700f8bd5c7158', 'super_admin', 'active'),
  ('Rafiq Admin',    '0000000001', 'rafiq@isp.com', '2b1732369a24461c25f7c6f0f802c101fef046f372ed7823eba700f8bd5c7158', 'admin',       'active'),
  ('Sumon', '0000000002', 'sumon@isp.com', '94f0a80c391932b09fa1260ea84d0489cc7551826e1831e55593e71932d13c30', 'employee',    'active')
ON CONFLICT (email) DO NOTHING;

-- ── Vendors ──────────────────────────────────────────────────────────────────
INSERT INTO vendors (id, name, phone, email, address, company_name) VALUES
  (1, 'Fans Technology', '01904325180', 'alaminxp007@gmail.com', '55 Elephant Road, Dhaka, Bangladesh', 'Fans Technology'),
  (2, 'RH Computer',     '01904325180', 'alaminxp007@gmail.com', '88 Elephant Road, Dhaka, Bangladesh', 'RH Computer')
ON CONFLICT (id) DO NOTHING;
SELECT setval('vendors_id_seq', (SELECT MAX(id) FROM vendors));

-- ── Product Categories ────────────────────────────────────────────────────────
-- Parent categories first (no parentId), then children
INSERT INTO product_categories (id, name, product_type, parent_id) VALUES
  -- Parents
  (1,  'ONU',               'equipment', NULL),
  (2,  'Patch Cord',        'equipment', NULL),
  (3,  'TJ',                'equipment', NULL),
  (4,  'Fiber',             'fiber',     NULL),
  (14, 'Splitter',          'equipment', NULL),
  (17, 'Switch',            'equipment', NULL),
  (20, 'Switch (Manageable)','equipment',NULL),
  (22, 'Cable Tie',         'equipment', NULL),
  (24, 'Router',            'equipment', NULL),
  -- ONU sub-categories
  (5,  'EPON',              'equipment', 1),
  (6,  'GPON',              'equipment', 1),
  (7,  'XPON',              'equipment', 1),
  -- Patch Cord sub-categories
  (8,  'LC-LC',             'equipment', 2),
  (9,  'SC-SC',             'equipment', 2),
  -- TJ sub-categories
  (10, '2 Port',            'equipment', 3),
  (11, '4 Port',            'equipment', 3),
  -- Fiber sub-categories
  (12, '2 Core',            'fiber',     4),
  (13, '4 Core',            'fiber',     4),
  -- Splitter sub-categories
  (15, '1:2 Splitter',      'equipment', 14),
  (16, '1:4 Splitter',      'equipment', 14),
  -- Switch sub-categories
  (18, '8 Port Switch',     'equipment', 17),
  (19, '24 Port Switch',    'equipment', 17),
  -- Switch (Manageable) sub-categories
  (21, '24 Port Switch',    'equipment', 20),
  -- Cable Tie sub-categories
  (23, '10" Cable Tie',     'equipment', 22),
  -- Router sub-categories
  (25, 'TP-Link',           'equipment', 24)
ON CONFLICT (id) DO NOTHING;
SELECT setval('product_categories_id_seq', (SELECT MAX(id) FROM product_categories));

-- ── Purchase Entries ─────────────────────────────────────────────────────────
INSERT INTO purchase_entries (id, invoice_number, purchase_date, vendor_id, notes) VALUES
  (1, '001', '2026-07-03', 1, 'Received from warehouse'),
  (2, '002', '2026-07-03', 2, 'Received from warehouse'),
  (3, '003', '2026-07-04', 2, NULL),
  (4, '004', '2026-07-04', 2, NULL)
ON CONFLICT (id) DO NOTHING;
SELECT setval('purchase_entries_id_seq', (SELECT MAX(id) FROM purchase_entries));

-- ── Products ─────────────────────────────────────────────────────────────────
-- INV-001 (Fans Technology) — TJ 4-Port × 4, TJ 2-Port × 4, Patch Cord × 4, ONU XPON × 4
INSERT INTO products (id, purchase_entry_id, name, brand, model, category, sub_category, category_id, sub_category_id, vendor_id, serial_number, mac_address, purchase_price, sale_price, condition, status, unit, length_meters, used_meters, notes) VALUES
  (1,  1, 'TJ-4 Port',  'TV',  '110',     'equipment', '4 Port',        3,  11, 1, NULL,             NULL,   50.00,  100.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (2,  1, 'TJ-4 Port',  'TV',  '110',     'equipment', '4 Port',        3,  11, 1, NULL,             NULL,   50.00,  100.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (3,  1, 'TJ-4 Port',  'TV',  '110',     'equipment', '4 Port',        3,  11, 1, NULL,             NULL,   50.00,  100.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (4,  1, 'TJ-4 Port',  'TV',  '110',     'equipment', '4 Port',        3,  11, 1, NULL,             NULL,   50.00,  100.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (5,  1, 'TJ-2 Port',  'TV',  '103',     'equipment', '2 Port',        3,  10, 1, NULL,             NULL,   25.00,   70.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (6,  1, 'TJ-2 Port',  'TV',  '103',     'equipment', '2 Port',        3,  10, 1, NULL,             NULL,   25.00,   70.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (7,  1, 'TJ-2 Port',  'TV',  '103',     'equipment', '2 Port',        3,  10, 1, NULL,             NULL,   25.00,   70.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (8,  1, 'TJ-2 Port',  'TV',  '103',     'equipment', '2 Port',        3,  10, 1, NULL,             NULL,   25.00,   70.00, 'new', 'assigned', 'pcs', NULL, 0, NULL),
  (9,  1, 'Patch Cord', 'DBC', 'PSC-01',  'equipment', 'SC-SC',         2,   9, 1, NULL,             NULL,   70.00,  150.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (10, 1, 'Patch Cord', 'DBC', 'PSC-01',  'equipment', 'SC-SC',         2,   9, 1, NULL,             NULL,   70.00,  150.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (11, 1, 'Patch Cord', 'DBC', 'PSC-01',  'equipment', 'SC-SC',         2,   9, 1, NULL,             NULL,   70.00,  150.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (12, 1, 'Patch Cord', 'DBC', 'PSC-01',  'equipment', 'SC-SC',         2,   9, 1, NULL,             NULL,   70.00,  150.00, 'new', 'assigned', 'pcs', NULL, 0, NULL),
  (13, 1, 'ONU',        'DBC', 'XPON-01', 'equipment', 'XPON',          1,   7, 1, 'EWRFDFWE-SFEW',  'SFEW', 750.00, 1000.00,'new', 'assigned', 'pcs', NULL, 0, NULL),
  (14, 1, 'ONU',        'DBC', 'XPON-01', 'equipment', 'XPON',          1,   7, 1, 'EWRFDFWE-EGTF',  'EGTF', 750.00, 1000.00,'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (15, 1, 'ONU',        'DBC', 'XPON-01', 'equipment', 'XPON',          1,   7, 1, 'EWRFDFWE-YTRE',  'YTRE', 750.00, 1000.00,'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (16, 1, 'ONU',        'DBC', 'XPON-01', 'equipment', 'XPON',          1,   7, 1, 'EWRFDFWE-W34R',  'W34R', 750.00, 1000.00,'new', 'in_stock', 'pcs', NULL, 0, NULL),
  -- INV-002 (RH Computer) — Fiber 4-Core × 1 drum, Fiber 2-Core × 1 drum
  (17, 2, 'Fiber-4 Core','Usha Martin','G-7788','fiber','4 Core',        4,  13, 2, NULL,             NULL, 10000.00,13000.00,'new', 'in_stock', 'meter', 500.00,  0,  NULL),
  (18, 2, 'Fiber-2 Core','Usha Martin','H-4455','fiber','2 Core',        4,  12, 2, NULL,             NULL,  8000.00,10000.00,'new', 'in_stock', 'meter', 500.00, 50,  NULL),
  -- INV-003 (RH Computer) — Cable Tie × 10, Switch-8P × 6, Splitter 1:2 × 4
  (19, 3, 'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',  22, 23, 2, NULL,             NULL,  100.00,  150.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (20, 3, 'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',  22, 23, 2, NULL,             NULL,  100.00,  150.00, 'new', 'assigned', 'pcs', NULL, 0, NULL),
  (21, 3, 'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',  22, 23, 2, NULL,             NULL,  100.00,  150.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (22, 3, 'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',  22, 23, 2, NULL,             NULL,  100.00,  150.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (23, 3, 'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',  22, 23, 2, NULL,             NULL,  100.00,  150.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (24, 3, 'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',  22, 23, 2, NULL,             NULL,  100.00,  150.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (25, 3, 'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',  22, 23, 2, NULL,             NULL,  100.00,  150.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (26, 3, 'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',  22, 23, 2, NULL,             NULL,  100.00,  150.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (27, 3, 'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',  22, 23, 2, NULL,             NULL,  100.00,  150.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (28, 3, 'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',  22, 23, 2, NULL,             NULL,  100.00,  150.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (29, 3, 'Switch-8 Port','TP-Link','TL-S8P','equipment','8 Port Switch',17, 18, 2, 'ESDRFEWR-EWWR',  'EWWR',1250.00,1500.00,'new', 'assigned', 'pcs', NULL, 0, NULL),
  (30, 3, 'Switch-8 Port','TP-Link','TL-S8P','equipment','8 Port Switch',17, 18, 2, 'ESDRFEWR-SWDW',  'SWDW',1250.00,1500.00,'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (31, 3, 'Switch-8 Port','TP-Link','TL-S8P','equipment','8 Port Switch',17, 18, 2, 'ESDRFEWR-WEDR',  'WEDR',1250.00,1500.00,'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (32, 3, 'Switch-8 Port','TP-Link','TL-S8P','equipment','8 Port Switch',17, 18, 2, 'ESDRFEWR-WER2',  'WER2',1250.00,1500.00,'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (33, 3, 'Switch-8 Port','TP-Link','TL-S8P','equipment','8 Port Switch',17, 18, 2, 'ESDRFEWR-WQER',  'WQER',1250.00,1500.00,'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (34, 3, 'Switch-8 Port','TP-Link','TL-S8P','equipment','8 Port Switch',17, 18, 2, 'ESDRFEWR-TYWW',  'TYWW',1250.00,1500.00,'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (35, 3, 'Splitter-1:2', 'DBC', 'S-1:2', 'equipment', '1:2 Splitter',  14, 15, 2, NULL,             NULL,   50.00,  100.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (36, 3, 'Splitter-1:2', 'DBC', 'S-1:2', 'equipment', '1:2 Splitter',  14, 15, 2, NULL,             NULL,   50.00,  100.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (37, 3, 'Splitter-1:2', 'DBC', 'S-1:2', 'equipment', '1:2 Splitter',  14, 15, 2, NULL,             NULL,   50.00,  100.00, 'new', 'assigned', 'pcs', NULL, 0, NULL),
  (38, 3, 'Splitter-1:2', 'DBC', 'S-1:2', 'equipment', '1:2 Splitter',  14, 15, 2, NULL,             NULL,   50.00,  100.00, 'new', 'in_stock', 'pcs', NULL, 0, NULL),
  -- INV-004 (RH Computer) — Router × 2
  (39, 4, 'Router',      'TP-Link','WR-841N','equipment','TP-Link',      24, 25, 2, 'SEFRFWCW-FGHR',  'FGHR',1350.00,1600.00,'new', 'in_stock', 'pcs', NULL, 0, NULL),
  (40, 4, 'Router',      'TP-Link','WR-841N','equipment','TP-Link',      24, 25, 2, 'SEFRFWCW-SADE',  'SADE',1350.00,1600.00,'new', 'in_stock', 'pcs', NULL, 0, NULL)
ON CONFLICT (id) DO NOTHING;
SELECT setval('products_id_seq', (SELECT MAX(id) FROM products));

-- ── Internet Packages ─────────────────────────────────────────────────────────
INSERT INTO packages (id, name, price, description, is_active) VALUES
  (1, '10 Mbps',          500.00,  NULL,        true),
  (2, '15 Mbps',          525.00,  NULL,        true),
  (3, '15 Mbps (VAT Free)',500.00, 'VAT Free',  true),
  (4, '25 Mbps',          630.00,  NULL,        true),
  (5, '25 Mbps (VAT Free)',600.00, 'VAT Free',  true),
  (6, '40 Mbps',          840.00,  NULL,        true),
  (7, '40 Mbps (VAT Free)',800.00, 'VAT Free',  true),
  (8, '50 Mbps',         1050.00,  NULL,        true),
  (9, '50 Mbps (VAT Free)',1000.00,'VAT Free',  true)
ON CONFLICT (id) DO NOTHING;
SELECT setval('packages_id_seq', (SELECT MAX(id) FROM packages));
