import { Router } from "express";
import { db } from "@workspace/db";
import { packagesTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { requirePermission } from "../lib/permissions";

const router = Router();

function fmt(p: any) {
  return {
    id: p.id,
    name: p.name,
    price: p.price != null ? Number(p.price) : 0,
    description: p.description ?? null,
    isActive: p.isActive,
    createdAt: p.createdAt?.toISOString(),
  };
}

// GET /packages — list all packages (active only unless ?all=true)
router.get("/packages", async (req, res) => {
  const showAll = req.query.all === "true";
  const rows = await db
    .select()
    .from(packagesTable)
    .where(showAll ? eq(packagesTable.id, packagesTable.id) : eq(packagesTable.isActive, true))
    .orderBy(asc(packagesTable.name));
  res.json(rows.map(fmt));
});

// POST /packages — create
router.post("/packages", requirePermission("general", "edit"), async (req, res) => {
  const { name, price, description, isActive } = req.body;
  if (!name || price == null) {
    return res.status(400).json({ error: "name and price are required" });
  }
  const [row] = await db
    .insert(packagesTable)
    .values({ name, price: String(price), description: description || null, isActive: isActive !== false })
    .returning();
  res.status(201).json(fmt(row));
});

// PATCH /packages/:id — update
router.patch("/packages/:id", requirePermission("general", "edit"), async (req, res) => {
  const id = Number(req.params.id);
  const { name, price, description, isActive } = req.body;
  const updates: Record<string, any> = {};
  if (name !== undefined) updates.name = name;
  if (price !== undefined) updates.price = String(price);
  if (description !== undefined) updates.description = description || null;
  if (isActive !== undefined) updates.isActive = isActive;

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: "No fields to update" });
  }
  const [row] = await db.update(packagesTable).set(updates).where(eq(packagesTable.id, id)).returning();
  if (!row) return res.status(404).json({ error: "Package not found" });
  res.json(fmt(row));
});

// DELETE /packages/:id — delete
router.delete("/packages/:id", requirePermission("general", "edit"), async (req, res) => {
  const id = Number(req.params.id);
  const [row] = await db.delete(packagesTable).where(eq(packagesTable.id, id)).returning();
  if (!row) return res.status(404).json({ error: "Package not found" });
  res.json({ ok: true });
});

export default router;
