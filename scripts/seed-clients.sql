-- Clients seed — idempotent (ON CONFLICT (id) DO NOTHING)
-- All manually-entered client records.
-- Location FK columns are resolved by name so this works on any fresh DB
-- regardless of the auto-assigned location IDs.

DO $$
DECLARE
  dhaka_id        INT;
  lalbag_thana_id INT;
  cb_thana_id     INT;
  lalbag_zone_id  INT;
  member_goli_id  INT;
  ps_tjbox_id     INT;
  chadnighat_id   INT;
  khajedewan_id   INT;
  horonath_id     INT;
  sing_lane_id    INT;
  kh1st_id        INT;
  kh2nd_id        INT;
BEGIN
  -- Resolve location IDs by name
  SELECT id INTO dhaka_id        FROM locations WHERE name='Dhaka'                 AND level='district';
  SELECT id INTO lalbag_thana_id FROM locations WHERE name='Lalbag'               AND level='thana'    AND parent_id=dhaka_id;
  SELECT id INTO cb_thana_id     FROM locations WHERE name='Chak Bazar'           AND level='thana'    AND parent_id=dhaka_id;
  SELECT id INTO lalbag_zone_id  FROM locations WHERE name='Lalbag'               AND level='zone'     AND parent_id=lalbag_thana_id;
  SELECT id INTO member_goli_id  FROM locations WHERE name='Member Goli'          AND level='sub_zone' AND parent_id=lalbag_zone_id;
  SELECT id INTO ps_tjbox_id     FROM locations WHERE name='Primary School TJ/Box' AND level='tj_box'  AND parent_id=member_goli_id;
  SELECT id INTO chadnighat_id   FROM locations WHERE name='Chadnighat'           AND level='zone'     AND parent_id=cb_thana_id;
  SELECT id INTO khajedewan_id   FROM locations WHERE name='Khajedewan'           AND level='zone'     AND parent_id=cb_thana_id;
  SELECT id INTO horonath_id     FROM locations WHERE name='Horonath Ghosh Road'  AND level='zone'     AND parent_id=cb_thana_id;
  SELECT id INTO sing_lane_id    FROM locations WHERE name='Khajeewan Sing Lane'  AND level='sub_zone' AND parent_id=khajedewan_id;
  SELECT id INTO kh1st_id        FROM locations WHERE name='Khajedewan 1st Lane'  AND level='sub_zone' AND parent_id=khajedewan_id;
  SELECT id INTO kh2nd_id        FROM locations WHERE name='Khajedewan 2nd Lane'  AND level='sub_zone' AND parent_id=khajedewan_id;

  -- ── Client rows ─────────────────────────────────────────────────────────────
  INSERT INTO clients
    (id, name, client_code, pppoe_id, package, monthly_bill,
     phone, address, email,
     zone, sub_zone, tj_box,
     district_id, thana_id, location_zone_id, location_sub_zone_id, tj_box_id,
     connection_id, status, is_company,
     is_cash_collection, landmark, floor_flat, google_plus_code, collection_notes,
     created_at)
  VALUES

    -- 1. Sojol Ahmed
    (1, 'Sojol Ahmed', '001', 'shojol001', '15 Mbps', 525.00,
     '01904325180', '66 Lalbag Road, 3rd floor, Dhaka, Bangladesh', 'alaminxp007@gmail.com',
     'Lalbag', 'Nur Fatah Lane', 'Mim Community Center',
     dhaka_id, lalbag_thana_id, lalbag_zone_id, member_goli_id, ps_tjbox_id,
     '001', 'active', true,
     true, 'Khan Mohammad Mosjid opposite', '3rd Floor', '', 'Call before arriving',
     '2026-07-05 20:23:41.034283+00'),

    -- 2. Tanvir
    (2, 'Tanvir', '474', 'tanvir474', '40 Mbps', NULL,
     '8801710982858', 'Dhaka, Chak Bazar, Chadnighat', NULL,
     'Chadnighat', NULL, NULL,
     dhaka_id, cb_thana_id, chadnighat_id, NULL, NULL,
     '474', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 3. Raja
    (3, 'Raja', '525', 'raja525', '50 Mbps (VAT Free)', NULL,
     '8801796333957', 'Dhaka, Chak Bazar, Khajedewan, Khajeewan Sing Lane', NULL,
     'Khajedewan', 'Khajeewan Sing Lane', NULL,
     dhaka_id, cb_thana_id, khajedewan_id, sing_lane_id, NULL,
     '525', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 4. Sabbir
    (4, 'Sabbir', '2379', 'sabbir2379', '50 Mbps (VAT Free)', NULL,
     '8801795344893', 'Dhaka, Chak Bazar, Khajedewan, Khajeewan Sing Lane', NULL,
     'Khajedewan', 'Khajeewan Sing Lane', NULL,
     dhaka_id, cb_thana_id, khajedewan_id, sing_lane_id, NULL,
     '2379', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 5. Jony
    (5, 'Jony', '1569', 'jony1569', '25 Mbps (VAT Free)', NULL,
     '8801817078484', 'Dhaka, Chak Bazar, Horonath Ghosh Road', NULL,
     'Horonath Ghosh Road', NULL, NULL,
     dhaka_id, cb_thana_id, horonath_id, NULL, NULL,
     '1569', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 6. Md Nayem Hossain
    (6, 'Md Nayem Hossain', '2391', 'nayem2391', '25 Mbps (VAT Free)', NULL,
     '8801855272000', 'Dhaka, Chak Bazar, Khajedewan, Khajedewan 2nd Lane', NULL,
     'Khajedewan', 'Khajedewan 2nd Lane', NULL,
     dhaka_id, cb_thana_id, khajedewan_id, kh2nd_id, NULL,
     '2391', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 7. MD Toufik Ali
    (7, 'MD Toufik Ali', '1054', 'toufik1054', '25 Mbps', NULL,
     '8801714243801', 'Dhaka, Chak Bazar, Horonath Ghosh Road', NULL,
     'Horonath Ghosh Road', NULL, NULL,
     dhaka_id, cb_thana_id, horonath_id, NULL, NULL,
     '1054', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 8. Nawshad
    (8, 'Nawshad', '2161', 'nawshad2161', '25 Mbps', NULL,
     '8801777644491', 'Dhaka, Chak Bazar, Horonath Ghosh Road', NULL,
     'Horonath Ghosh Road', NULL, NULL,
     dhaka_id, cb_thana_id, horonath_id, NULL, NULL,
     '2161', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 9. Shuborna
    (9, 'Shuborna', '1567', 'shuborna1567', '10 Mbps', NULL,
     '8801902984571', 'Dhaka, Chak Bazar, Khajedewan, Khajedewan 1st Lane', NULL,
     'Khajedewan', 'Khajedewan 1st Lane', NULL,
     dhaka_id, cb_thana_id, khajedewan_id, kh1st_id, NULL,
     '1567', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 10. Mahzee
    (10, 'Mahzee', '299', 'mahzee299', '15 Mbps', NULL,
     '8801719415995', 'Dhaka, Chak Bazar, Khajedewan, Khajedewan 2nd Lane', NULL,
     'Khajedewan', 'Khajedewan 2nd Lane', NULL,
     dhaka_id, cb_thana_id, khajedewan_id, kh2nd_id, NULL,
     '299', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 11. Oni
    (11, 'Oni', '1616', 'oni1616', '10 Mbps', NULL,
     '8801682910023', 'Dhaka, Chak Bazar, Khajedewan, Khajedewan 2nd Lane', NULL,
     'Khajedewan', 'Khajedewan 2nd Lane', NULL,
     dhaka_id, cb_thana_id, khajedewan_id, kh2nd_id, NULL,
     '1616', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 12. Mizan
    (12, 'Mizan', '86', 'mizan86', '10 Mbps', NULL,
     '8801730053137', 'Dhaka, Chak Bazar, Khajedewan, Khajedewan 2nd Lane', NULL,
     'Khajedewan', 'Khajedewan 2nd Lane', NULL,
     dhaka_id, cb_thana_id, khajedewan_id, kh2nd_id, NULL,
     '86', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW())

  ON CONFLICT (id) DO NOTHING;

END $$;

-- Advance the sequence so future inserts don't collide with seeded IDs
SELECT setval('clients_id_seq', (SELECT MAX(id) FROM clients));
