import { Router } from "express";
import { db } from "@workspace/db";
import { productsTable, clientsTable, employeesTable, assignmentsTable, productCategoriesTable } from "@workspace/db";
import { eq, sql, and, gte } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { requirePermission } from "../lib/permissions";

const router = Router();
router.use(requirePermission("dashboard", "view"));

router.get("/dashboard/stats", async (_req, res) => {
  const [productStats] = await db
    .select({
      totalProducts: sql<number>`count(*)`,
      inStock: sql<number>`count(*) filter (where ${productsTable.status} = 'in_stock')`,
      assigned: sql<number>`count(*) filter (where ${productsTable.status} = 'assigned')`,
      sold: sql<number>`count(*) filter (where ${productsTable.status} = 'sold')`,
      damaged: sql<number>`count(*) filter (where ${productsTable.status} = 'damaged')`,
    })
    .from(productsTable);

  const [clientStats] = await db
    .select({
      totalClients: sql<number>`count(*)`,
      activeClients: sql<number>`count(*) filter (where ${clientsTable.status} = 'active')`,
    })
    .from(clientsTable);

  const [employeeStats] = await db
    .select({
      totalEmployees: sql<number>`count(*)`,
    })
    .from(employeesTable);

  const [assignmentStats] = await db
    .select({
      paidAssignments: sql<number>`count(*) filter (where ${assignmentsTable.saleType} = 'paid')`,
      freeAssignments: sql<number>`count(*) filter (where ${assignmentsTable.saleType} = 'free')`,
      totalRevenue: sql<number>`coalesce(sum(${assignmentsTable.amount}::numeric) filter (where ${assignmentsTable.saleType} = 'paid'), 0)`,
      walkinAssignments: sql<number>`count(*) filter (where ${assignmentsTable.clientId} is null and ${assignmentsTable.walkinName} is not null)`,
    })
    .from(assignmentsTable);

  // Low stock: products with status = in_stock, grouped by subCategory + parent category name
  const subCat = alias(productCategoriesTable, "sub_cat");
  const parentCat = alias(productCategoriesTable, "parent_cat");
  const lowStockRows = await db
    .select({
      subCategory: productsTable.subCategory,
      parentCategory: parentCat.name,
      unit: productsTable.unit,
      model: productsTable.model,
      count: sql<number>`count(*)`,
      remainingMeters: sql<number>`coalesce(sum(coalesce(${productsTable.lengthMeters}::numeric, 0) - coalesce(${productsTable.usedMeters}::numeric, 0)), 0)`,
    })
    .from(productsTable)
    .leftJoin(subCat, eq(productsTable.subCategoryId, subCat.id))
    .leftJoin(parentCat, eq(subCat.parentId, parentCat.id))
    .where(eq(productsTable.status, "in_stock"))
    .groupBy(productsTable.subCategory, parentCat.name, productsTable.unit, productsTable.model)
    .orderBy(sql`count(*) asc`)
    .limit(5);

  res.json({
    totalProducts: Number(productStats?.totalProducts ?? 0),
    inStock: Number(productStats?.inStock ?? 0),
    assigned: Number(productStats?.assigned ?? 0),
    sold: Number(productStats?.sold ?? 0),
    damaged: Number(productStats?.damaged ?? 0),
    totalClients: Number(clientStats?.totalClients ?? 0),
    activeClients: Number(clientStats?.activeClients ?? 0),
    totalEmployees: Number(employeeStats?.totalEmployees ?? 0),
    paidAssignments: Number(assignmentStats?.paidAssignments ?? 0),
    freeAssignments: Number(assignmentStats?.freeAssignments ?? 0),
    totalRevenue: Number(assignmentStats?.totalRevenue ?? 0),
    walkinAssignments: Number(assignmentStats?.walkinAssignments ?? 0),
    lowStock: lowStockRows.map((r) => ({
      subCategory: r.subCategory ?? "Uncategorized",
      parentCategory: r.parentCategory ?? "",
      count: Number(r.count),
      unit: r.unit ?? "pcs",
      remainingMeters: Number(r.remainingMeters ?? 0),
      model: r.model ?? null,
    })),
  });
});

router.get("/dashboard/monthly-installs", async (_req, res) => {
  const twelveMonthsAgo = new Date();
  twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 11);
  twelveMonthsAgo.setDate(1);

  const rows = await db
    .select({
      month: sql<string>`to_char(${assignmentsTable.installDate}::date, 'YYYY-MM')`,
      saleType: assignmentsTable.saleType,
      count: sql<number>`count(*)`,
    })
    .from(assignmentsTable)
    .where(gte(assignmentsTable.installDate, twelveMonthsAgo.toISOString().split("T")[0]))
    .groupBy(
      sql`to_char(${assignmentsTable.installDate}::date, 'YYYY-MM')`,
      assignmentsTable.saleType
    )
    .orderBy(sql`to_char(${assignmentsTable.installDate}::date, 'YYYY-MM')`);

  // Build a map of month -> { paid, free }
  const monthMap = new Map<string, { paid: number; free: number }>();
  for (const row of rows) {
    const entry = monthMap.get(row.month) ?? { paid: 0, free: 0 };
    if (row.saleType === "paid") entry.paid = Number(row.count);
    if (row.saleType === "free") entry.free = Number(row.count);
    monthMap.set(row.month, entry);
  }

  // Fill all 12 months (with zeros for missing months)
  const result = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleString("default", { month: "short", year: "2-digit" });
    const entry = monthMap.get(key) ?? { paid: 0, free: 0 };
    result.push({ month: label, paid: entry.paid, free: entry.free, total: entry.paid + entry.free });
  }

  res.json(result);
});

