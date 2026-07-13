-- Clients seed — idempotent (ON CONFLICT (id) DO NOTHING)
-- All 35 manually-entered client records.
-- Location FK columns are resolved by name so this works on any fresh DB
-- regardless of the auto-assigned location IDs.

DO $$
DECLARE
  dhaka_id        INT;
  lalbag_thana_id INT;
  cb_thana_id     INT;
  lalbag_zone_id  INT;
  cb_zone_id      INT;
  member_goli_id  INT;
  chak_circular_id INT;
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
  SELECT id INTO cb_zone_id      FROM locations WHERE name='Chak Bazar'           AND level='zone'     AND parent_id=cb_thana_id;
  SELECT id INTO member_goli_id  FROM locations WHERE name='Member Goli'          AND level='sub_zone' AND parent_id=lalbag_zone_id;
  SELECT id INTO chak_circular_id FROM locations WHERE name='Chak Circular'       AND level='sub_zone' AND parent_id=cb_zone_id;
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
     true, 'Khan Mohammad Mosjid opposite', '3rd Floor', NULL, 'Call before arriving',
     '2026-07-05 20:23:41.034283+00'),

    -- 2. Tanvir
    (2, 'Tanvir', '474', 'tanvir474', '40 Mbps (VAT Free)', 800.00,
     '8801710982858', 'Dhaka, Chak Bazar, Chadnighat', NULL,
     'Chadnighat', NULL, NULL,
     dhaka_id, cb_thana_id, chadnighat_id, NULL, NULL,
     '474', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 3. Raja
    (3, 'Raja', '525', 'raja525', '50 Mbps (VAT Free)', 1000.00,
     '8801796333957', 'Dhaka, Chak Bazar, Khajedewan, Khajeewan Sing Lane', NULL,
     'Khajedewan', 'Khajeewan Sing Lane', NULL,
     dhaka_id, cb_thana_id, khajedewan_id, sing_lane_id, NULL,
     '525', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 4. Sabbir
    (4, 'Sabbir', '2379', 'sabbir2379', '50 Mbps (VAT Free)', 1000.00,
     '8801795344893', 'Dhaka, Chak Bazar, Khajedewan, Khajeewan Sing Lane', NULL,
     'Khajedewan', 'Khajeewan Sing Lane', NULL,
     dhaka_id, cb_thana_id, khajedewan_id, sing_lane_id, NULL,
     '2379', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 5. Jony
    (5, 'Jony', '1569', 'jony1569', '25 Mbps (VAT Free)', 600.00,
     '8801817078484', 'Dhaka, Chak Bazar, Horonath Ghosh Road', NULL,
     'Horonath Ghosh Road', NULL, NULL,
     dhaka_id, cb_thana_id, horonath_id, NULL, NULL,
     '1569', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 6. Md Nayem Hossain
    (6, 'Md Nayem Hossain', '2391', 'nayem2391', '25 Mbps (VAT Free)', 600.00,
     '8801855272000', 'Dhaka, Chak Bazar, Khajedewan, Khajedewan 2nd Lane', NULL,
     'Khajedewan', 'Khajedewan 2nd Lane', NULL,
     dhaka_id, cb_thana_id, khajedewan_id, kh2nd_id, NULL,
     '2391', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 7. MD Toufik Ali
    (7, 'MD Toufik Ali', '1054', 'toufik1054', '25 Mbps', 630.00,
     '8801714243801', 'Dhaka, Chak Bazar, Horonath Ghosh Road', NULL,
     'Horonath Ghosh Road', NULL, NULL,
     dhaka_id, cb_thana_id, horonath_id, NULL, NULL,
     '1054', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 8. Nawshad
    (8, 'Nawshad', '2161', 'nawshad2161', '25 Mbps', 630.00,
     '8801777644491', 'Dhaka, Chak Bazar, Horonath Ghosh Road', NULL,
     'Horonath Ghosh Road', NULL, NULL,
     dhaka_id, cb_thana_id, horonath_id, NULL, NULL,
     '2161', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 9. Shuborna
    (9, 'Shuborna', '1567', 'shuborna1567', '10 Mbps', 500.00,
     '8801902984571', 'Dhaka, Chak Bazar, Khajedewan, Khajedewan 1st Lane', NULL,
     'Khajedewan', 'Khajedewan 1st Lane', NULL,
     dhaka_id, cb_thana_id, khajedewan_id, kh1st_id, NULL,
     '1567', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 10. Mahzee
    (10, 'Mahzee', '299', 'mahzee299', '15 Mbps', 525.00,
     '8801719415995', 'Dhaka, Chak Bazar, Khajedewan, Khajedewan 2nd Lane', NULL,
     'Khajedewan', 'Khajedewan 2nd Lane', NULL,
     dhaka_id, cb_thana_id, khajedewan_id, kh2nd_id, NULL,
     '299', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 11. Oni
    (11, 'Oni', '1616', 'oni1616', '10 Mbps', 500.00,
     '8801682910023', 'Dhaka, Chak Bazar, Khajedewan, Khajedewan 2nd Lane', NULL,
     'Khajedewan', 'Khajedewan 2nd Lane', NULL,
     dhaka_id, cb_thana_id, khajedewan_id, kh2nd_id, NULL,
     '1616', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 12. Mizan
    (12, 'Mizan', '86', 'mizan86', '10 Mbps', 500.00,
     '8801730053137', 'Dhaka, Chak Bazar, Khajedewan, Khajedewan 2nd Lane', NULL,
     'Khajedewan', 'Khajedewan 2nd Lane', NULL,
     dhaka_id, cb_thana_id, khajedewan_id, kh2nd_id, NULL,
     '86', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 13. Rafiq
    (13, 'Rafiq', '98', 'rafiq98', '25 Mbps (VAT Free)', 600.00,
     '8801918970222', '21 Harnath Ghose Road', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, horonath_id, NULL, NULL,
     '98', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 14. Kamal
    (14, 'Kamal', '2214', 'kamal2214', '25 Mbps (VAT Free)', 600.00,
     '8801717636117', '26/1 rahim box len, Fari goli', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, NULL, NULL, NULL,
     '2214', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 15. Mahabub
    (15, 'Mahabub', '2165', 'mahabub2165', '25 Mbps (VAT Free)', 600.00,
     '8801712673810', '38/3 Haji Rohim box lan 1st floor', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, NULL, NULL, NULL,
     '2165', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 16. Roni
    (16, 'Roni', '1190', 'roni1190', '50 Mbps (VAT Free)', 1000.00,
     '8801796333957', '3/1b khaje dewan singlane 3rd floor', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, khajedewan_id, sing_lane_id, NULL,
     '1190', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 17. Jafor
    (17, 'Jafor', '289', 'jafor289', '10 Mbps', 500.00,
     '8801684017690', '21 horonath Ghosh Road (2nd Floor)', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, horonath_id, NULL, NULL,
     '289', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 18. Arabian oil
    (18, 'Arabian oil', '1933', 'arabian1933', '25 Mbps (VAT Free)', 600.00,
     '8801894801568', '88 Horonath ghosh Road', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, horonath_id, NULL, NULL,
     '1933', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 19. Nobin
    (19, 'Nobin', '2259', 'nobin2259', '25 Mbps (VAT Free)', 600.00,
     '8801407049686', '12no Horonath Ghosh Road 6th Floor (Nobin Fashion House )', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, horonath_id, NULL, NULL,
     '2259', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 20. Nobin
    (20, 'Nobin', '428', 'nobin427', '25 Mbps (VAT Free)', 600.00,
     '8801995533445', '12 Horonath Ghosh road', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, horonath_id, NULL, NULL,
     '428', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 21. Alamin
    (21, 'Alamin', '1641', 'alamin1641', '25 Mbps (VAT Free)', 600.00,
     '8801718520827', '94/1 Horonath Ghosh road ground floor', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, horonath_id, NULL, NULL,
     '1641', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 22. Liton
    (22, 'Liton', '88', 'liton88', '15 Mbps (VAT Free)', 500.00,
     '8801846936922', '95 haranarh ghosh road ( 3rd floor)', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, horonath_id, NULL, NULL,
     '88', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 23. 1987
    (23, '1987', '1987', 'liton1987', '10 Mbps', 500.00,
     '8801812127466', '95 Haranath Ghosh Road( 5Th Floor)', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, horonath_id, NULL, NULL,
     '1987', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 24. Abdur Razzak
    (24, 'Abdur Razzak', '1404', 'razzak1404', '25 Mbps', 630.00,
     '8801869748686', '9/C  Haranat ghosh road  (Ground floor)', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, horonath_id, NULL, NULL,
     '1404', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 25. Razib
    (25, 'Razib', '1386', 'razib1386', '25 Mbps (VAT Free)', 600.00,
     '8801712835084', '56/1 K B rudro road  3th floor', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, chadnighat_id, NULL, NULL,
     '1386', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 26. Johir
    (26, 'Johir', '1451', 'johir1451', '10 Mbps', 500.00,
     '8801919665134', '10 no Gouro sundor ray lane ground floor', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, chadnighat_id, NULL, NULL,
     '1451', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 27. Abdullah
    (27, 'Abdullah', '2217', 'abdullah2217', '10 Mbps', 500.00,
     '8801914826712', '27/1 Hazi Rohim box Lane 1st Floor', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, NULL, NULL, NULL,
     '2217', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 28. Joynal
    (28, 'Joynal', '1618', 'joynal1618', '10 Mbps', 500.00,
     '8801846973702', 'Yaqub market 36 no dukan ground floor', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, cb_zone_id, chak_circular_id, NULL,
     '1618', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 29. Joynal
    (29, 'Joynal', '1058', 'joynal1058', '25 Mbps (VAT Free)', 600.00,
     '8801893447994', '9b  Horonath ghosh road, ground floor', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, horonath_id, NULL, NULL,
     '1058', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 30. Jubair Hosen
    (30, 'Jubair Hosen', '1403', 'rifat1403', '25 Mbps (VAT Free)', 600.00,
     '8801870299017', '95 no Horonath gosh road  (Ground floor)', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, horonath_id, NULL, NULL,
     '1403', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 31. Kadir
    (31, 'Kadir', '1102', 'kadir1102', '25 Mbps (VAT Free)', 600.00,
     '8801720212614', '17 Horonath Ghosh Road 1st Floor', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, horonath_id, NULL, NULL,
     '1102', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 32. Kader
    (32, 'Kader', '425', 'kadir425', '50 Mbps (VAT Free)', 1000.00,
     '8801720212614', '3 Gor-e Shundor ray lane', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, chadnighat_id, NULL, NULL,
     '425', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 33. Abdul Kader
    (33, 'Abdul Kader', '1304', 'kader1304', '25 Mbps (VAT Free)', 600.00,
     '8801720212614', '52 no gouro sundor ray lane ground floor', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, chadnighat_id, NULL, NULL,
     '1304', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 34. Abdul kader
    (34, 'Abdul kader', '1496', 'kader1496', '25 Mbps (VAT Free)', 600.00,
     '8801720212614', '69/1 Water Works Road Posta Ground Floor', NULL,
     NULL, NULL, NULL,
     dhaka_id, cb_thana_id, NULL, NULL, NULL,
     '1496', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW()),

    -- 35. Esquire
    (35, 'Esquire', '1584', 'esquire1584', '60 Mbps (VAT Free)', 1200.00,
     '88018000000000', '1no Dhakeshwary Road, Lalbagh Chorasta', NULL,
     NULL, NULL, NULL,
     dhaka_id, lalbag_thana_id, lalbag_zone_id, NULL, NULL,
     '1584', 'active', true,
     false, NULL, NULL, NULL, NULL,
     NOW())

  ON CONFLICT (id) DO NOTHING;

END $$;

-- Advance the sequence so future inserts don't collide with seeded IDs
SELECT setval('clients_id_seq', (SELECT MAX(id) FROM clients));
