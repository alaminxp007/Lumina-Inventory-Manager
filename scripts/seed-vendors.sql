-- Vendors seed — idempotent (ON CONFLICT (id) DO NOTHING)

INSERT INTO vendors (id, name, phone, email, address, company_name) VALUES
  (1, 'Fans Technology', '01904325180', 'alaminxp007@gmail.com', '55 Elephant Road, Dhaka, Bangladesh', 'Fans Technology'),
  (2, 'RH Computer',     '01904325180', 'alaminxp007@gmail.com', '88 Elephant Road, Dhaka, Bangladesh', 'RH Computer')
ON CONFLICT (id) DO NOTHING;

SELECT setval('vendors_id_seq', (SELECT MAX(id) FROM vendors));
