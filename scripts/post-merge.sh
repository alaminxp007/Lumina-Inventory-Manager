#!/bin/bash
set -e
pnpm install --frozen-lockfile
pnpm --filter db push
psql "$DATABASE_URL" -f "$(dirname "$0")/seed-categories.sql"
