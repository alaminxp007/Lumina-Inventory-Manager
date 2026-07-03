import { db } from "@workspace/db";
import { appSettingsTable } from "@workspace/db";
import { inArray } from "drizzle-orm";

export async function sendTelegramNotification(message: string): Promise<void> {
  try {
    const rows = await db
      .select()
      .from(appSettingsTable)
      .where(inArray(appSettingsTable.key, ["telegram_bot_token", "telegram_chat_id", "telegram_enabled"]));

    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    if (map["telegram_enabled"] !== "true") return;

    const token = map["telegram_bot_token"];
    const chatId = map["telegram_chat_id"];
    if (!token || !chatId) return;

    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: message, parse_mode: "HTML" }),
    });
  } catch {
    // Never throw — notifications are best-effort
  }
}
