import { Router } from "express";
import { db } from "@workspace/db";
import { assignmentsTable, productsTable, clientsTable, employeesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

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

router.post("/assignments", async (req, res) => {
  const { productId, clientId, employeeId, saleType, amount, installDate, notes } = req.body;

  const [assignment] = await db
    .insert(assignmentsTable)
    .values({
      productId: Number(productId),
      clientId: Number(clientId),
      employeeId: Number(employeeId),
      saleType: saleType ?? "paid",
      amount: amount != null ? String(amount) : null,
      installDate,
      notes: notes ?? null,
    })
    .returning();

  // Update product status to assigned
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
  const allowed = ["saleType", "amount", "installDate", "status", "notes"];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      updates[key] = key === "amount" && req.body[key] != null ? String(req.body[key]) : req.body[key];
    }
  }

  await db.update(assignmentsTable).set(updates).where(eq(assignmentsTable.id, id));

  // If assignment is returned, set product back to in_stock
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
