import { Router } from "express";
import { db } from "@workspace/db";
import { productCategoriesTable } from "@workspace/db";
import { eq, and, isNull } from "drizzle-orm";
import { requirePermission } from "../lib/permissions";

const router = Router();

function formatCategory(c: any) {
  return {
    id: c.id,
    name: c.name,
    productType: c.productType,
    parentId: c.parentId ?? null,
    warrantyMonths: c.warrantyMonths ?? 0,
    createdAt: c.createdAt?.toISOString(),
  };
}

function clampWarranty(v: any): number {
  const n = Number(v);
  return isNaN(n) ? 0 : Math.max(0, Math.min(n, 120));
}

router.get("/categories", requirePermission("categories", "view"), async (req, res) => {
  const { productType, parentId } = req.query;

  const conditions = [];
  if (productType) conditions.push(eq(productCategoriesTable.productType, productType as string));
  if (parentId === "null" || parentId === "") {
    conditions.push(isNull(productCategoriesTable.parentId));
  } else if (parentId) {
    conditions.push(eq(productCategoriesTable.parentId, Number(parentId)));
  }

  const rows = await db
    .select()
    .from(productCategoriesTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(productCategoriesTable.productType, productCategoriesTable.name);

  res.json(rows.map(formatCategory));
});

router.post("/categories", requirePermission("categories", "add"), async (req, res) => {
  const { name, productType, parentId, warrantyMonths } = req.body;
  if (!name || !productType) {
    return res.status(400).json({ error: "name and productType are required" });
  }

  const [cat] = await db
    .insert(productCategoriesTable)
    .values({
      name,
      productType,
      parentId: parentId ?? null,
      warrantyMonths: clampWarranty(warrantyMonths),
    })
    .returning();

  res.status(201).json(formatCategory(cat));
});

router.get("/categories/:id", requirePermission("categories", "view"), async (req, res) => {
  const id = Number(req.params.id);
  const [cat] = await db.select().from(productCategoriesTable).where(eq(productCategoriesTable.id, id));
  if (!cat) return res.status(404).json({ error: "Category not found" });
  res.json(formatCategory(cat));
});

router.patch("/categories/:id", requirePermission("categories", "edit"), async (req, res) => {
  const id = Number(req.params.id);
  const { name, productType, warrantyMonths } = req.body;
  const updates: Record<string, any> = {};
  if (name !== undefined) updates.name = name;
  if (productType !== undefined) updates.productType = productType;
  if (warrantyMonths !== undefined) updates.warrantyMonths = clampWarranty(warrantyMonths);

  const [cat] = await db
    .update(productCategoriesTable)
    .set(updates)
    .where(eq(productCategoriesTable.id, id))
    .returning();
  if (!cat) return res.status(404).json({ error: "Category not found" });
  res.json(formatCategory(cat));
});

router.delete("/categories/:id", requirePermission("categories", "delete"), async (req, res) => {
  const id = Number(req.params.id);
  await db.delete(productCategoriesTable).where(eq(productCategoriesTable.parentId, id));
  await db.delete(productCategoriesTable).where(eq(productCategoriesTable.id, id));
  res.status(204).send();
});

export default router;
