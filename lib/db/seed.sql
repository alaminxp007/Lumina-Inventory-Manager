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
  (9, '50 Mbps (VAT Free)',1000.00,'VAT Free',  true),
  (10, '60 Mbps (VAT Free)',1200.00,'VAT Free', true),
  (11, '60 Mbps',        1260.00,  NULL,        true),
  (12, '75 Mbps',        1575.00,  NULL,        true),
  (13, '75 Mbps (VAT Free)',1500.00,'VAT Free', true)
ON CONFLICT (id) DO NOTHING;
SELECT setval('packages_id_seq', (SELECT MAX(id) FROM packages));

-- ── Locations (District > Thana > Zone > Sub-Zone > TJ/Box hierarchy) ─────────
INSERT INTO locations (id, name, level, parent_id) VALUES
  (1, 'Dhaka', 'district', NULL),
  (2, 'Lalbag', 'thana', 1),
  (3, 'Chak Bazar', 'thana', 1),
  (4, 'Lalbag', 'zone', 2),
  (5, 'Chak Bazar', 'zone', 3),
  (6, 'Chadnighat', 'zone', 3),
  (7, 'Khajedewan', 'zone', 3),
  (8, 'Horonath Ghosh Road', 'zone', 3),
  (9, 'Urdu Road', 'zone', 3),
  (10, 'Member Goli', 'sub_zone', 4),
  (11, 'Chak Circular', 'sub_zone', 5),
  (12, 'Khajeewan Sing Lane', 'sub_zone', 7),
  (13, 'Khajedewan 1st Lane', 'sub_zone', 7),
  (14, 'Khajedewan 2nd Lane', 'sub_zone', 7),
  (15, 'Primary School TJ/Box', 'tj_box', 10),
  (16, 'Bombay TJ', 'tj_box', 11),
  (17, 'Dhakeshwary Road', 'sub_zone', 4),
  (18, 'Fari Goli', 'zone', 3),
  (19, 'Hazi Rahim Box Lane', 'sub_zone', 18),
  (20, 'Gour-E Sundor Ray Lane', 'sub_zone', 6),
  (21, 'KB Roudro Road', 'sub_zone', 6)
ON CONFLICT (id) DO NOTHING;
SELECT setval('locations_id_seq', (SELECT MAX(id) FROM locations));

