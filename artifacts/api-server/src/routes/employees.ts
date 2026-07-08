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
  const isSuperAdmin = role === "super_admin";
  // Every non-super-admin employee must have a valid custom role — otherwise
  // they silently end up with zero permissions (locked out of the whole app).
  let resolvedRoleId: number | null = null;
  if (!isSuperAdmin) {
    const n = Number(roleId);
    if (roleId == null || !Number.isInteger(n) || n <= 0) {
      return res.status(400).json({ error: "A role must be selected for this employee" });
    }
    const [existingRole] = await db.select().from(rolesTable).where(eq(rolesTable.id, n)).limit(1);
    if (!existingRole) {
      return res.status(400).json({ error: "Selected role does not exist" });
    }
    resolvedRoleId = n;
  }
  const passwordHash = hashPassword(password ?? "changeme123");
  const [employee] = await db
    .insert(employeesTable)
    .values({
      name, phone, email,
      role: role ?? "employee",
      roleId: resolvedRoleId,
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

  // Resolve what the employee's role/roleId will be after this update, and
  // make sure a non-super-admin never ends up with a null/invalid roleId —
  // that would silently lock them out of the whole app.
  const finalRole = updates.role ?? target.role;
  const finalRoleIdRaw = "roleId" in updates ? updates.roleId : target.roleId;
  if (finalRole !== "super_admin") {
    const n = Number(finalRoleIdRaw);
    if (finalRoleIdRaw == null || !Number.isInteger(n) || n <= 0) {
      return res.status(400).json({ error: "A role must be selected for this employee" });
    }
    const [existingRole] = await db.select().from(rolesTable).where(eq(rolesTable.id, n)).limit(1);
    if (!existingRole) {
      return res.status(400).json({ error: "Selected role does not exist" });
    }
    if ("roleId" in updates) updates.roleId = n;
  }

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
