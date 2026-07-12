import { Router } from "express";
import { db } from "@workspace/db";
import { purchaseEntriesTable, productsTable, vendorsTable, employeesTable } from "@workspace/db";
import { eq, desc, inArray } from "drizzle-orm";
import { requirePermission } from "../lib/permissions";

const router = Router();

function formatEntry(entry: any, vendor: any, addedBy: any, products: any[]) {
  return {
    id: entry.id,
    invoiceNumber: entry.invoiceNumber,
    purchaseDate: entry.purchaseDate,
    vendorId: entry.vendorId,
    vendor: vendor ? { id: vendor.id, name: vendor.name } : null,
    addedById: entry.addedById,
    addedBy: addedBy ? { id: addedBy.id, name: addedBy.name, role: addedBy.role } : null,
    notes: entry.notes,
    createdAt: entry.createdAt?.toISOString(),
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      brand: p.brand,
      model: p.model,
      category: p.category,
      subCategory: p.subCategory,
      categoryId: p.categoryId,
      subCategoryId: p.subCategoryId,
      condition: p.condition ?? "new",
      serialNumber: p.serialNumber,
      macAddress: p.macAddress,
      purchasePrice: Number(p.purchasePrice),
      salePrice: Number(p.salePrice),
      defaultAgentCommission: p.defaultAgentCommission != null ? Number(p.defaultAgentCommission) : null,
      status: p.status,
      unit: p.unit ?? "pcs",
      meterStart: p.meterStart != null ? Number(p.meterStart) : null,
      meterEnd: p.meterEnd != null ? Number(p.meterEnd) : null,
      lengthMeters: p.lengthMeters != null ? Number(p.lengthMeters) : null,
      usedMeters: Number(p.usedMeters ?? 0),
      notes: p.notes,
    })),
  };
}

// GET /purchases — list all entries with products
router.get("/purchases", requirePermission("inventory", "view"), async (req, res) => {
  const entries = await db
    .select()
    .from(purchaseEntriesTable)
    .orderBy(desc(purchaseEntriesTable.createdAt));

  if (entries.length === 0) return res.json([]);

  // Batch-fetch related vendors/employees/products in 3 queries total instead
  // of doing 3 queries per entry (N+1).
  const vendorIds = [...new Set(entries.map((e) => e.vendorId).filter((v): v is number => v != null))];
  const addedByIds = [...new Set(entries.map((e) => e.addedById).filter((v): v is number => v != null))];
  const entryIds = entries.map((e) => e.id);

  const [vendors, addedBys, allProducts] = await Promise.all([
    vendorIds.length ? db.select().from(vendorsTable).where(inArray(vendorsTable.id, vendorIds)) : Promise.resolve([]),
    addedByIds.length ? db.select().from(employeesTable).where(inArray(employeesTable.id, addedByIds)) : Promise.resolve([]),
    db.select().from(productsTable).where(inArray(productsTable.purchaseEntryId, entryIds)),
  ]);

  const vendorMap = new Map(vendors.map((v) => [v.id, v]));
  const addedByMap = new Map(addedBys.map((e) => [e.id, e]));
  const productsByEntry = new Map<number, any[]>();
  for (const p of allProducts) {
    if (p.purchaseEntryId == null) continue;
    if (!productsByEntry.has(p.purchaseEntryId)) productsByEntry.set(p.purchaseEntryId, []);
    productsByEntry.get(p.purchaseEntryId)!.push(p);
  }

  const result = entries.map((entry) =>
    formatEntry(
      entry,
      entry.vendorId != null ? vendorMap.get(entry.vendorId) ?? null : null,
      entry.addedById != null ? addedByMap.get(entry.addedById) ?? null : null,
      productsByEntry.get(entry.id) ?? []
    )
  );

  res.json(result);
});

