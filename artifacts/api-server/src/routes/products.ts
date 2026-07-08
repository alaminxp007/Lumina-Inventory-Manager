import { Router } from "express";
import { db } from "@workspace/db";
import { productsTable, vendorsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requirePermission } from "../lib/permissions";

const router = Router();

function formatProduct(p: any, vendor?: any) {
  return {
    id: p.id,
    purchaseEntryId: p.purchaseEntryId ?? null,
    name: p.name,
    brand: p.brand ?? null,
    model: p.model ?? null,
    category: p.category,
    subCategory: p.subCategory,
    categoryId: p.categoryId ?? null,
    subCategoryId: p.subCategoryId ?? null,
    condition: p.condition ?? "new",
    vendorId: p.vendorId,
    vendor: vendor ? { ...vendor, createdAt: vendor.createdAt?.toISOString() } : undefined,
    serialNumber: p.serialNumber,
    macAddress: p.macAddress,
    purchasePrice: Number(p.purchasePrice),
    salePrice: Number(p.salePrice),
    status: p.status,
    unit: p.unit ?? "pcs",
    meterStart: p.meterStart != null ? Number(p.meterStart) : null,
    meterEnd: p.meterEnd != null ? Number(p.meterEnd) : null,
    lengthMeters: p.lengthMeters != null ? Number(p.lengthMeters) : null,
    usedMeters: Number(p.usedMeters ?? 0),
    defaultAgentCommission: p.defaultAgentCommission != null ? Number(p.defaultAgentCommission) : null,
    notes: p.notes,
    createdAt: p.createdAt?.toISOString(),
  };
}

router.get("/products", requirePermission("inventory", "view"), async (req, res) => {
  const { category, subCategory, status, vendorId, condition } = req.query;

  const conditions = [];
  if (category) conditions.push(eq(productsTable.category, category as string));
  if (subCategory) conditions.push(eq(productsTable.subCategory, subCategory as string));
  if (status) conditions.push(eq(productsTable.status, status as string));
  if (vendorId) conditions.push(eq(productsTable.vendorId, Number(vendorId)));
  if (condition) conditions.push(eq(productsTable.condition, condition as string));

  const products = await db
    .select()
    .from(productsTable)
    .leftJoin(vendorsTable, eq(productsTable.vendorId, vendorsTable.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(productsTable.createdAt);

  const result = products.map((row) => formatProduct(row.products, row.vendors));
  res.json(result);
});

router.post("/products", requirePermission("inventory", "add"), async (req, res) => {
  const {
    name, category, subCategory, categoryId, subCategoryId,
    vendorId, serialNumber, macAddress,
    purchasePrice, salePrice, defaultAgentCommission, condition, unit, meterStart, meterEnd, lengthMeters, notes,
  } = req.body;

  // Auto-calculate lengthMeters from start/end if provided
  const resolvedLength = meterStart != null && meterEnd != null
    ? Math.abs(Number(meterEnd) - Number(meterStart))
    : (lengthMeters != null ? Number(lengthMeters) : null);

  const [product] = await db
    .insert(productsTable)
    .values({
      name,
      category,
      subCategory: subCategory ?? category,
      categoryId: categoryId ?? null,
      subCategoryId: subCategoryId ?? null,
      condition: condition ?? "new",
      vendorId: vendorId ?? null,
      serialNumber: serialNumber || null,
      macAddress: macAddress || null,
      purchasePrice: String(purchasePrice ?? 0),
      salePrice: String(salePrice ?? 0),
      defaultAgentCommission: defaultAgentCommission != null ? String(defaultAgentCommission) : null,
      unit: (unit === "meter" ? "meter" : "pcs") as "pcs" | "meter",
      meterStart: meterStart != null ? String(meterStart) : null,
      meterEnd: meterEnd != null ? String(meterEnd) : null,
      lengthMeters: resolvedLength != null ? String(resolvedLength) : null,
      notes: notes ?? null,
    })
    .returning();

  let vendor;
  if (product.vendorId) {
    const [v] = await db.select().from(vendorsTable).where(eq(vendorsTable.id, product.vendorId));
    vendor = v;
  }

  res.status(201).json(formatProduct(product, vendor));
});

// Bulk create — used when quantity > 1
router.post("/products/bulk", requirePermission("inventory", "add"), async (req, res) => {
  const { items } = req.body as {
    items: Array<{
      name: string; category: string; subCategory: string;
      categoryId?: number | null; subCategoryId?: number | null;
      condition?: string; vendorId?: number | null;
      serialNumber?: string | null; macAddress?: string | null;
      purchasePrice: number; salePrice: number; notes?: string | null;
    }>;
  };

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "items array is required" });
  }

  const rows = await db
    .insert(productsTable)
    .values(
      items.map((item) => ({
        name: item.name,
        category: item.category,
        subCategory: item.subCategory ?? item.category,
        categoryId: item.categoryId ?? null,
        subCategoryId: item.subCategoryId ?? null,
        condition: item.condition ?? "new",
        vendorId: item.vendorId ?? null,
        serialNumber: item.serialNumber || null,
        macAddress: item.macAddress || null,
        purchasePrice: String(item.purchasePrice ?? 0),
        salePrice: String(item.salePrice ?? 0),
        defaultAgentCommission: (item as any).defaultAgentCommission != null ? String((item as any).defaultAgentCommission) : null,
        notes: item.notes ?? null,
      }))
    )
    .returning();

  const vendorCache: Record<number, any> = {};
  const result = await Promise.all(
    rows.map(async (p) => {
      if (p.vendorId && !vendorCache[p.vendorId]) {
        const [v] = await db.select().from(vendorsTable).where(eq(vendorsTable.id, p.vendorId));
        vendorCache[p.vendorId] = v;
      }
      return formatProduct(p, p.vendorId ? vendorCache[p.vendorId] : undefined);
    })
  );

  res.status(201).json(result);
});

