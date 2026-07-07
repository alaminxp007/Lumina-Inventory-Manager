-- Assignments seed — idempotent (ON CONFLICT (id) DO NOTHING)
-- Requires clients, employees, and products to be seeded first.
-- After inserting assignments, product statuses and fiber usage are updated.

INSERT INTO assignments
  (id, product_id, client_id,
   walkin_name, walkin_phone, walkin_address,
   employee_id, sale_type, amount,
   install_date, status,
   meters_assigned, warranty_months, warranty_expires_on,
   notes, created_at)
VALUES
  -- ── Walk-in: Abdullah (paid install) ────────────────────────────────────────
  (1,  12, NULL, 'Abdullah', '01904325180',
   '33 Lalbag Road, 4th floor, Dhaka, Bangladesh',
   3, 'paid', 150.00, '2026-07-05', 'active',
   NULL, 0, NULL, NULL, '2026-07-05 19:44:08.780991+00'),

  (2,  8,  NULL, 'Abdullah', '01904325180',
   '33 Lalbag Road, 4th floor, Dhaka, Bangladesh',
   3, 'paid', 70.00,  '2026-07-05', 'active',
   NULL, 0, NULL, NULL, '2026-07-05 19:44:08.780991+00'),

  (3,  16, NULL, 'Abdullah', '01904325180',
   '33 Lalbag Road, 4th floor, Dhaka, Bangladesh',
   3, 'paid', 1000.00, '2026-07-05', 'active',
   NULL, 12, '2027-07-05', NULL, '2026-07-05 19:44:08.780991+00'),

  (4,  18, NULL, 'Abdullah', '01904325180',
   '33 Lalbag Road, 4th floor, Dhaka, Bangladesh',
   3, 'paid', 1000.00, '2026-07-05', 'active',
   50.00, 0, NULL, NULL, '2026-07-05 19:44:08.780991+00'),

  -- ── Internal field assignments ───────────────────────────────────────────────
  (5,  1,  NULL, '[Internal] Field', NULL, NULL,
   2, 'free', NULL, '2026-07-05', 'active',
   NULL, 0, NULL, 'In our own network (field)', '2026-07-05 19:46:13.055239+00'),

  (6,  17, NULL, '[Internal] Field', NULL, NULL,
   2, 'free', NULL, '2026-07-05', 'active',
   70.00, 0, NULL, 'In our own network (field)', '2026-07-05 19:46:13.055239+00'),

  (7,  35, NULL, '[Internal] Field', NULL, NULL,
   2, 'free', NULL, '2026-07-05', 'active',
   NULL, 0, NULL, 'In our own network (field)', '2026-07-05 19:46:13.055239+00'),

  -- ── Client: Sojol Ahmed ──────────────────────────────────────────────────────
  (8,  6,  1, NULL, NULL, NULL,
   3, 'free', NULL, '2026-07-05', 'active',
   NULL, 0, NULL, NULL, '2026-07-05 20:27:07.099392+00'),

  (9,  10, 1, NULL, NULL, NULL,
   3, 'free', NULL, '2026-07-05', 'active',
   NULL, 0, NULL, NULL, '2026-07-05 20:27:07.099392+00'),

  (10, 13, 1, NULL, NULL, NULL,
   3, 'paid', 1000.00, '2026-07-05', 'active',
   NULL, 12, '2027-07-05', NULL, '2026-07-05 20:27:07.099392+00'),

  (11, 18, 1, NULL, NULL, NULL,
   3, 'free', NULL, '2026-07-05', 'active',
   45.00, 0, NULL, NULL, '2026-07-05 20:27:07.099392+00'),

  -- ── Client: Sojol Ahmed — Toshin (agent) referred Router ────────────────────
  (12, 39, 1, NULL, NULL, NULL,
   3, 'paid', 1600.00, '2026-07-07', 'active',
   NULL, 12, '2027-07-07', NULL, '2026-07-07 09:38:53.55996+00')

ON CONFLICT (id) DO NOTHING;

SELECT setval('assignments_id_seq', (SELECT MAX(id) FROM assignments));

-- ── Update product statuses to reflect active assignments ────────────────────
-- Equipment products that are now assigned
UPDATE products SET status = 'assigned'
WHERE id IN (1, 6, 8, 10, 12, 13, 16, 35, 39);

-- ── Update fiber/cable used meters ──────────────────────────────────────────
-- Fiber-4 Core (product 17): 70m used internally
UPDATE products SET used_meters = 70.00 WHERE id = 17;

-- Fiber-2 Core (product 18): 50m (Abdullah) + 45m (Sojol) = 95m total
UPDATE products SET used_meters = 95.00 WHERE id = 18;