// GET /purchases/:id
router.get("/purchases/:id", requirePermission("inventory", "view"), async (req, res) => {
  const id = Number(req.params.id);
  const [entry] = await db.select().from(purchaseEntriesTable).where(eq(purchaseEntriesTable.id, id));
  if (!entry) return res.status(404).json({ error: "Purchase entry not found" });

  const [vendor, addedBy, products] = await Promise.all([
    entry.vendorId
      ? db.select().from(vendorsTable).where(eq(vendorsTable.id, entry.vendorId)).then((r) => r[0])
      : Promise.resolve(null),
    entry.addedById
      ? db.select().from(employeesTable).where(eq(employeesTable.id, entry.addedById)).then((r) => r[0])
      : Promise.resolve(null),
    db.select().from(productsTable).where(eq(productsTable.purchaseEntryId, entry.id)),
  ]);

  res.json(formatEntry(entry, vendor, addedBy, products));
});

// POST /purchases — create entry + products
router.post("/purchases", requirePermission("inventory", "add"), async (req, res) => {
  const { invoiceNumber, purchaseDate, vendorId, notes, items } = req.body as {
    invoiceNumber?: string;
    purchaseDate: string;
    vendorId?: number;
    notes?: string;
    items: Array<{
      name: string;
      brand?: string;
      model?: string;
      category: string;
      subCategory: string;
      categoryId?: number | null;
      subCategoryId?: number | null;
      condition?: string;
      serialNumber?: string | null;
      macAddress?: string | null;
      purchasePrice?: number;
      salePrice?: number;
      defaultAgentCommission?: number | null;
      unit?: string;
      meterStart?: number | null;
      meterEnd?: number | null;
      lengthMeters?: number | null;
      notes?: string | null;
    }>;
  };

  if (!purchaseDate) return res.status(400).json({ error: "purchaseDate is required" });
  if (!Array.isArray(items) || items.length === 0)
    return res.status(400).json({ error: "items array is required" });

  // ── Duplicate serial/MAC check ────────────────────────────────────────────
  const incomingSerials = items.map((i) => i.serialNumber).filter(Boolean) as string[];
  const incomingMACs = items.map((i) => i.macAddress).filter(Boolean) as string[];

  // Check within the request itself
  const seenSerials = new Set<string>();
  const seenMACs = new Set<string>();
  const selfDupSerials: string[] = [];
  const selfDupMACs: string[] = [];
  for (const s of incomingSerials) {
    if (seenSerials.has(s)) selfDupSerials.push(s);
    seenSerials.add(s);
  }
  for (const m of incomingMACs) {
    if (seenMACs.has(m)) selfDupMACs.push(m);
    seenMACs.add(m);
  }
  if (selfDupSerials.length > 0 || selfDupMACs.length > 0) {
    return res.status(409).json({
      error: "Duplicate serial/MAC within the same purchase",
      duplicateSerials: selfDupSerials,
      duplicateMACs: selfDupMACs,
    });
  }

  // Check against existing products in DB
  const dbDupSerials: string[] = [];
  const dbDupMACs: string[] = [];
  if (incomingSerials.length > 0) {
    const existing = await db
      .select({ serialNumber: productsTable.serialNumber })
      .from(productsTable)
      .where(inArray(productsTable.serialNumber, incomingSerials));
    existing.forEach((r) => { if (r.serialNumber) dbDupSerials.push(r.serialNumber); });
  }
  if (incomingMACs.length > 0) {
    const existing = await db
      .select({ macAddress: productsTable.macAddress })
      .from(productsTable)
      .where(inArray(productsTable.macAddress, incomingMACs));
    existing.forEach((r) => { if (r.macAddress) dbDupMACs.push(r.macAddress); });
  }
  if (dbDupSerials.length > 0 || dbDupMACs.length > 0) {
    return res.status(409).json({
      error: "Serial/MAC already exists in inventory",
      duplicateSerials: dbDupSerials,
      duplicateMACs: dbDupMACs,
    });
  }
  // ─────────────────────────────────────────────────────────────────────────

  const employeeId = (req as any).user?.userId ?? null;

  const [entry] = await db
    .insert(purchaseEntriesTable)
    .values({
      invoiceNumber: invoiceNumber || null,
      purchaseDate,
      vendorId: vendorId ?? null,
      addedById: employeeId,
      notes: notes || null,
    })
    .returning();

  const insertedProducts = await db
    .insert(productsTable)
    .values(
      items.map((item) => ({
        purchaseEntryId: entry.id,
        name: item.name,
        brand: item.brand || null,
        model: item.model || null,
        category: item.category as "equipment" | "fiber",
        subCategory: item.subCategory ?? item.category,
        categoryId: item.categoryId ?? null,
        subCategoryId: item.subCategoryId ?? null,
        condition: (item.condition ?? "new") as "new" | "used",
        vendorId: vendorId ?? null,
        serialNumber: item.serialNumber || null,
        macAddress: item.macAddress || null,
        purchasePrice: String(item.purchasePrice ?? 0),
        salePrice: String(item.salePrice ?? 0),
        defaultAgentCommission: item.defaultAgentCommission != null ? String(item.defaultAgentCommission) : null,
        unit: (item.unit === "meter" ? "meter" : "pcs") as "pcs" | "meter",
        meterStart: item.meterStart != null ? String(item.meterStart) : null,
        meterEnd: item.meterEnd != null ? String(item.meterEnd) : null,
        lengthMeters: item.meterStart != null && item.meterEnd != null
          ? String(Math.abs(item.meterEnd - item.meterStart))
          : (item.lengthMeters != null ? String(item.lengthMeters) : null),
        notes: item.notes ?? null,
      }))
    )
    .returning();

  const [vendor, addedBy] = await Promise.all([
    vendorId
      ? db.select().from(vendorsTable).where(eq(vendorsTable.id, vendorId)).then((r) => r[0])
      : Promise.resolve(null),
    employeeId
      ? db.select().from(employeesTable).where(eq(employeesTable.id, employeeId)).then((r) => r[0])
      : Promise.resolve(null),
  ]);

  res.status(201).json(formatEntry(entry, vendor, addedBy, insertedProducts));
});

