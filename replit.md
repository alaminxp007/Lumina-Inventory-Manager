# Lumina Inventory Manager

A full-stack ISP (Internet Service Provider) Inventory Management System for tracking hardware, clients, vendors, employees, and product assignments.

## Fresh import — agent prompt

GitHub থেকে import করার পর agent-কে এটুকু বললেই সব হয়ে যাবে:

```
Get this project running on Replit. The post-merge script already ran (pnpm install, db push, and all seeds: categories, employees, vendors, products, clients, assignments). Just start the API server workflow and the frontend workflow, verify both are running without errors, and take a screenshot to confirm the login page loads.
```

## Fresh GitHub Import — First-time Setup

After importing this repo to a new Replit account, run this **once** in the Shell:

```bash
bash scripts/setup.sh
```

This installs dependencies, pushes the DB schema, and seeds default accounts. After it finishes, start the workflows from the Run button.

## Run & Operate

- `PORT=8080 pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `PORT=5000 BASE_PATH=/ pnpm --filter @workspace/isp-inventory run dev` — run the frontend (Vite serves on port 5000)
- In practice, use the configured workflows — they inject the required env vars automatically.
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Default Credentials

- **Super Admin:** admin@isp.com / admin123
- **Admin:** rafiq@isp.com / admin123
- **Employee:** sumon@isp.com / emp123

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 (artifacts/api-server)
- Frontend: React + Vite + Tailwind CSS + shadcn/ui (artifacts/isp-inventory)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Auth: Token-based (SHA256 hash, base64 JWT-like token stored in localStorage)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI contract (source of truth)
- `lib/db/src/schema/` — Drizzle table definitions (users, vendors, products, clients, employees, assignments)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/isp-inventory/src/` — React frontend (pages, components, auth context)

## Architecture decisions

- Token-based auth: simple SHA256+salt hash stored in employees table; tokens are base64-encoded JSON with expiry. No external auth library.
- Employees table is the primary user store for login; users table is a secondary fallback.
- Product status auto-updates: assigning a product → sets status to "assigned"; returning an assignment → sets status to "in_stock".
- OpenAPI-first: all API contracts defined in openapi.yaml, React Query hooks auto-generated via Orval.
- Role-based UI: super_admin/admin can do CRUD; employee can create assignments; viewer is read-only.

## Product

- Vendor management (CRUD with company info)
- Product management: 2 categories (equipment/fiber), unique serial + MAC, status tracking (in_stock/assigned/sold/damaged)
- Client management with connection IDs and company flag
- Employee management with role-based access (super_admin/admin/employee/viewer)
- Product assignment system: assign products to clients via employees, paid/free sale type, auto return on client deactivation
- Dashboard: stats cards, monthly installs chart (paid vs free), recent assignments, product status breakdown
- Global search across products (by serial/MAC/name), clients, and employees

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Always re-run codegen after changing openapi.yaml: `pnpm --filter @workspace/api-spec run codegen`
- Push schema after changing lib/db/src/schema files: `pnpm --filter @workspace/db run push`
- Password hashing uses SHA256 + "isp_salt_2024" — same logic in auth.ts and employees.ts must stay in sync

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
