import { Router } from "express";
import { db } from "@workspace/db";
import { assignmentsTable, productsTable, clientsTable, employeesTable } from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";

const router = Router();

function formatRow(row: any) {
  const a = row.assignments;
  const p = row.products;
  const c = row.clients;
  const e = row.employees;
  return {
    id: a.id,
    productId: a.productId,
    product: p ? {
      id: p.id,
      name: p.name,
      brand: p.brand,
      model: p.model,
      category: p.category,
      subCategory: p.subCategory,
      status: p.status,
      serialNumber: p.serialNumber,
      macAddress: p.macAddress,
      purchasePrice: Number(p.purchasePrice),
      salePrice: Number(p.salePrice),
      notes: p.notes,
      vendorId: p.vendorId,
      createdAt: p.createdAt?.toISOString(),
    } : undefined,
    clientId: a.clientId,
    client: c ? {
      id: c.id,
      name: c.name,
      phone: c.phone,
      address: c.address,
      connectionId: c.connectionId,
      status: c.status,
      isCompany: c.isCompany,
      createdAt: c.createdAt?.toISOString(),
    } : undefined,
    walkinName: a.walkinName ?? null,
    walkinPhone: a.walkinPhone ?? null,
    employeeId: a.employeeId,
    employee: e ? {
      id: e.id,
      name: e.name,
      phone: e.phone,
      email: e.email,
      role: e.role,
      status: e.status,
      createdAt: e.createdAt?.toISOString(),
    } : undefined,
    saleType: a.saleType,
    amount: a.amount ? Number(a.amount) : null,
    installDate: a.installDate,
    status: a.status,
    notes: a.notes,
    createdAt: a.createdAt?.toISOString(),
  };
}

router.get("/assignments", async (req, res) => {
  const { clientId, employeeId, status, saleType } = req.query;
  const conditions = [];
  if (clientId) conditions.push(eq(assignmentsTable.clientId, Number(clientId)));
  if (employeeId) conditions.push(eq(assignmentsTable.employeeId, Number(employeeId)));
  if (status) conditions.push(eq(assignmentsTable.status, status as string));
  if (saleType) conditions.push(eq(assignmentsTable.saleType, saleType as string));

  const rows = await db
    .select()
    .from(assignmentsTable)
    .leftJoin(productsTable, eq(assignmentsTable.productId, productsTable.id))
    .leftJoin(clientsTable, eq(assignmentsTable.clientId, clientsTable.id))
    .leftJoin(employeesTable, eq(assignmentsTable.employeeId, employeesTable.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(assignmentsTable.createdAt);

  res.json(rows.map(formatRow));
});

// POST /assignments — single assignment (kept for backwards compat)
router.post("/assignments", async (req, res) => {
  const { productId, clientId, walkinName, walkinPhone, employeeId, saleType, amount, installDate, notes } = req.body;

  if (!productId || !employeeId || !installDate) {
    return res.status(400).json({ error: "productId, employeeId, and installDate are required" });
  }
  if (!clientId && !walkinName) {
    return res.status(400).json({ error: "Either clientId or walkinName is required" });
  }

  // Verify product is in_stock
  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, Number(productId)));
  if (!product) return res.status(404).json({ error: "Product not found" });
  if (product.status !== "in_stock") return res.status(409).json({ error: "Product is not in stock" });

  const [assignment] = await db
    .insert(assignmentsTable)
    .values({
      productId: Number(productId),
      clientId: clientId ? Number(clientId) : null,
      walkinName: walkinName || null,
      walkinPhone: walkinPhone || null,
      employeeId: Number(employeeId),
      saleType: saleType ?? "paid",
      amount: amount != null ? String(amount) : null,
      installDate,
      notes: notes ?? null,
    })
    .returning();

  await db.update(productsTable).set({ status: "assigned" }).where(eq(productsTable.id, Number(productId)));

  const rows = await db
    .select()
    .from(assignmentsTable)
    .leftJoin(productsTable, eq(assignmentsTable.productId, productsTable.id))
    .leftJoin(clientsTable, eq(assignmentsTable.clientId, clientsTable.id))
    .leftJoin(employeesTable, eq(assignmentsTable.employeeId, employeesTable.id))
    .where(eq(assignmentsTable.id, assignment.id));

  res.status(201).json(formatRow(rows[0]));
});

