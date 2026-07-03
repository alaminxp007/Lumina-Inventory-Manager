import { Router } from "express";
import { db } from "@workspace/db";
import { appSettingsTable } from "@workspace/db";
import { inArray } from "drizzle-orm";

const router = Router();

const ALLOWED_KEYS = [
  "company_name",
  "logo_url",
  "telegram_bot_token",
  "telegram_chat_id",
  "telegram_enabled",
] as const;

type SettingKey = (typeof ALLOWED_KEYS)[number];

// GET /settings — return all settings as a flat object
router.get("/settings", async (_req, res) => {
  const rows = await db
    .select()
    .from(appSettingsTable)
    .where(inArray(appSettingsTable.key, [...ALLOWED_KEYS]));

  const result: Record<string, string | null> = {
    company_name: "Lumina",
    logo_url: null,
    telegram_bot_token: null,
    telegram_chat_id: null,
    telegram_enabled: "false",
  };
  for (const row of rows) {
    result[row.key] = row.value ?? null;
  }
  res.json(result);
});

// PUT /settings — upsert one or more settings
router.put("/settings", async (req, res) => {
  const body = req.body as Record<string, string>;
  const entries: { key: string; value: string }[] = [];

  for (const key of ALLOWED_KEYS) {
    if (key in body) {
      entries.push({ key, value: String(body[key] ?? "") });
    }
  }

  if (entries.length === 0) {
    return res.status(400).json({ error: "No valid settings keys provided" });
  }

  for (const entry of entries) {
    await db
      .insert(appSettingsTable)
      .values(entry)
      .onConflictDoUpdate({ target: appSettingsTable.key, set: { value: entry.value } });
  }

  res.json({ ok: true });
});

// POST /settings/telegram/test — send a test notification
router.post("/settings/telegram/test", async (_req, res) => {
  const rows = await db
    .select()
    .from(appSettingsTable)
    .where(inArray(appSettingsTable.key, ["telegram_bot_token", "telegram_chat_id"]));

  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const token = map["telegram_bot_token"];
  const chatId = map["telegram_chat_id"];

  if (!token || !chatId) {
    return res.status(400).json({ error: "Telegram bot token and chat ID must be configured first" });
  }

  const text = "✅ Lumina Inventory — Telegram notifications are working!";
  const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text }),
  });

  if (!tgRes.ok) {
    const err = await tgRes.text();
    return res.status(502).json({ error: `Telegram API error: ${err}` });
  }

  res.json({ ok: true });
});

export default router;
