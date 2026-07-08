---
name: ISP Inventory - Port 8080 detection
description: How to make Replit detect port 8080 for the API Server workflow, and the managed artifact workflow conflict.
---

## The fix

Two things are both required for Replit to detect port 8080:

1. **Express must bind `0.0.0.0`** — `app.listen(port, "0.0.0.0", cb)` in `artifacts/api-server/src/index.ts`. Without the explicit host, Node binds to `::` (IPv6) which Replit's health check doesn't see.

2. **`[[ports]]` entry in `.replit`** — must have `localPort = 8080 / externalPort = 8080`. Without this, Replit doesn't route/detect the port even if it's open.

**Why:** Both are required together. Either one alone is not enough.

## .replit ordering matters

`configureWorkflow()` callback drops the `[[ports]]` entry for 8080 every time it's called. Always use `verifyAndReplaceDotReplit` to write `.replit` when port mappings are involved. Also: `[workflows.workflow.metadata]` must come AFTER `[[workflows.workflow.tasks]]`, not before — otherwise Replit may not parse the workflow correctly.

## Managed artifact workflow conflict

`artifacts/api-server: API Server` is a managed workflow that cannot be removed. It runs `pnpm run dev` and also tries to bind port 8080. It will fail with `EADDRINUSE` if the custom "API Server" workflow starts first — this is expected and harmless. The custom "API Server" workflow (using `scripts/start-api.sh`) wins the race and the managed one loses.

## Auto-setup on fresh import

`scripts/start-api.sh` handles first-run automatically:
- Builds API dist if missing (dist/ is gitignored)
- Pushes DB schema + seeds all tables if employees table is empty
- Then starts the server with `exec node --enable-source-maps dist/index.mjs`

Workflow command: `PORT=8080 bash scripts/start-api.sh`

**Why:** After GitHub import, there's no easy shell access before workflows start — everything must be self-contained in the workflow itself.

## Frontend workflow waitForPort must match Vite's actual port

The isp-inventory frontend workflow sets `PORT=5000` but if `.replit`'s `waitForPort` for that workflow is left at a stale value (e.g. 3000), Replit times out waiting on the wrong port even though Vite boots fine on 5000. Always keep `waitForPort` equal to the `PORT` env var passed to the dev command. Also: after a fresh GitHub import, `node_modules` is typically absent (gitignored) — run `pnpm install` at the workspace root before restarting workflows, or both the API and frontend workflows fail with `MODULE_NOT_FOUND` / `vite: not found`.
