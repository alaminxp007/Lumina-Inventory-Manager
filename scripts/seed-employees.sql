-- Default employee accounts seed (idempotent — skips existing emails)
-- Passwords: admin@isp.com & rafiq@isp.com → admin123 | sumon@isp.com → emp123
-- Hash = sha256(password + "isp_salt_2024")
INSERT INTO employees (name, phone, email, password_hash, role, status)
VALUES
  ('Super Admin',     '0000000000', 'admin@isp.com',  '2b1732369a24461c25f7c6f0f802c101fef046f372ed7823eba700f8bd5c7158', 'super_admin', 'active'),
  ('Rafiq Admin',     '0000000001', 'rafiq@isp.com',  '2b1732369a24461c25f7c6f0f802c101fef046f372ed7823eba700f8bd5c7158', 'admin',       'active'),
  ('SUmon Employee',  '0000000002', 'sumon@isp.com',  '94f0a80c391932b09fa1260ea84d0489cc7551826e1831e55593e71932d13c30', 'employee',    'active')
ON CONFLICT (email) DO NOTHING;
