import { Router } from "express";
import { db } from "@workspace/db";
import { rolesTable, employeesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireSuperAdmin, requirePermission } from "../lib/permissions";

const router = Router();

function formatRole(r: any) {
  return { ...r, permissions: r.permissions ?? {}, createdAt: r.createdAt?.toISOString() };
}

// Readable by anyone who can view the Team page (needed to assign/display roles).
// Mutations are always restricted to the hardcoded super_admin to prevent
// privilege escalation via a delegated "roles" permission.
router.get("/roles", requirePermission("team", "view"), async (_req, res) => {
  const roles = await db.select().from(rolesTable).orderBy(rolesTable.createdAt);
  res.json(roles.map(formatRole));
});

router.post("/roles", requireSuperAdmin, async (req, res) => {
  const { name, description, permissions } = req.body as {
    name?: string; description?: string | null; permissions?: Record<string, unknown>;
  };
  if (!name?.trim()) {
    return res.status(400).json({ error: "Role name is required" });
  }
  try {
    const [role] = await db
      .insert(rolesTable)
      .values({ name: name.trim(), description: description ?? null, permissions: (permissions as any) ?? {} })
      .returning();
    res.status(201).json(formatRole(role));
  } catch (e: any) {
    if (String(e?.message ?? "").includes("unique")) {
      return res.status(409).json({ error: "A role with this name already exists" });
    }
    throw e;
  }
});

router.patch("/roles/:id", requireSuperAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const [existing] = await db.select().from(rolesTable).where(eq(rolesTable.id, id)).limit(1);
  if (!existing) return res.status(404).json({ error: "Role not found" });

  const updates: Record<string, unknown> = {};
  if (req.body.name !== undefined) updates.name = String(req.body.name).trim();
  if (req.body.description !== undefined) updates.description = req.body.description;
  if (req.body.permissions !== undefined) updates.permissions = req.body.permissions;

  try {
    const [role] = await db.update(rolesTable).set(updates).where(eq(rolesTable.id, id)).returning();
    res.json(formatRole(role));
  } catch (e: any) {
    if (String(e?.message ?? "").includes("unique")) {
      return res.status(409).json({ error: "A role with this name already exists" });
    }
    throw e;
  }
});

router.delete("/roles/:id", requireSuperAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const [existing] = await db.select().from(rolesTable).where(eq(rolesTable.id, id)).limit(1);
  if (!existing) return res.status(404).json({ error: "Role not found" });

  const [inUse] = await db.select({ id: employeesTable.id }).from(employeesTable).where(eq(employeesTable.roleId, id)).limit(1);
  if (inUse) {
    return res.status(400).json({ error: "Cannot delete a role that is assigned to one or more employees" });
  }

  await db.delete(rolesTable).where(eq(rolesTable.id, id));
  res.status(204).send();
});

export default router;
