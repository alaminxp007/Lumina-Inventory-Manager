-- Default product categories seed (idempotent — only inserts when table is empty)
DO $$
DECLARE
  cat_count  INT;
  onu_id     INT;
  patch_id   INT;
  tj_id      INT;
  fiber_id   INT;
BEGIN
  SELECT COUNT(*) INTO cat_count FROM product_categories;

  IF cat_count = 0 THEN
    INSERT INTO product_categories (name, product_type)
      VALUES ('ONU', 'equipment') RETURNING id INTO onu_id;
    INSERT INTO product_categories (name, product_type)
      VALUES ('Patch Cord', 'equipment') RETURNING id INTO patch_id;
    INSERT INTO product_categories (name, product_type)
      VALUES ('TJ', 'equipment') RETURNING id INTO tj_id;
    INSERT INTO product_categories (name, product_type)
      VALUES ('Fiber', 'fiber') RETURNING id INTO fiber_id;

    INSERT INTO product_categories (name, product_type, parent_id) VALUES
      ('EPON',  'equipment', onu_id),
      ('GPON',  'equipment', onu_id),
      ('XPON',  'equipment', onu_id),
      ('LC-LC', 'equipment', patch_id),
      ('SC-SC', 'equipment', patch_id),
      ('2 Port','equipment', tj_id),
      ('4 Port','equipment', tj_id),
      ('2 Core','fiber',     fiber_id),
      ('4 Core','fiber',     fiber_id);
  END IF;
END $$;
