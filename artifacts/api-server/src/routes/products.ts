import { Router } from "express";
import { db } from "@workspace/db";
import { productsTable, vendorsTable } from "@workspace/db";
import { eq, and, ilike, or } from "drizzle-orm";

const router = Router();

function formatProduct(p: any, vendor?: any) {
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    subCategory: p.subCategory,
    vendorId: p.vendorId,
    vendor: vendor ? { ...vendor, createdAt: vendor.createdAt?.toISOString() } : undefined,
    serialNumber: p.serialNumber,
    macAddress: p.macAddress,
    purchasePrice: Number(p.purchasePrice),
    salePrice: Number(p.salePrice),
    status: p.status,
    notes: p.notes,
    createdAt: p.createdAt?.toISOString(),
  };
}

router.get("/products", async (req, res) => {
  const { category, subCategory, status, vendorId } = req.query;

  const conditions = [];
  if (category) conditions.push(eq(productsTable.category, category as string));
  if (subCategory) conditions.push(eq(productsTable.subCategory, subCategory as string));
  if (status) conditions.push(eq(productsTable.status, status as string));
  if (vendorId) conditions.push(eq(productsTable.vendorId, Number(vendorId)));

  const products = await db
    .select()
    .from(productsTable)
    .leftJoin(vendorsTable, eq(productsTable.vendorId, vendorsTable.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(productsTable.createdAt);

  const result = products.map((row) => formatProduct(row.products, row.vendors));
  res.json(result);
});

router.post("/products", async (req, res) => {
  const { name, category, subCategory, vendorId, serialNumber, macAddress, purchasePrice, salePrice, notes } = req.body;

  const [product] = await db
    .insert(productsTable)
    .values({
      name,
      category,
      subCategory,
      vendorId: vendorId ?? null,
      serialNumber: serialNumber ?? null,
      macAddress: macAddress ?? null,
      purchasePrice: String(purchasePrice ?? 0),
      salePrice: String(salePrice ?? 0),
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

router.get("/products/:id", async (req, res) => {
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

router.patch("/products/:id", async (req, res) => {
  const id = Number(req.params.id);
  const updates: Record<string, any> = {};
  const allowed = ["name", "category", "subCategory", "vendorId", "serialNumber", "macAddress", "purchasePrice", "salePrice", "status", "notes"];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      if (key === "purchasePrice" || key === "salePrice") {
        updates[key] = String(req.body[key]);
      } else {
        updates[key] = req.body[key];
      }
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

router.delete("/products/:id", async (req, res) => {
  const id = Number(req.params.id);
  await db.delete(productsTable).where(eq(productsTable.id, id));
  res.status(204).send();
});

export default router;
