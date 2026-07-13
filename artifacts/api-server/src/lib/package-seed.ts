/**
 * Auto-seeds the packages table on server startup if it is empty.
 * This ensures a fresh GitHub clone gets the default packages
 * without requiring a manual `pnpm seed` step.
 */
import { db, packagesTable } from "@workspace/db";
import { sql } from "drizzle-orm";
import { logger } from "./logger";

const DEFAULT_PACKAGES = [
  { name: "10 Mbps",           price: "500.00",  description: null,       isActive: true },
  { name: "15 Mbps",           price: "525.00",  description: null,       isActive: true },
  { name: "15 Mbps (VAT Free)", price: "500.00", description: "VAT Free", isActive: true },
  { name: "25 Mbps",           price: "630.00",  description: null,       isActive: true },
  { name: "25 Mbps (VAT Free)", price: "600.00", description: "VAT Free", isActive: true },
  { name: "40 Mbps",           price: "840.00",  description: null,       isActive: true },
  { name: "40 Mbps (VAT Free)", price: "800.00", description: "VAT Free", isActive: true },
  { name: "50 Mbps",           price: "1050.00", description: null,       isActive: true },
  { name: "50 Mbps (VAT Free)", price: "1000.00",description: "VAT Free", isActive: true },
  { name: "60 Mbps (VAT Free)", price: "1200.00",description: "VAT Free", isActive: true },
  { name: "60 Mbps",           price: "1260.00", description: null,       isActive: true },
  { name: "75 Mbps",           price: "1575.00", description: null,       isActive: true },
  { name: "75 Mbps (VAT Free)", price: "1500.00",description: "VAT Free", isActive: true },
];

export async function seedPackagesIfEmpty() {
  try {
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(packagesTable);

    if (count > 0) return; // Already has packages — skip

    await db.insert(packagesTable).values(DEFAULT_PACKAGES);
    logger.info({ count: DEFAULT_PACKAGES.length }, "Auto-seeded default packages");
  } catch (err) {
    logger.error({ err }, "Failed to auto-seed packages");
  }
}
