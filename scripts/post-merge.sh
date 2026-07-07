#!/bin/bash
set -e
SCRIPTS_DIR="$(dirname "$0")"

pnpm install --frozen-lockfile
pnpm --filter @workspace/api-server run build
pnpm --filter @workspace/db push
psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-categories.sql"
psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-employees.sql"
psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-vendors.sql"
psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-products.sql"
