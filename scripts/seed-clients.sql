-- Clients seed — idempotent (ON CONFLICT (id) DO NOTHING)
-- All manually-entered client records.

INSERT INTO clients
  (id, name, phone, address, connection_id, status, is_company,
   client_code, pppoe_id, package, monthly_bill, email,
   zone, sub_zone, tj_box, created_at)
VALUES
  (1, 'Sojol Ahmed', '01904325180',
   '66 Lalbag Road, 3rd floor, Dhaka, Bangladesh',
   '001', 'active', true,
   '001', 'shojol001', '15 Mbps', 525.00, 'alaminxp007@gmail.com',
   'Lalbag', 'Nur Fatah Lane', 'Mim Community Center',
   '2026-07-05 20:23:41.034283+00')
ON CONFLICT (id) DO NOTHING;

SELECT setval('clients_id_seq', (SELECT MAX(id) FROM clients));
