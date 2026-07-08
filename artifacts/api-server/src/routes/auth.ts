import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, employeesTable, rolesTable } from "@workspace/db";
import type { RolePermissions } from "@workspace/db";
import { eq } from "drizzle-orm";
import crypto from "crypto";
import { logger } from "../lib/logger";

const router = Router();

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "isp_salt_2024").digest("hex");
}

const TOKEN_SECRET = process.env.SESSION_SECRET;
if (!TOKEN_SECRET) {
  throw new Error("SESSION_SECRET environment variable is required");
}

function generateToken(userId: number, role: string): string {
  const payload = JSON.stringify({ userId, role, exp: Date.now() + 86400000 * 7 });
  const encoded = Buffer.from(payload).toString("base64");
  const sig = crypto.createHmac("sha256", TOKEN_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyToken(token: string): { userId: number; role: string } | null {
  try {
    const dotIdx = token.lastIndexOf(".");
    if (dotIdx === -1) return null;
    const encoded = token.slice(0, dotIdx);
    const sig = token.slice(dotIdx + 1);
    const expected = crypto.createHmac("sha256", TOKEN_SECRET).update(encoded).digest("base64url");
    // Constant-time comparison to prevent timing attacks
    if (sig.length !== expected.length) return null;
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
    const payload = JSON.parse(Buffer.from(encoded, "base64").toString("utf-8"));
    if (payload.exp < Date.now()) return null;
    return { userId: payload.userId, role: payload.role };
  } catch {
    return null;
  }
}

/** Loads the current permission context for an employee (fresh on every request,
 *  so role/permission edits take effect immediately without re-login). */
export async function loadUserContext(userId: number) {
  const [employee] = await db
    .select()
    .from(employeesTable)
    .where(eq(employeesTable.id, userId))
    .limit(1);
  if (!employee || employee.status !== "active") return null;

  const isSuperAdmin = employee.role === "super_admin";
  let permissions: RolePermissions = {};
  let roleName: string | null = null;

  if (!isSuperAdmin && employee.roleId != null) {
    const [role] = await db.select().from(rolesTable).where(eq(rolesTable.id, employee.roleId)).limit(1);
    if (role) {
      permissions = (role.permissions as RolePermissions) ?? {};
      roleName = role.name;
    }
  }

  return {
    userId: employee.id,
    id: employee.id,
    name: employee.name,
    email: employee.email,
    role: employee.role,
    roleId: employee.roleId,
    roleName,
    isSuperAdmin,
    permissions,
    status: employee.status,
    createdAt: employee.createdAt,
  };
}

function formatUserContext(ctx: NonNullable<Awaited<ReturnType<typeof loadUserContext>>>) {
  return {
    id: ctx.id,
    name: ctx.name,
    email: ctx.email,
    role: ctx.role,
    roleId: ctx.roleId,
    roleName: ctx.roleName,
    isSuperAdmin: ctx.isSuperAdmin,
    permissions: ctx.permissions,
    status: ctx.status,
    createdAt: ctx.createdAt?.toISOString(),
  };
}

router.post("/auth/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password required" });
  }

  const hash = hashPassword(password);

  // Check employees table first (the main user store for this app)
  const [employee] = await db
    .select()
    .from(employeesTable)
    .where(eq(employeesTable.email, email))
    .limit(1);

  if (employee && employee.passwordHash === hash && employee.status === "active") {
    const token = generateToken(employee.id, employee.role);
    const ctx = await loadUserContext(employee.id);
    return res.json({ token, user: ctx ? formatUserContext(ctx) : null });
  }

  // Fallback check users table
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email))
    .limit(1);

  if (user && user.passwordHash === hash && user.status === "active") {
    const token = generateToken(user.id, user.role);
    return res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        createdAt: user.createdAt?.toISOString(),
      },
    });
  }

  return res.status(401).json({ error: "Invalid credentials" });
});

router.get("/auth/me", async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Not authenticated" });
  }

  const token = authHeader.slice(7);
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }

  const ctx = await loadUserContext(payload.userId);
  if (!ctx) {
    return res.status(401).json({ error: "User not found" });
  }

  return res.json(formatUserContext(ctx));
});

/* ── PUT /auth/profile ─────────────────────────────────────── */
router.put("/auth/profile", async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Not authenticated" });
  }
  const token = authHeader.slice(7);
  const payload = verifyToken(token);
  if (!payload) return res.status(401).json({ error: "Invalid or expired token" });

  const { name, email, currentPassword, newPassword } = req.body as {
    name?: string; email?: string; currentPassword?: string; newPassword?: string;
  };

  const [emp] = await db.select().from(employeesTable)
    .where(eq(employeesTable.id, payload.userId)).limit(1);
  if (!emp) return res.status(404).json({ error: "User not found" });

  // Require currentPassword only when actually changing email or setting a new password
  const emailChanging = email?.trim() && email.trim().toLowerCase() !== emp.email;
  if (newPassword || emailChanging) {
    if (!currentPassword) {
      return res.status(400).json({ error: "Current password is required to change email or password" });
    }
    if (hashPassword(currentPassword) !== emp.passwordHash) {
      return res.status(400).json({ error: "Current password is incorrect" });
    }
  }

  const updates: Record<string, unknown> = {};
  if (name?.trim()) updates.name = name.trim();
  if (email?.trim()) updates.email = email.trim().toLowerCase();
  if (newPassword) updates.passwordHash = hashPassword(newPassword);

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: "Nothing to update" });
  }

  await db.update(employeesTable).set(updates).where(eq(employeesTable.id, payload.userId));

  const ctx = await loadUserContext(payload.userId);
  return res.json(ctx ? formatUserContext(ctx) : null);
});

router.post("/auth/logout", (_req, res) => {
  res.json({ success: true });
});

export { hashPassword };
export default router;
