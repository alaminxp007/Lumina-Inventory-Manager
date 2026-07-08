import { Router } from "express";
import { db } from "@workspace/db";
import { employeesTable, rolesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import crypto from "crypto";
import { requirePermission } from "../lib/permissions";

const router = Router();

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "isp_salt_2024").digest("hex");
}

function formatEmployee(e: any, roleName?: string | null) {
  return {
    id: e.id,
    name: e.name,
    phone: e.phone,
    email: e.email,
    role: e.role,
    roleId: e.roleId,
    roleName: roleName ?? null,
    status: e.status,
    createdAt: e.createdAt?.toISOString(),
  };
}

async function attachRoleNames(employees: any[]) {
  const ids = [...new Set(employees.map((e) => e.roleId).filter((id): id is number => id != null))];
  const roleMap = new Map<number, string>();
  if (ids.length > 0) {
    const roles = await db.select().from(rolesTable);
    for (const r of roles) if (ids.includes(r.id)) roleMap.set(r.id, r.name);
  }
  return employees.map((e) => formatEmployee(e, e.roleId != null ? roleMap.get(e.roleId) ?? null : null));
}

// Granting or editing the super_admin role must always be restricted to an
// existing super_admin — this is the one privilege the permission system
// itself must never be able to delegate.
function blocksPrivilegeEscalation(req: any, targetCurrentRole?: string) {
  const wantsSuperAdmin = req.body?.role === "super_admin";
  const targetIsSuperAdmin = targetCurrentRole === "super_admin";
  return (wantsSuperAdmin || targetIsSuperAdmin) && req.user?.role !== "super_admin";
}

router.get("/employees", requirePermission("team", "view"), async (req, res) => {
  const { status } = req.query;
  const conditions = [];
  if (status) conditions.push(eq(employeesTable.status, status as string));

  const employees = await db
    .select()
    .from(employeesTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(employeesTable.createdAt);

  res.json(await attachRoleNames(employees));
});

router.post("/employees", requirePermission("team", "add"), async (req, res) => {
  const { name, phone, email, role, roleId, status, password } = req.body;
  if (blocksPrivilegeEscalation(req)) {
    return res.status(403).json({ error: "Only a super admin can grant super admin access" });
  }
  const passwordHash = hashPassword(password ?? "changeme123");
  const isSuperAdmin = role === "super_admin";
  const [employee] = await db
    .insert(employeesTable)
    .values({
      name, phone, email,
      role: role ?? "employee",
      roleId: isSuperAdmin ? null : (roleId ?? null),
      status: status ?? "active",
      passwordHash,
    })
    .returning();
  res.status(201).json(await attachRoleNames([employee]).then((r) => r[0]));
});

router.get("/employees/:id", requirePermission("team", "view"), async (req, res) => {
  const id = Number(req.params.id);
  const [employee] = await db.select().from(employeesTable).where(eq(employeesTable.id, id));
  if (!employee) return res.status(404).json({ error: "Employee not found" });
  res.json(await attachRoleNames([employee]).then((r) => r[0]));
});

router.patch("/employees/:id", requirePermission("team", "edit"), async (req, res) => {
  const id = Number(req.params.id);
  const [target] = await db.select().from(employeesTable).where(eq(employeesTable.id, id)).limit(1);
  if (!target) return res.status(404).json({ error: "Employee not found" });
  if (blocksPrivilegeEscalation(req, target.role)) {
    return res.status(403).json({ error: "Only a super admin can grant or modify super admin access" });
  }

  const updates: Record<string, any> = {};
  const allowed = ["name", "phone", "email", "role", "roleId", "status"];
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }
  if (updates.role === "super_admin") updates.roleId = null;
  if (req.body.password) {
    updates.passwordHash = hashPassword(req.body.password);
  }

  const [employee] = await db.update(employeesTable).set(updates).where(eq(employeesTable.id, id)).returning();
  if (!employee) return res.status(404).json({ error: "Employee not found" });
  res.json(await attachRoleNames([employee]).then((r) => r[0]));
});

router.delete("/employees/:id", requirePermission("team", "delete"), async (req, res) => {
  const id = Number(req.params.id);
  const [target] = await db.select().from(employeesTable).where(eq(employeesTable.id, id)).limit(1);
  if (target?.role === "super_admin" && req.user?.role !== "super_admin") {
    return res.status(403).json({ error: "Only a super admin can delete a super admin" });
  }
  await db.delete(employeesTable).where(eq(employeesTable.id, id));
  res.status(204).send();
});

export default router;
