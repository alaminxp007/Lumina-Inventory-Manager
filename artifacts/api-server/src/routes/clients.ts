import { Router } from "express";
import { db } from "@workspace/db";
import { clientsTable, assignmentsTable, productsTable, employeesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requirePermission } from "../lib/permissions";

const router = Router();

function formatClient(c: any) {
  return {
    id: c.id,
    name: c.name,
    clientCode: c.clientCode ?? null,
    pppoeId: c.pppoeId ?? null,
    package: c.package ?? null,
    monthlyBill: c.monthlyBill != null ? Number(c.monthlyBill) : null,
    phone: c.phone,
    address: c.address,
    email: c.email ?? null,
    zone: c.zone ?? null,
    subZone: c.subZone ?? null,
    tjBox: c.tjBox ?? null,
    connectionId: c.connectionId,
    status: c.status,
    isCompany: c.isCompany,
    createdAt: c.createdAt?.toISOString(),
  };
}

router.get("/clients", requirePermission("clients", "view"), async (req, res) => {
  const { status } = req.query;
  const conditions = [];
  if (status) conditions.push(eq(clientsTable.status, status as string));

  const clients = await db
    .select()
    .from(clientsTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(clientsTable.createdAt);

  res.json(clients.map(formatClient));
});

router.post("/clients", requirePermission("clients", "add"), async (req, res) => {
  const {
    name, clientCode, pppoeId, package: pkg, monthlyBill,
    phone, address, email, zone, subZone, tjBox,
    connectionId, status, isCompany,
  } = req.body;
  const [client] = await db
    .insert(clientsTable)
    .values({
      name, clientCode, pppoeId, package: pkg,
      monthlyBill: monthlyBill != null ? String(monthlyBill) : null,
      phone, address, email, zone, subZone, tjBox,
      connectionId, status: status ?? "active", isCompany: isCompany ?? false,
    })
    .returning();
  res.status(201).json(formatClient(client));
});

router.get("/clients/:id", requirePermission("clients", "view"), async (req, res) => {
  const id = Number(req.params.id);
  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, id));
  if (!client) return res.status(404).json({ error: "Client not found" });

  const assignmentRows = await db
    .select()
    .from(assignmentsTable)
    .leftJoin(productsTable, eq(assignmentsTable.productId, productsTable.id))
    .leftJoin(employeesTable, eq(assignmentsTable.employeeId, employeesTable.id))
    .where(eq(assignmentsTable.clientId, id));

  const assignments = assignmentRows.map((row) => ({
    id: row.assignments.id,
    productId: row.assignments.productId,
    product: row.products ? {
      id: row.products.id,
      name: row.products.name,
      category: row.products.category,
      subCategory: row.products.subCategory,
      status: row.products.status,
      serialNumber: row.products.serialNumber,
      macAddress: row.products.macAddress,
      purchasePrice: Number(row.products.purchasePrice),
      salePrice: Number(row.products.salePrice),
      notes: row.products.notes,
      vendorId: row.products.vendorId,
      createdAt: row.products.createdAt?.toISOString(),
    } : undefined,
    clientId: row.assignments.clientId,
    client: formatClient(client),
    employeeId: row.assignments.employeeId,
    employee: row.employees ? {
      id: row.employees.id,
      name: row.employees.name,
      email: row.employees.email,
      phone: row.employees.phone,
      role: row.employees.role,
      status: row.employees.status,
      createdAt: row.employees.createdAt?.toISOString(),
    } : undefined,
    saleType: row.assignments.saleType,
    amount: row.assignments.amount ? Number(row.assignments.amount) : null,
    installDate: row.assignments.installDate,
    status: row.assignments.status,
    notes: row.assignments.notes,
    createdAt: row.assignments.createdAt?.toISOString(),
  }));

  res.json({ ...formatClient(client), assignments });
});

router.patch("/clients/:id", requirePermission("clients", "edit"), async (req, res) => {
  const id = Number(req.params.id);
  const updates: Record<string, any> = {};
  const allowed = [
    "name", "clientCode", "pppoeId", "package", "monthlyBill",
    "phone", "address", "email", "zone", "subZone", "tjBox",
    "connectionId", "status", "isCompany",
  ];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      if (key === "monthlyBill") {
        updates[key] = req.body[key] != null ? String(req.body[key]) : null;
      } else {
        updates[key] = req.body[key];
      }
    }
  }

  const [client] = await db.update(clientsTable).set(updates).where(eq(clientsTable.id, id)).returning();
  if (!client) return res.status(404).json({ error: "Client not found" });
  res.json(formatClient(client));
});

router.delete("/clients/:id", requirePermission("clients", "delete"), async (req, res) => {
  const id = Number(req.params.id);
  await db.delete(clientsTable).where(eq(clientsTable.id, id));
  res.status(204).send();
});

export default router;
