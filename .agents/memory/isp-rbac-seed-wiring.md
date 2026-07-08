---
name: ISP Inventory - RBAC seed wiring
description: A previously-written roles/permissions seed script existed on disk but was never called by the setup scripts, silently locking out all non-super-admin accounts.
---

## What happened

A prior session built the full Roles & Permissions system (schema, backend
enforcement, frontend UI) and even wrote `scripts/seed-roles.sql` (default
Admin/Employee/Viewer roles + legacy `employees.role` -> `employees.role_id`
backfill). But `scripts/setup.sh` and `scripts/start-api.sh` never called that
script. Since only `super_admin` bypasses permission checks, every other
seeded employee had `role_id = NULL` -> `permissions = {}` -> zero access to
any module, menu item, or route. The feature looked "done" by reading the
code, but was completely unusable end-to-end.

**Why this is easy to miss:** grepping for the feature's code (schema,
middleware, routes, UI) all looks complete and correct. The only way to catch
a wiring gap like this is to actually exercise the runtime path (log in as a
non-super-admin seeded user and check what they can see) or trace which
script/workflow actually invokes each seed file.

**How to apply:** When picking up unfinished/interrupted work on any
feature that depends on seed/setup data (RBAC, feature flags, tenant
defaults, etc.), don't just confirm the code exists — grep for where each
seed script is *actually invoked* (setup.sh, start scripts, workflow
commands) and verify it fires on a fresh import. Also test the runtime
behavior for a non-privileged/non-admin account, not just the admin path.

## Follow-up hardening

Also added a server-side invariant in the employees API: any non-super_admin
create/update must supply a valid, existing, positive-integer `roleId`, or
the request is rejected with 400. This prevents future regressions (e.g. a
UI bug, a manual API call, or a future migration) from silently producing
another zero-permission account.