router.get("/dashboard/recent-assignments", async (_req, res) => {
  const rows = await db
    .select()
    .from(assignmentsTable)
    .leftJoin(productsTable, eq(assignmentsTable.productId, productsTable.id))
    .leftJoin(clientsTable, eq(assignmentsTable.clientId, clientsTable.id))
    .leftJoin(employeesTable, eq(assignmentsTable.employeeId, employeesTable.id))
    .orderBy(sql`${assignmentsTable.createdAt} desc`)
    .limit(10);

  const result = rows.map((row) => ({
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
    client: row.clients ? {
      id: row.clients.id,
      name: row.clients.name,
      phone: row.clients.phone,
      address: row.clients.address,
      connectionId: row.clients.connectionId,
      pppoeId: row.clients.pppoeId,
      status: row.clients.status,
      isCompany: row.clients.isCompany,
      createdAt: row.clients.createdAt?.toISOString(),
    } : undefined,
    employeeId: row.assignments.employeeId,
    employee: row.employees ? {
      id: row.employees.id,
      name: row.employees.name,
      phone: row.employees.phone,
      email: row.employees.email,
      role: row.employees.role,
      status: row.employees.status,
      createdAt: row.employees.createdAt?.toISOString(),
    } : undefined,
    walkinName: row.assignments.walkinName,
    walkinPhone: row.assignments.walkinPhone,
    saleType: row.assignments.saleType,
    amount: row.assignments.amount ? Number(row.assignments.amount) : null,
    installDate: row.assignments.installDate,
    status: row.assignments.status,
    notes: row.assignments.notes,
    createdAt: row.assignments.createdAt?.toISOString(),
  }));

  res.json(result);
});

router.get("/dashboard/charts", async (_req, res) => {
  const subCat2 = alias(productCategoriesTable, "sub_cat2");
  const parentCat2 = alias(productCategoriesTable, "parent_cat2");

  // 1. Sales Report: remaining (in_stock) vs sold per subCategory
  const salesReportRows = await db
    .select({
      name: productsTable.subCategory,
      remainingQty: sql<number>`count(*) filter (where ${productsTable.status} = 'in_stock')`,
      soldQty: sql<number>`count(*) filter (where ${productsTable.status} = 'sold')`,
    })
    .from(productsTable)
    .groupBy(productsTable.subCategory)
    .having(sql`count(*) filter (where ${productsTable.status} = 'sold') + count(*) filter (where ${productsTable.status} = 'in_stock') > 0`)
    .orderBy(sql`count(*) desc`)
    .limit(8);

  // 2. Category Wise Stock: in-stock count by parent category
  const categoryStockRows = await db
    .select({
      name: parentCat2.name,
      count: sql<number>`count(*)`,
    })
    .from(productsTable)
    .leftJoin(subCat2, eq(productsTable.subCategoryId, subCat2.id))
    .leftJoin(parentCat2, eq(subCat2.parentId, parentCat2.id))
    .where(eq(productsTable.status, "in_stock"))
    .groupBy(parentCat2.name)
    .orderBy(sql`count(*) desc`);

  // 3. Top Products: by assignment count
  const topProductRows = await db
    .select({
      name: productsTable.subCategory,
      count: sql<number>`count(*)`,
    })
    .from(assignmentsTable)
    .leftJoin(productsTable, eq(assignmentsTable.productId, productsTable.id))
    .groupBy(productsTable.subCategory)
    .orderBy(sql`count(*) desc`)
    .limit(5);

  // 4. Product Details: all products by subCategory
  const productDetailsRows = await db
    .select({
      name: productsTable.subCategory,
      count: sql<number>`count(*)`,
    })
    .from(productsTable)
    .groupBy(productsTable.subCategory)
    .orderBy(sql`count(*) desc`)
    .limit(6);

  res.json({
    salesReport: salesReportRows.map((r) => ({
      name: r.name,
      remainingQty: Number(r.remainingQty),
      soldQty: Number(r.soldQty),
    })),
    categoryStock: categoryStockRows.map((r) => ({
      name: r.name ?? "Other",
      count: Number(r.count),
    })),
    topProducts: topProductRows.map((r) => ({
      name: r.name ?? "Unknown",
      count: Number(r.count),
    })),
    productDetails: productDetailsRows.map((r) => ({
      name: r.name,
      count: Number(r.count),
    })),
  });
});

router.get("/dashboard/product-status-breakdown", async (_req, res) => {
  const rows = await db
    .select({
      status: productsTable.status,
      count: sql<number>`count(*)`,
    })
    .from(productsTable)
    .groupBy(productsTable.status);

  res.json(rows.map((r) => ({ status: r.status, count: Number(r.count) })));
});

export default router;
