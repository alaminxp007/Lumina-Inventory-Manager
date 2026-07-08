import { Router } from "express";
import { db } from "@workspace/db";
import { appSettingsTable } from "@workspace/db";
import { inArray } from "drizzle-orm";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import { randomBytes } from "crypto";
import fs from "fs";
import { requirePermission } from "../lib/permissions";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.join(__dirname, "../uploads");
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || ".png";
    cb(null, `logo_${randomBytes(6).toString("hex")}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 MB
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new Error("Only image files are allowed"));
  },
});

const router = Router();

const ALLOWED_KEYS = [
  "company_name",
  "logo_url",
  "telegram_bot_token",
  "telegram_chat_id",
  "telegram_enabled",
] as const;

type SettingKey = (typeof ALLOWED_KEYS)[number];

// GET /settings — return settings; sensitive keys only for those with settings edit access
router.get("/settings", async (req, res) => {
  const user = (req as any).user as { role: string; isSuperAdmin?: boolean; permissions?: Record<string, any> } | undefined;
  const isAdmin = !!user && (user.role === "super_admin" || !!user.permissions?.general?.edit);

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

  // Redact sensitive fields for non-admins
  if (!isAdmin) {
    delete result.telegram_bot_token;
    delete result.telegram_chat_id;
  }

  res.json(result);
});

// PUT /settings — upsert one or more settings
router.put("/settings", requirePermission("general", "edit"), async (req, res) => {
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

// POST /settings/logo/upload — upload a logo image, save URL to settings
router.post("/settings/logo/upload", requirePermission("general", "edit"), (req, res, next) => {
  upload.single("logo")(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || "Upload failed" });
    }
    next();
  });
}, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded" });
  }

  // Store as a root-relative path — works through Replit's /api proxy in all environments
  const relativeUrl = `/api/uploads/${req.file.filename}`;

  await db
    .insert(appSettingsTable)
    .values({ key: "logo_url", value: relativeUrl })
    .onConflictDoUpdate({ target: appSettingsTable.key, set: { value: relativeUrl } });

  res.json({ url: relativeUrl });
});

// POST /settings/telegram/test — send a test notification
router.post("/settings/telegram/test", requirePermission("general", "edit"), async (_req, res) => {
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
  try {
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
  } catch (e: any) {
    return res.status(502).json({ error: `Could not reach Telegram API: ${e?.message ?? "network error"}` });
  }
});

export default router;