// POST /assignments/bulk — assign multiple products with per-product pricing
router.post("/assignments/bulk", async (req, res) => {
  const { items, clientId, walkinName, walkinPhone, employeeId, installDate, notes } = req.body as {
    items: Array<{ productId: number; saleType: "paid" | "free"; amount?: number | null }>;
    clientId?: number | null;
    walkinName?: string;
    walkinPhone?: string;
    employeeId: number;
    installDate: string;
    notes?: string | null;
  };

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "items array is required" });
  }
  if (!employeeId || !installDate) {
    return res.status(400).json({ error: "employeeId and installDate are required" });
  }
  if (!clientId && !walkinName) {
    return res.status(400).json({ error: "Either clientId or walkinName is required" });
  }

  const productIds = items.map((i) => i.productId);

  // Verify all products are in_stock
  const products = await db
    .select()
    .from(productsTable)
    .where(inArray(productsTable.id, productIds));

  const notInStock = products.filter((p) => p.status !== "in_stock");
  if (notInStock.length > 0) {
    return res.status(409).json({
      error: "Some products are not in stock",
      products: notInStock.map((p) => ({ id: p.id, name: p.name, status: p.status })),
    });
  }
  if (products.length !== productIds.length) {
    return res.status(404).json({ error: "Some products not found" });
  }

  // Create one assignment per product with individual pricing
  const insertedAssignments = await db
    .insert(assignmentsTable)
    .values(
      items.map((item) => ({
        productId: item.productId,
        clientId: clientId ? Number(clientId) : null,
        walkinName: walkinName || null,
        walkinPhone: walkinPhone || null,
        employeeId: Number(employeeId),
        saleType: item.saleType,
        amount: item.saleType === "free" ? null : (item.amount != null ? String(item.amount) : null),
        installDate,
        notes: notes ?? null,
      }))
    )
    .returning();

  // Update all products to "assigned"
  await db
    .update(productsTable)
    .set({ status: "assigned" })
    .where(inArray(productsTable.id, productIds));

  // Return all created assignments with joins
  const rows = await db
    .select()
    .from(assignmentsTable)
    .leftJoin(productsTable, eq(assignmentsTable.productId, productsTable.id))
    .leftJoin(clientsTable, eq(assignmentsTable.clientId, clientsTable.id))
    .leftJoin(employeesTable, eq(assignmentsTable.employeeId, employeesTable.id))
    .where(inArray(assignmentsTable.id, insertedAssignments.map((a) => a.id)));

  res.status(201).json(rows.map(formatRow));
});

router.get("/assignments/:id", async (req, res) => {
  const id = Number(req.params.id);
  const rows = await db
    .select()
    .from(assignmentsTable)
    .leftJoin(productsTable, eq(assignmentsTable.productId, productsTable.id))
    .leftJoin(clientsTable, eq(assignmentsTable.clientId, clientsTable.id))
    .leftJoin(employeesTable, eq(assignmentsTable.employeeId, employeesTable.id))
    .where(eq(assignmentsTable.id, id));

  if (!rows.length) return res.status(404).json({ error: "Assignment not found" });
  res.json(formatRow(rows[0]));
});

router.patch("/assignments/:id", async (req, res) => {
  const id = Number(req.params.id);
  const updates: Record<string, any> = {};
  const allowed = ["saleType", "amount", "installDate", "status", "notes", "walkinName", "walkinPhone"];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      updates[key] = key === "amount" && req.body[key] != null ? String(req.body[key]) : req.body[key];
    }
  }

  await db.update(assignmentsTable).set(updates).where(eq(assignmentsTable.id, id));

  if (updates.status === "returned") {
    const [assignment] = await db.select().from(assignmentsTable).where(eq(assignmentsTable.id, id));
    if (assignment) {
      await db.update(productsTable).set({ status: "in_stock" }).where(eq(productsTable.id, assignment.productId));
    }
  }

  const rows = await db
    .select()
    .from(assignmentsTable)
    .leftJoin(productsTable, eq(assignmentsTable.productId, productsTable.id))
    .leftJoin(clientsTable, eq(assignmentsTable.clientId, clientsTable.id))
    .leftJoin(employeesTable, eq(assignmentsTable.employeeId, employeesTable.id))
    .where(eq(assignmentsTable.id, id));

  if (!rows.length) return res.status(404).json({ error: "Assignment not found" });
  res.json(formatRow(rows[0]));
});

router.delete("/assignments/:id", async (req, res) => {
  const id = Number(req.params.id);
  await db.delete(assignmentsTable).where(eq(assignmentsTable.id, id));
  res.status(204).send();
});

export default router;