router.get("/products/:id", requirePermission("inventory", "view"), async (req, res) => {
  const id = Number(req.params.id);
  const rows = await db
    .select()
    .from(productsTable)
    .leftJoin(vendorsTable, eq(productsTable.vendorId, vendorsTable.id))
    .where(eq(productsTable.id, id));

  if (!rows.length) return res.status(404).json({ error: "Product not found" });
  const { products: p, vendors: v } = rows[0];
  res.json(formatProduct(p, v));
});

router.patch("/products/:id", requirePermission("inventory", "edit"), async (req, res) => {
  const id = Number(req.params.id);
  const updates: Record<string, any> = {};
  const allowed = [
    "name", "brand", "model", "category", "subCategory", "categoryId", "subCategoryId",
    "condition", "vendorId", "serialNumber", "macAddress",
    "purchasePrice", "salePrice", "defaultAgentCommission", "status", "unit", "meterStart", "meterEnd", "lengthMeters", "usedMeters", "notes",
  ];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      if (["purchasePrice", "salePrice", "defaultAgentCommission", "usedMeters", "meterStart", "meterEnd", "lengthMeters"].includes(key)) {
        updates[key] = req.body[key] != null ? String(req.body[key]) : null;
      } else {
        updates[key] = req.body[key];
      }
    }
  }
  // If meterStart/meterEnd were updated, recalculate lengthMeters
  if (updates.meterStart !== undefined || updates.meterEnd !== undefined) {
    const start = updates.meterStart ?? (await db.select({ v: productsTable.meterStart }).from(productsTable).where(eq(productsTable.id, id)).then(r => r[0]?.v));
    const end   = updates.meterEnd   ?? (await db.select({ v: productsTable.meterEnd   }).from(productsTable).where(eq(productsTable.id, id)).then(r => r[0]?.v));
    if (start != null && end != null) {
      updates.lengthMeters = String(Math.abs(Number(end) - Number(start)));
    }
  }

  const [product] = await db.update(productsTable).set(updates).where(eq(productsTable.id, id)).returning();
  if (!product) return res.status(404).json({ error: "Product not found" });

  let vendor;
  if (product.vendorId) {
    const [v] = await db.select().from(vendorsTable).where(eq(vendorsTable.id, product.vendorId));
    vendor = v;
  }

  res.json(formatProduct(product, vendor));
});

router.delete("/products/:id", requirePermission("inventory", "delete"), async (req, res) => {
  const id = Number(req.params.id);
  await db.delete(productsTable).where(eq(productsTable.id, id));
  res.status(204).send();
});

export default router;