// PATCH /purchases/:id — update invoice header fields
router.patch("/purchases/:id", requirePermission("inventory", "edit"), async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });

  const allowed = ["invoiceNumber", "purchaseDate", "vendorId", "notes"];
  const updates: Record<string, any> = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      updates[key] = req.body[key] === "" ? null : req.body[key];
    }
  }

  const [updated] = await db
    .update(purchaseEntriesTable)
    .set(updates)
    .where(eq(purchaseEntriesTable.id, id))
    .returning();

  if (!updated) return res.status(404).json({ error: "Purchase entry not found" });

  const products = await db
    .select({ products: productsTable, vendors: vendorsTable })
    .from(productsTable)
    .leftJoin(vendorsTable, eq(productsTable.vendorId, vendorsTable.id))
    .where(eq(productsTable.purchaseEntryId, id));

  const vendor = updated.vendorId
    ? await db.select().from(vendorsTable).where(eq(vendorsTable.id, updated.vendorId)).then((r) => r[0])
    : null;
  const addedBy = updated.addedById
    ? await db.select().from(employeesTable).where(eq(employeesTable.id, updated.addedById)).then((r) => r[0])
    : null;

  res.json(formatEntry(updated, vendor, addedBy, products.map((r) => r.products)));
});

// DELETE /purchases/:id — deletes entry; products get purchaseEntryId set to null (via onDelete: set null)
router.delete("/purchases/:id", requirePermission("inventory", "delete"), async (req, res) => {
  const id = Number(req.params.id);
  await db.transaction(async (tx) => {
    // First nullify products so they don't disappear from inventory
    await tx
      .update(productsTable)
      .set({ purchaseEntryId: null })
      .where(eq(productsTable.purchaseEntryId, id));
    await tx.delete(purchaseEntriesTable).where(eq(purchaseEntriesTable.id, id));
  });
  res.status(204).send();
});

export default router;
