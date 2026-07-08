import { Router } from "express";
import { db } from "@workspace/db";
import { productsTable, clientsTable, employeesTable, vendorsTable } from "@workspace/db";
import { ilike, or, eq } from "drizzle-orm";

const router = Router();

function canView(req: any, moduleKey: string): boolean {
  const u = req.user;
  if (!u) return false;
  if (u.role === "super_admin") return true;
  return !!u.permissions?.[moduleKey]?.view;
}

router.get("/search", async (req, res) => {
  const q = (req.query.q as string) ?? "";
  const type = (req.query.type as string) ?? "all";

  if (!q) {
    return res.json({ products: [], clients: [], employees: [] });
  }

  // Only search the sections the requesting user actually has view access
  // to — otherwise global search would leak data across module boundaries
  // (e.g. an employee with no "team" access could still find employees).
  const canProducts = canView(req, "inventory");
  const canClients = canView(req, "clients");
  const canEmployees = canView(req, "team");

  const pattern = `%${q}%`;
  let products: any[] = [];
  let clients: any[] = [];
  let employees: any[] = [];

  if ((type === "all" || type === "product") && canProducts) {
    const rows = await db
      .select()
      .from(productsTable)
      .leftJoin(vendorsTable, eq(productsTable.vendorId, vendorsTable.id))
      .where(
        or(
          ilike(productsTable.name, pattern),
          ilike(productsTable.serialNumber, pattern),
          ilike(productsTable.macAddress, pattern),
          ilike(productsTable.subCategory, pattern),
        )
      )
      .limit(20);

    products = rows.map((row) => ({
      id: row.products.id,
      name: row.products.name,
      category: row.products.category,
      subCategory: row.products.subCategory,
      vendorId: row.products.vendorId,
      vendor: row.vendors ? { ...row.vendors, createdAt: row.vendors.createdAt?.toISOString() } : undefined,
      serialNumber: row.products.serialNumber,
      macAddress: row.products.macAddress,
      purchasePrice: Number(row.products.purchasePrice),
      salePrice: Number(row.products.salePrice),
      status: row.products.status,
      notes: row.products.notes,
      createdAt: row.products.createdAt?.toISOString(),
    }));
  }

  if ((type === "all" || type === "client") && canClients) {
    const rows = await db
      .select()
      .from(clientsTable)
      .where(
        or(
          ilike(clientsTable.name, pattern),
          ilike(clientsTable.phone, pattern),
          ilike(clientsTable.connectionId, pattern),
          ilike(clientsTable.address, pattern),
        )
      )
      .limit(20);

    clients = rows.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      address: c.address,
      connectionId: c.connectionId,
      status: c.status,
      isCompany: c.isCompany,
      createdAt: c.createdAt?.toISOString(),
    }));
  }

  if ((type === "all" || type === "employee") && canEmployees) {
    const rows = await db
      .select()
      .from(employeesTable)
      .where(
        or(
          ilike(employeesTable.name, pattern),
          ilike(employeesTable.email, pattern),
          ilike(employeesTable.phone, pattern),
        )
      )
      .limit(20);

    employees = rows.map((e) => ({
      id: e.id,
      name: e.name,
      phone: e.phone,
      email: e.email,
      role: e.role,
      status: e.status,
      createdAt: e.createdAt?.toISOString(),
    }));
  }

  res.json({ products, clients, employees });
});

export default router;
