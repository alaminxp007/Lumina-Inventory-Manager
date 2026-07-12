/**
 * Billing auto-generation
 * Called once on server startup to ensure current month's bills exist
 * for all active clients. Also sets up a daily interval check.
 */
import { autoGenerateBills } from "../routes/bills";
import { logger } from "./logger";

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

async function runGeneration() {
  const month = currentMonth();
  try {
    const generated = await autoGenerateBills(month);
    if (generated > 0) {
      logger.info({ month, generated }, "Auto-generated monthly bills");
    }
  } catch (err) {
    logger.error({ err }, "Failed to auto-generate bills");
  }
}

export function startBillingCron() {
  // Run immediately on startup
  runGeneration();

  // Check every 6 hours — on the first check of a new month it will generate bills
  setInterval(runGeneration, 6 * 60 * 60 * 1000);
}
