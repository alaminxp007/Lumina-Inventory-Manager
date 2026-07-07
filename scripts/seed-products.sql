-- Purchase Entries + Products seed — idempotent (ON CONFLICT (id) DO NOTHING)
-- Requires vendors and categories to be seeded first.

-- ── Purchase Entries ─────────────────────────────────────────────────────────
INSERT INTO purchase_entries (id, invoice_number, purchase_date, vendor_id, added_by_id, notes) VALUES
  (1, '001', '2026-07-03', 1, 1, 'Received from warehouse'),
  (2, '002', '2026-07-03', 2, 1, 'Received from warehouse'),
  (3, '003', '2026-07-04', 2, 1, NULL),
  (4, '004', '2026-07-04', 2, 1, NULL)
ON CONFLICT (id) DO NOTHING;

SELECT setval('purchase_entries_id_seq', (SELECT MAX(id) FROM purchase_entries));

-- ── Products ─────────────────────────────────────────────────────────────────
-- INV-001 (Fans Technology) — TJ 4-Port ×4, TJ 2-Port ×4, Patch Cord ×4, ONU XPON ×4
INSERT INTO products
  (id, purchase_entry_id, name, brand, model,
   category, sub_category, category_id, sub_category_id, vendor_id,
   serial_number, mac_address,
   purchase_price, sale_price, condition, status, unit, length_meters, used_meters)
