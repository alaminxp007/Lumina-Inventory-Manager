-- Agents seed — idempotent (ON CONFLICT (id) DO NOTHING)
-- Requires employees table to exist.
-- Toshin: external reseller, 10% commission

INSERT INTO agents (id, name, phone, email, type, employee_id, commission_type, commission_value, notes, status, created_at)
VALUES
  (2, 'Toshin', '01904325180', 'alaminxp007@gmail.com', 'external', NULL, 'percent', 10.00, 'Resaller', 'active', '2026-07-07 09:37:58.561991+00')
ON CONFLICT (id) DO NOTHING;

SELECT setval('agents_id_seq', (SELECT MAX(id) FROM agents));

-- Agent payment history
INSERT INTO agent_payments (id, agent_id, period, sales_amount, commission_amount, method, account_number, transaction_id, notes, paid_at, created_at)
VALUES
  (1, 2, '2026-07-07', 1600.00, 100.00, 'cash', NULL, NULL, NULL, '2026-07-07 09:40:28.034+00', '2026-07-07 09:40:28.035308+00')
ON CONFLICT (id) DO NOTHING;

SELECT setval('agent_payments_id_seq', (SELECT MAX(id) FROM agent_payments));
