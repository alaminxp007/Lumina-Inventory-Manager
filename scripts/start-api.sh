#!/bin/bash
# Wrapper used by the "API Server" workflow.
# On a fresh import (no built dist), it builds first.
# On subsequent restarts it skips the build and starts immediately.
set -e

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIST="$REPO_ROOT/artifacts/api-server/dist/index.mjs"

# ── Always build to pick up source changes ───────────────────────────────────
echo "⚙️  Building API server..."
pnpm --filter @workspace/api-server run build
echo "✅ Build complete."

# ── DB: push schema + seed if employees table is empty ───────────────────────
EMPLOYEE_COUNT=$(psql "$DATABASE_URL" -tAc "SELECT COUNT(*) FROM employees;" 2>/dev/null || echo "0")
if [ "$EMPLOYEE_COUNT" = "0" ]; then
  echo "🗄️  Database is empty — pushing schema and seeding data..."
  pnpm --filter @workspace/db run push
  SCRIPTS_DIR="$REPO_ROOT/scripts"
  psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-categories.sql"
  psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-employees.sql"
  psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-roles.sql"
  psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-vendors.sql"
  psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-products.sql"
  psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-locations.sql"
  psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-clients.sql"
  psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-assignments.sql"
  psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-agents.sql"
  echo "✅ Database ready."
fi

# ── Start ─────────────────────────────────────────────────────────────────────
export PORT=8080
exec node --enable-source-maps "$DIST"