-- ── Clients (35 existing clients, exported from live data) ───────────────────
INSERT INTO clients (
  id, name, client_code, pppoe_id, package, monthly_bill, phone, address, email,
  zone, sub_zone, tj_box, district_id, thana_id, location_zone_id, location_sub_zone_id, tj_box_id,
  connection_id, status, is_company, is_cash_collection, collection_sequence, landmark, floor_flat,
  google_plus_code, collection_notes
) VALUES
  (1, 'Sojol Ahmed', '001', 'shojol001', '15 Mbps', 525.00, '01904325180', '66 Lalbag Road, 3rd floor, Dhaka, Bangladesh', 'alaminxp007@gmail.com', 'Lalbag', 'Nur Fatah Lane', 'Mim Community Center', 1, 2, 4, 10, 15, '001', 'active', TRUE, TRUE, NULL, 'Khan Mohammad Mosjid opposite', '3rd Floor', NULL, 'Call before arriving'),
  (2, 'Tanvir', '474', 'tanvir474', '40 Mbps (VAT Free)', 800.00, '8801710982858', 'Dhaka, Chak Bazar, Chadnighat', NULL, 'Chadnighat', NULL, NULL, 1, 3, 6, NULL, NULL, '474', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (3, 'Raja', '525', 'raja525', '50 Mbps (VAT Free)', 1000.00, '8801796333957', 'Dhaka, Chak Bazar, Khajedewan, Khajeewan Sing Lane', NULL, 'Khajedewan', 'Khajeewan Sing Lane', NULL, 1, 3, 7, 12, NULL, '525', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (4, 'Sabbir', '2379', 'sabbir2379', '50 Mbps (VAT Free)', 1000.00, '8801795344893', 'Dhaka, Chak Bazar, Khajedewan, Khajeewan Sing Lane', NULL, 'Khajedewan', 'Khajeewan Sing Lane', NULL, 1, 3, 7, 12, NULL, '2379', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (5, 'Jony', '1569', 'jony1569', '25 Mbps (VAT Free)', 600.00, '8801817078484', 'Dhaka, Chak Bazar, Horonath Ghosh Road', NULL, 'Horonath Ghosh Road', NULL, NULL, 1, 3, 8, NULL, NULL, '1569', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (6, 'Md Nayem Hossain', '2391', 'nayem2391', '25 Mbps (VAT Free)', 600.00, '8801855272000', 'Dhaka, Chak Bazar, Khajedewan, Khajedewan 2nd Lane', NULL, 'Khajedewan', 'Khajedewan 2nd Lane', NULL, 1, 3, 7, 14, NULL, '2391', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (7, 'MD Toufik Ali', '1054', 'toufik1054', '25 Mbps', 630.00, '8801714243801', 'Dhaka, Chak Bazar, Horonath Ghosh Road', NULL, 'Horonath Ghosh Road', NULL, NULL, 1, 3, 8, NULL, NULL, '1054', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (8, 'Nawshad', '2161', 'nawshad2161', '25 Mbps', 630.00, '8801777644491', 'Dhaka, Chak Bazar, Horonath Ghosh Road', NULL, 'Horonath Ghosh Road', NULL, NULL, 1, 3, 8, NULL, NULL, '2161', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (9, 'Shuborna', '1567', 'shuborna1567', '10 Mbps', 500.00, '8801902984571', 'Dhaka, Chak Bazar, Khajedewan, Khajedewan 1st Lane', NULL, 'Khajedewan', 'Khajedewan 1st Lane', NULL, 1, 3, 7, 13, NULL, '1567', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (10, 'Mahzee', '299', 'mahzee299', '15 Mbps', 525.00, '8801719415995', 'Dhaka, Chak Bazar, Khajedewan, Khajedewan 2nd Lane', NULL, 'Khajedewan', 'Khajedewan 2nd Lane', NULL, 1, 3, 7, 14, NULL, '299', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (11, 'Oni', '1616', 'oni1616', '10 Mbps', 500.00, '8801682910023', 'Dhaka, Chak Bazar, Khajedewan, Khajedewan 2nd Lane', NULL, 'Khajedewan', 'Khajedewan 2nd Lane', NULL, 1, 3, 7, 14, NULL, '1616', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (12, 'Mizan', '86', 'mizan86', '10 Mbps', 500.00, '8801730053137', 'Dhaka, Chak Bazar, Khajedewan, Khajedewan 2nd Lane', NULL, 'Khajedewan', 'Khajedewan 2nd Lane', NULL, 1, 3, 7, 14, NULL, '86', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (13, 'Rafiq', '98', 'rafiq98', '25 Mbps (VAT Free)', 600.00, '8801918970222', '21 Harnath Ghose Road', NULL, NULL, NULL, NULL, 1, 3, 8, NULL, NULL, '98', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (14, 'Kamal', '2214', 'kamal2214', '25 Mbps (VAT Free)', 600.00, '8801717636117', '26/1 rahim box len, Fari goli', NULL, NULL, NULL, NULL, 1, 3, NULL, NULL, NULL, '2214', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (15, 'Mahabub', '2165', 'mahabub2165', '25 Mbps (VAT Free)', 600.00, '8801712673810', '38/3 Haji Rohim box lan 1st floor', NULL, NULL, NULL, NULL, 1, 3, NULL, NULL, NULL, '2165', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (16, 'Roni', '1190', 'roni1190', '50 Mbps (VAT Free)', 1000.00, '8801796333957', '3/1b khaje dewan singlane 3rd floor', NULL, NULL, NULL, NULL, 1, 3, 7, 12, NULL, '1190', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (17, 'Jafor', '289', 'jafor289', '10 Mbps', 500.00, '8801684017690', '21 horonath Ghosh Road (2nd Floor)', NULL, NULL, NULL, NULL, 1, 3, 8, NULL, NULL, '289', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (18, 'Arabian oil', '1933', 'arabian1933', '25 Mbps (VAT Free)', 600.00, '8801894801568', '88 Horonath ghosh Road', NULL, NULL, NULL, NULL, 1, 3, 8, NULL, NULL, '1933', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (19, 'Nobin', '2259', 'nobin2259', '25 Mbps (VAT Free)', 600.00, '8801407049686', '12no Horonath Ghosh Road 6th Floor (Nobin Fashion House )', NULL, NULL, NULL, NULL, 1, 3, 8, NULL, NULL, '2259', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (20, 'Nobin', '428', 'nobin427', '25 Mbps (VAT Free)', 600.00, '8801995533445', '12 Horonath Ghosh road', NULL, NULL, NULL, NULL, 1, 3, 8, NULL, NULL, '428', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (21, 'Alamin', '1641', 'alamin1641', '25 Mbps (VAT Free)', 600.00, '8801718520827', '94/1 Horonath Ghosh road ground floor', NULL, NULL, NULL, NULL, 1, 3, 8, NULL, NULL, '1641', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (22, 'Liton', '88', 'liton88', '15 Mbps (VAT Free)', 500.00, '8801846936922', '95 haranarh ghosh road ( 3rd floor)', NULL, NULL, NULL, NULL, 1, 3, 8, NULL, NULL, '88', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (23, '1987', '1987', 'liton1987', '10 Mbps', 500.00, '8801812127466', '95 Haranath Ghosh Road( 5Th Floor)', NULL, NULL, NULL, NULL, 1, 3, 8, NULL, NULL, '1987', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (24, 'Abdur Razzak', '1404', 'razzak1404', '25 Mbps', 630.00, '8801869748686', '9/C  Haranat ghosh road  (Ground floor)', NULL, NULL, NULL, NULL, 1, 3, 8, NULL, NULL, '1404', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (25, 'Razib', '1386', 'razib1386', '25 Mbps (VAT Free)', 600.00, '8801712835084', '56/1 K B rudro road  3th floor', NULL, NULL, NULL, NULL, 1, 3, 6, NULL, NULL, '1386', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (26, 'Johir', '1451', 'johir1451', '10 Mbps', 500.00, '8801919665134', '10 no Gouro sundor ray lane ground floor', NULL, NULL, NULL, NULL, 1, 3, 6, NULL, NULL, '1451', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (27, 'Abdullah', '2217', 'abdullah2217', '10 Mbps', 500.00, '8801914826712', '27/1 Hazi Rohim box Lane 1st Floor', NULL, NULL, NULL, NULL, 1, 3, NULL, NULL, NULL, '2217', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (28, 'Joynal', '1618', 'joynal1618', '10 Mbps', 500.00, '8801846973702', 'Yaqub market 36 no dukan ground floor', NULL, NULL, NULL, NULL, 1, 3, 5, 11, NULL, '1618', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (29, 'Joynal', '1058', 'joynal1058', '25 Mbps (VAT Free)', 600.00, '8801893447994', '9b  Horonath ghosh road, ground floor', NULL, NULL, NULL, NULL, 1, 3, 8, NULL, NULL, '1058', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (30, 'Jubair Hosen', '1403', 'rifat1403', '25 Mbps (VAT Free)', 600.00, '8801870299017', '95 no Horonath gosh road  (Ground floor)', NULL, NULL, NULL, NULL, 1, 3, 8, NULL, NULL, '1403', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (31, 'Kadir', '1102', 'kadir1102', '25 Mbps (VAT Free)', 600.00, '8801720212614', '17 Horonath Ghosh Road 1st Floor', NULL, NULL, NULL, NULL, 1, 3, 8, NULL, NULL, '1102', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (32, 'Kader', '425', 'kadir425', '50 Mbps (VAT Free)', 1000.00, '8801720212614', '3 Gor-e Shundor ray lane', NULL, NULL, NULL, NULL, 1, 3, 6, NULL, NULL, '425', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (33, 'Abdul Kader', '1304', 'kader1304', '25 Mbps (VAT Free)', 600.00, '8801720212614', '52 no gouro sundor ray lane ground floor', NULL, NULL, NULL, NULL, 1, 3, 6, NULL, NULL, '1304', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (34, 'Abdul kader', '1496', 'kader1496', '25 Mbps (VAT Free)', 600.00, '8801720212614', '69/1 Water Works Road Posta Ground Floor', NULL, NULL, NULL, NULL, 1, 3, NULL, NULL, NULL, '1496', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL),
  (35, 'Esquire', '1584', 'esquire1584', '60 Mbps (VAT Free)', 1200.00, '88018000000000', '1no Dhakeshwary Road, Lalbagh Chorasta', NULL, NULL, NULL, NULL, 1, 2, 4, NULL, NULL, '1584', 'active', TRUE, FALSE, NULL, NULL, NULL, NULL, NULL)
ON CONFLICT (id) DO NOTHING;
SELECT setval('clients_id_seq', (SELECT MAX(id) FROM clients));
