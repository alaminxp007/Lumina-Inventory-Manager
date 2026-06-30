import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, employeesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import crypto from "crypto";
import { logger } from "../lib/logger";

const router = Router();

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "isp_salt_2024").digest("hex");
}

function generateToken(userId: number, role: string): string {
  const payload = JSON.stringify({ userId, role, exp: Date.now() + 86400000 * 7 });
  return Buffer.from(payload).toString("base64");
}

export function verifyToken(token: string): { userId: number; role: string } | null {
  try {
    const payload = JSON.parse(Buffer.from(token, "base64").toString("utf-8"));
    if (payload.exp < Date.now()) return null;
    return { userId: payload.userId, role: payload.role };
  } catch {
    return null;
  }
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
    return res.json({
      token,
      user: {
        id: employee.id,
        name: employee.name,
        email: employee.email,
        role: employee.role,
        status: employee.status,
        createdAt: employee.createdAt?.toISOString(),
      },
    });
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

  const [employee] = await db
    .select()
    .from(employeesTable)
    .where(eq(employeesTable.id, payload.userId))
    .limit(1);

  if (!employee) {
    return res.status(401).json({ error: "User not found" });
  }

  return res.json({
    id: employee.id,
    name: employee.name,
    email: employee.email,
    role: employee.role,
    status: employee.status,
    createdAt: employee.createdAt?.toISOString(),
  });
});

router.post("/auth/logout", (_req, res) => {
  res.json({ success: true });
});

export { hashPassword };
export default router;
