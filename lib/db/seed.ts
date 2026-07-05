/**
 * Lumina Inventory Manager — Database Seed Script
 *
 * Inserts baseline categories, vendors, purchase entries, and products.
 * Idempotent: existing rows (matched by id) are left untouched.
 *
 * Usage:
 *   pnpm --filter @workspace/db seed
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import pg from "pg";

const { Client } = pg;

if (!process.env.DATABASE_URL) {
  console.error("❌  DATABASE_URL is not set.");
  process.exit(1);
}

const __dir = dirname(fileURLToPath(import.meta.url));
const sql = readFileSync(join(__dir, "seed.sql"), "utf-8");

const client = new Client({ connectionString: process.env.DATABASE_URL });

async function main() {
  await client.connect();
  console.log("🌱  Running seed…");
  try {
    await client.query(sql);
    console.log("✅  Seed complete.");
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("❌  Seed failed:", err.message);
  process.exit(1);
});
