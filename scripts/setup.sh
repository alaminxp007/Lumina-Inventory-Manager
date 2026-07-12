#!/bin/bash
# Run this once after a fresh GitHub import to Replit.
# It installs dependencies, pushes the DB schema, and seeds initial data.
set -e

SCRIPTS_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "📦 Installing dependencies..."
pnpm install --frozen-lockfile

echo "🔨 Building API server..."
pnpm --filter @workspace/api-server run build

echo "🗄️  Pushing database schema..."
pnpm --filter @workspace/db run push

echo "🌱 Seeding categories..."
psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-categories.sql"

echo "🌱 Seeding employees (default accounts)..."
psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-employees.sql"

echo "🌱 Seeding roles & permissions..."
psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-roles.sql"

echo "🌱 Seeding vendors..."
psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-vendors.sql"

echo "🌱 Seeding products & purchase entries..."
psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-products.sql"

echo "🌱 Seeding locations..."
psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-locations.sql"

echo "🌱 Seeding clients..."
psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-clients.sql"

echo "🌱 Seeding assignments (+ product status sync)..."
psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-assignments.sql"

echo "🌱 Seeding agents..."
psql "$DATABASE_URL" -f "$SCRIPTS_DIR/seed-agents.sql"

echo ""
echo "✅ Setup complete! Workflows will start automatically."
echo ""
echo "Default credentials:"
echo "  Super Admin : admin@isp.com  / admin123"
echo "  Admin       : rafiq@isp.com  / admin123"
echo "  Employee    : sumon@isp.com  / emp123"
