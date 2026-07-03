-- Default products seed (idempotent — only inserts when purchase_entries table is empty)
DO $$
DECLARE
  v_fans_id   INT;
  v_rh_id     INT;
  v_entry1_id INT;
  v_entry2_id INT;
  -- equipment parent categories
  c_onu   INT;  c_xpon  INT;
  c_patch INT;  c_scsc  INT;
  c_tj    INT;  c_port2 INT;  c_port4 INT;
  -- fiber parent/sub categories
  c_fiber INT;  c_core2 INT;  c_core4 INT;
BEGIN
  IF (SELECT COUNT(*) FROM purchase_entries) > 0 THEN
    RETURN;
  END IF;

  -- Resolve vendor IDs by name (works regardless of serial sequence values)
  SELECT id INTO v_fans_id FROM vendors WHERE name = 'Fans Technology' LIMIT 1;
  SELECT id INTO v_rh_id   FROM vendors WHERE name = 'RH Computer'     LIMIT 1;

  -- Resolve category IDs by name
  SELECT id INTO c_onu   FROM product_categories WHERE name = 'ONU'        AND parent_id IS NULL LIMIT 1;
  SELECT id INTO c_xpon  FROM product_categories WHERE name = 'XPON'                             LIMIT 1;
  SELECT id INTO c_patch FROM product_categories WHERE name = 'Patch Cord' AND parent_id IS NULL LIMIT 1;
  SELECT id INTO c_scsc  FROM product_categories WHERE name = 'SC-SC'                            LIMIT 1;
  SELECT id INTO c_tj    FROM product_categories WHERE name = 'TJ'         AND parent_id IS NULL LIMIT 1;
  SELECT id INTO c_port2 FROM product_categories WHERE name = '2 Port'                           LIMIT 1;
  SELECT id INTO c_port4 FROM product_categories WHERE name = '4 Port'                           LIMIT 1;
  SELECT id INTO c_fiber FROM product_categories WHERE name = 'Fiber'      AND parent_id IS NULL LIMIT 1;
  SELECT id INTO c_core2 FROM product_categories WHERE name = '2 Core'                           LIMIT 1;
  SELECT id INTO c_core4 FROM product_categories WHERE name = '4 Core'                           LIMIT 1;

  -- Purchase entry INV-001 — Fans Technology
  INSERT INTO purchase_entries (invoice_number, purchase_date, vendor_id, added_by_id, notes)
    VALUES ('001', '2026-07-03', v_fans_id, NULL, 'Received from warehouse')
    RETURNING id INTO v_entry1_id;

  -- Purchase entry INV-002 — RH Computer
  INSERT INTO purchase_entries (invoice_number, purchase_date, vendor_id, added_by_id, notes)
    VALUES ('002', '2026-07-03', v_rh_id, NULL, 'Received from warehouse')
    RETURNING id INTO v_entry2_id;

  -- ── INV-001 products ────────────────────────────────────────────────────────

  -- TJ-4 Port × 4  (TV / 110)
  INSERT INTO products
    (purchase_entry_id, name, brand, model, category, sub_category, category_id, sub_category_id, vendor_id, purchase_price, sale_price, condition, status, unit, used_meters)
  VALUES
    (v_entry1_id, 'TJ-4 Port', 'TV', '110', 'equipment', '4 Port', c_tj, c_port4, v_fans_id, 50.00, 100.00, 'new', 'in_stock', 'pcs', 0),
    (v_entry1_id, 'TJ-4 Port', 'TV', '110', 'equipment', '4 Port', c_tj, c_port4, v_fans_id, 50.00, 100.00, 'new', 'in_stock', 'pcs', 0),
    (v_entry1_id, 'TJ-4 Port', 'TV', '110', 'equipment', '4 Port', c_tj, c_port4, v_fans_id, 50.00, 100.00, 'new', 'in_stock', 'pcs', 0),
    (v_entry1_id, 'TJ-4 Port', 'TV', '110', 'equipment', '4 Port', c_tj, c_port4, v_fans_id, 50.00, 100.00, 'new', 'in_stock', 'pcs', 0);

  -- TJ-2 Port × 4  (TV / 103)
  INSERT INTO products
    (purchase_entry_id, name, brand, model, category, sub_category, category_id, sub_category_id, vendor_id, purchase_price, sale_price, condition, status, unit, used_meters)
  VALUES
    (v_entry1_id, 'TJ-2 Port', 'TV', '103', 'equipment', '2 Port', c_tj, c_port2, v_fans_id, 25.00, 70.00, 'new', 'in_stock', 'pcs', 0),
    (v_entry1_id, 'TJ-2 Port', 'TV', '103', 'equipment', '2 Port', c_tj, c_port2, v_fans_id, 25.00, 70.00, 'new', 'in_stock', 'pcs', 0),
    (v_entry1_id, 'TJ-2 Port', 'TV', '103', 'equipment', '2 Port', c_tj, c_port2, v_fans_id, 25.00, 70.00, 'new', 'in_stock', 'pcs', 0),
    (v_entry1_id, 'TJ-2 Port', 'TV', '103', 'equipment', '2 Port', c_tj, c_port2, v_fans_id, 25.00, 70.00, 'new', 'in_stock', 'pcs', 0);

  -- Patch Cord × 4  (DBC / PSC-01)
  INSERT INTO products
    (purchase_entry_id, name, brand, model, category, sub_category, category_id, sub_category_id, vendor_id, purchase_price, sale_price, condition, status, unit, used_meters)
  VALUES
    (v_entry1_id, 'Patch Cord', 'DBC', 'PSC-01', 'equipment', 'SC-SC', c_patch, c_scsc, v_fans_id, 70.00, 150.00, 'new', 'in_stock', 'pcs', 0),
    (v_entry1_id, 'Patch Cord', 'DBC', 'PSC-01', 'equipment', 'SC-SC', c_patch, c_scsc, v_fans_id, 70.00, 150.00, 'new', 'in_stock', 'pcs', 0),
    (v_entry1_id, 'Patch Cord', 'DBC', 'PSC-01', 'equipment', 'SC-SC', c_patch, c_scsc, v_fans_id, 70.00, 150.00, 'new', 'in_stock', 'pcs', 0),
    (v_entry1_id, 'Patch Cord', 'DBC', 'PSC-01', 'equipment', 'SC-SC', c_patch, c_scsc, v_fans_id, 70.00, 150.00, 'new', 'in_stock', 'pcs', 0);

  -- ONU × 4  (DBC / XPON-01) — unique serial + MAC per unit
  INSERT INTO products
    (purchase_entry_id, name, brand, model, category, sub_category, category_id, sub_category_id, vendor_id, serial_number, mac_address, purchase_price, sale_price, condition, status, unit, used_meters)
  VALUES
    (v_entry1_id, 'ONU', 'DBC', 'XPON-01', 'equipment', 'XPON', c_onu, c_xpon, v_fans_id, 'EWRFDFWE-SFEW', 'SFEW', 750.00, 1000.00, 'new', 'in_stock', 'pcs', 0),
    (v_entry1_id, 'ONU', 'DBC', 'XPON-01', 'equipment', 'XPON', c_onu, c_xpon, v_fans_id, 'EWRFDFWE-EGTF', 'EGTF', 750.00, 1000.00, 'new', 'in_stock', 'pcs', 0),
    (v_entry1_id, 'ONU', 'DBC', 'XPON-01', 'equipment', 'XPON', c_onu, c_xpon, v_fans_id, 'EWRFDFWE-YTRE', 'YTRE', 750.00, 1000.00, 'new', 'in_stock', 'pcs', 0),
    (v_entry1_id, 'ONU', 'DBC', 'XPON-01', 'equipment', 'XPON', c_onu, c_xpon, v_fans_id, 'EWRFDFWE-W34R', 'W34R', 750.00, 1000.00, 'new', 'in_stock', 'pcs', 0);

  -- ── INV-002 products ────────────────────────────────────────────────────────

  -- Fiber-4 Core  (Usha Martin / G-7788, 500 m drum)
  INSERT INTO products
    (purchase_entry_id, name, brand, model, category, sub_category, category_id, sub_category_id, vendor_id, purchase_price, sale_price, condition, status, unit, length_meters, used_meters)
  VALUES
    (v_entry2_id, 'Fiber-4 Core', 'Usha Martin', 'G-7788', 'fiber', '4 Core', c_fiber, c_core4, v_rh_id, 10000.00, 13000.00, 'new', 'in_stock', 'meter', 500.00, 0.00);

  -- Fiber-2 Core  (Usha Martin / H-4455, 500 m drum)
  INSERT INTO products
    (purchase_entry_id, name, brand, model, category, sub_category, category_id, sub_category_id, vendor_id, purchase_price, sale_price, condition, status, unit, length_meters, used_meters)
  VALUES
    (v_entry2_id, 'Fiber-2 Core', 'Usha Martin', 'H-4455', 'fiber', '2 Core', c_fiber, c_core2, v_rh_id, 8000.00, 10000.00, 'new', 'in_stock', 'meter', 500.00, 0.00);

END $$;
