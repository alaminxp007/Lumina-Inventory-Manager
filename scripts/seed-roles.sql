-- Seed default custom roles (Admin/Employee/Viewer) and backfill legacy
-- employees.role -> employees.role_id so existing accounts keep working
-- under the new granular permission system. super_admin keeps role_id NULL
-- and always bypasses permission checks.

INSERT INTO roles (name, description, permissions)
VALUES (
  'Admin',
  'Broad operational access to day-to-day modules; cannot manage employees or roles.',
  '{
    "dashboard":   {"view": true},
    "inventory":   {"view": true, "add": true, "edit": true, "delete": true, "print": true},
    "assignments": {"view": true, "add": true, "edit": true, "delete": true, "print": true},
    "payments":    {"view": true, "add": true, "edit": true, "delete": true, "print": true},
    "clients":     {"view": true, "add": true, "edit": true, "delete": true, "print": true},
    "agents":      {"view": true, "add": true, "edit": true, "delete": true, "print": true},
    "reports":     {"view": true, "print": true},
    "vendors":     {"view": true, "add": true, "edit": true, "delete": true},
    "categories":  {"view": true, "add": true, "edit": true, "delete": true},
    "general":     {"view": true, "edit": true},
    "team":        {"view": true},
    "roles":       {}
  }'::jsonb
)
ON CONFLICT (name) DO NOTHING;

INSERT INTO roles (name, description, permissions)
VALUES (
  'Employee',
  'Front-line staff access for daily operations; no delete rights, no employee/role management.',
  '{
    "dashboard":   {"view": true},
    "inventory":   {"view": true, "add": true, "edit": true, "print": true},
    "assignments": {"view": true, "add": true, "edit": true, "print": true},
    "payments":    {"view": true, "add": true, "print": true},
    "clients":     {"view": true, "add": true, "edit": true, "print": true},
    "agents":      {"view": true},
    "reports":     {"view": true, "print": true},
    "vendors":     {"view": true},
    "categories":  {"view": true},
    "general":     {},
    "team":        {},
    "roles":       {}
  }'::jsonb
)
ON CONFLICT (name) DO NOTHING;

INSERT INTO roles (name, description, permissions)
VALUES (
  'Viewer',
  'Read-only access across operational modules.',
  '{
    "dashboard":   {"view": true},
    "inventory":   {"view": true},
    "assignments": {"view": true},
    "payments":    {"view": true},
    "clients":     {"view": true},
    "agents":      {"view": true},
    "reports":     {"view": true},
    "vendors":     {"view": true},
    "categories":  {"view": true},
    "general":     {},
    "team":        {},
    "roles":       {}
  }'::jsonb
)
ON CONFLICT (name) DO NOTHING;

-- Backfill existing employees: legacy role text -> matching custom role.
UPDATE employees SET role_id = (SELECT id FROM roles WHERE name = 'Admin')
WHERE role = 'admin' AND role_id IS NULL;

UPDATE employees SET role_id = (SELECT id FROM roles WHERE name = 'Employee')
WHERE role = 'employee' AND role_id IS NULL;

UPDATE employees SET role_id = (SELECT id FROM roles WHERE name = 'Viewer')
WHERE role = 'viewer' AND role_id IS NULL;