VALUES
  -- TJ-4 Port × 4
  (1,  1,'TJ-4 Port', 'TV','110',    'equipment','4 Port', 3,11,1, NULL,NULL,           50, 100,'new','in_stock','pcs',NULL,0),
  (2,  1,'TJ-4 Port', 'TV','110',    'equipment','4 Port', 3,11,1, NULL,NULL,           50, 100,'new','in_stock','pcs',NULL,0),
  (3,  1,'TJ-4 Port', 'TV','110',    'equipment','4 Port', 3,11,1, NULL,NULL,           50, 100,'new','in_stock','pcs',NULL,0),
  (4,  1,'TJ-4 Port', 'TV','110',    'equipment','4 Port', 3,11,1, NULL,NULL,           50, 100,'new','in_stock','pcs',NULL,0),
  -- TJ-2 Port × 4
  (5,  1,'TJ-2 Port', 'TV','103',    'equipment','2 Port', 3,10,1, NULL,NULL,           25,  70,'new','in_stock','pcs',NULL,0),
  (6,  1,'TJ-2 Port', 'TV','103',    'equipment','2 Port', 3,10,1, NULL,NULL,           25,  70,'new','in_stock','pcs',NULL,0),
  (7,  1,'TJ-2 Port', 'TV','103',    'equipment','2 Port', 3,10,1, NULL,NULL,           25,  70,'new','in_stock','pcs',NULL,0),
  (8,  1,'TJ-2 Port', 'TV','103',    'equipment','2 Port', 3,10,1, NULL,NULL,           25,  70,'new','in_stock','pcs',NULL,0),
  -- Patch Cord × 4
  (9,  1,'Patch Cord','DBC','PSC-01','equipment','SC-SC',  2, 9,1, NULL,NULL,           70, 150,'new','in_stock','pcs',NULL,0),
  (10, 1,'Patch Cord','DBC','PSC-01','equipment','SC-SC',  2, 9,1, NULL,NULL,           70, 150,'new','in_stock','pcs',NULL,0),
  (11, 1,'Patch Cord','DBC','PSC-01','equipment','SC-SC',  2, 9,1, NULL,NULL,           70, 150,'new','in_stock','pcs',NULL,0),
  (12, 1,'Patch Cord','DBC','PSC-01','equipment','SC-SC',  2, 9,1, NULL,NULL,           70, 150,'new','in_stock','pcs',NULL,0),
  -- ONU XPON × 4
  (13, 1,'ONU',       'DBC','XPON-01','equipment','XPON',  1, 7,1, 'EWRFDFWE-SFEW','SFEW',750,1000,'new','in_stock','pcs',NULL,0),
  (14, 1,'ONU',       'DBC','XPON-01','equipment','XPON',  1, 7,1, 'EWRFDFWE-EGTF','EGTF',750,1000,'new','in_stock','pcs',NULL,0),
  (15, 1,'ONU',       'DBC','XPON-01','equipment','XPON',  1, 7,1, 'EWRFDFWE-YTRE','YTRE',750,1000,'new','in_stock','pcs',NULL,0),
  (16, 1,'ONU',       'DBC','XPON-01','equipment','XPON',  1, 7,1, 'EWRFDFWE-W34R','W34R',750,1000,'new','in_stock','pcs',NULL,0),
  -- INV-002 (RH Computer) — Fiber drums
  (17, 2,'Fiber-4 Core','Usha Martin','G-7788','fiber','4 Core',4,13,2, NULL,NULL, 10000,13000,'new','in_stock','meter',500,  0),
  (18, 2,'Fiber-2 Core','Usha Martin','H-4455','fiber','2 Core',4,12,2, NULL,NULL,  8000,10000,'new','in_stock','meter',500,  0),
  -- INV-003 (RH Computer) — Cable Tie ×10, Switch-8P ×6, Splitter 1:2 ×4
  (19, 3,'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',22,23,2, NULL,NULL, 100,150,'new','in_stock','pcs',NULL,0),
  (20, 3,'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',22,23,2, NULL,NULL, 100,150,'new','in_stock','pcs',NULL,0),
  (21, 3,'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',22,23,2, NULL,NULL, 100,150,'new','in_stock','pcs',NULL,0),
  (22, 3,'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',22,23,2, NULL,NULL, 100,150,'new','in_stock','pcs',NULL,0),
  (23, 3,'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',22,23,2, NULL,NULL, 100,150,'new','in_stock','pcs',NULL,0),
  (24, 3,'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',22,23,2, NULL,NULL, 100,150,'new','in_stock','pcs',NULL,0),
  (25, 3,'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',22,23,2, NULL,NULL, 100,150,'new','in_stock','pcs',NULL,0),
  (26, 3,'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',22,23,2, NULL,NULL, 100,150,'new','in_stock','pcs',NULL,0),
  (27, 3,'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',22,23,2, NULL,NULL, 100,150,'new','in_stock','pcs',NULL,0),
  (28, 3,'Cable Tie- 10"','Kitty','CT-10','equipment','10" Cable Tie',22,23,2, NULL,NULL, 100,150,'new','in_stock','pcs',NULL,0),
  (29, 3,'Switch-8 Port','TP-Link','TL-S8P','equipment','8 Port Switch',17,18,2,'ESDRFEWR-EWWR','EWWR',1250,1500,'new','in_stock','pcs',NULL,0),
  (30, 3,'Switch-8 Port','TP-Link','TL-S8P','equipment','8 Port Switch',17,18,2,'ESDRFEWR-SWDW','SWDW',1250,1500,'new','in_stock','pcs',NULL,0),
  (31, 3,'Switch-8 Port','TP-Link','TL-S8P','equipment','8 Port Switch',17,18,2,'ESDRFEWR-WEDR','WEDR',1250,1500,'new','in_stock','pcs',NULL,0),
  (32, 3,'Switch-8 Port','TP-Link','TL-S8P','equipment','8 Port Switch',17,18,2,'ESDRFEWR-WER2','WER2',1250,1500,'new','in_stock','pcs',NULL,0),
  (33, 3,'Switch-8 Port','TP-Link','TL-S8P','equipment','8 Port Switch',17,18,2,'ESDRFEWR-WQER','WQER',1250,1500,'new','in_stock','pcs',NULL,0),
  (34, 3,'Switch-8 Port','TP-Link','TL-S8P','equipment','8 Port Switch',17,18,2,'ESDRFEWR-TYWW','TYWW',1250,1500,'new','in_stock','pcs',NULL,0),
  (35, 3,'Splitter-1:2','DBC','S-1:2','equipment','1:2 Splitter',14,15,2, NULL,NULL, 50,100,'new','in_stock','pcs',NULL,0),
  (36, 3,'Splitter-1:2','DBC','S-1:2','equipment','1:2 Splitter',14,15,2, NULL,NULL, 50,100,'new','in_stock','pcs',NULL,0),
  (37, 3,'Splitter-1:2','DBC','S-1:2','equipment','1:2 Splitter',14,15,2, NULL,NULL, 50,100,'new','in_stock','pcs',NULL,0),
  (38, 3,'Splitter-1:2','DBC','S-1:2','equipment','1:2 Splitter',14,15,2, NULL,NULL, 50,100,'new','in_stock','pcs',NULL,0),
  -- INV-004 (RH Computer) — Router × 2
  (39, 4,'Router','TP-Link','WR-841N','equipment','TP-Link',24,25,2,'SEFRFWCW-FGHR','FGHR',1350,1600,'new','in_stock','pcs',NULL,0),
  (40, 4,'Router','TP-Link','WR-841N','equipment','TP-Link',24,25,2,'SEFRFWCW-SADE','SADE',1350,1600,'new','in_stock','pcs',NULL,0)
ON CONFLICT (id) DO NOTHING;

SELECT setval('products_id_seq', (SELECT MAX(id) FROM products));
