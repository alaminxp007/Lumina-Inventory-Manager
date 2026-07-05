import { Router } from "express";
import { db } from "@workspace/db";
import { assignmentsTable, productsTable, clientsTable, employeesTable, productCategoriesTable } from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";
import { sendTelegramNotification } from "../lib/telegram";

const router = Router();

function isFiberProduct(p: { unit: string; category: string }) {
  return p.unit === "meter" || p.category === "fiber";
}

/** Add N months to a YYYY-MM-DD string, return YYYY-MM-DD */
function addMonths(dateStr: string, months: number): string {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().split("T")[0];
}

/** Look up warrantyMonths from the category linked to a product (subCategoryId → categoryId → 0) */
async function getWarrantyMonths(product: { subCategoryId?: number | null; categoryId?: number | null }): Promise<number> {
  const catId = product.subCategoryId ?? product.categoryId ?? null;
  if (!catId) return 0;
  const [cat] = await db
    .select({ warrantyMonths: productCategoriesTable.warrantyMonths })
    .from(productCategoriesTable)
    .where(eq(productCategoriesTable.id, catId))
    .limit(1);
  return cat?.warrantyMonths ?? 0;
}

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
      unit: p.unit,
      lengthMeters: p.lengthMeters != null ? Number(p.lengthMeters) : null,
      usedMeters: p.usedMeters != null ? Number(p.usedMeters) : null,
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
    walkinAddress: a.walkinAddress ?? null,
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
    metersAssigned: a.metersAssigned != null ? Number(a.metersAssigned) : null,
    warrantyMonths: a.warrantyMonths ?? 0,
    warrantyExpiresOn: a.warrantyExpiresOn ?? null,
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

// POST /assignments — single assignment (backwards compat)
router.post("/assignments", async (req, res) => {
  const { productId, clientId, walkinName, walkinPhone, employeeId, saleType, amount, installDate, notes, metersAssigned } = req.body;

  if (!productId || !employeeId || !installDate) {
    return res.status(400).json({ error: "productId, employeeId, and installDate are required" });
  }
  if (!clientId && !walkinName) {
    return res.status(400).json({ error: "Either clientId or walkinName is required" });
  }

  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, Number(productId)));
  if (!product) return res.status(404).json({ error: "Product not found" });
  if (product.status !== "in_stock") return res.status(409).json({ error: "Product is not in stock" });

  const fiber = isFiberProduct(product);
  let resolvedMeters: number | null = null;

  if (fiber) {
    const meters = Number(metersAssigned);
    if (!metersAssigned || isNaN(meters) || meters <= 0) {
      return res.status(400).json({ error: "metersAssigned is required and must be > 0 for fiber products" });
    }
    const lengthM = Number(product.lengthMeters ?? 0);
    const usedM = Number(product.usedMeters ?? 0);
    const remaining = lengthM - usedM;
    if (meters > remaining) {
      return res.status(409).json({ error: `Only ${remaining}m remaining on this drum (requested ${meters}m)` });
    }
    resolvedMeters = meters;
  }

  // Auto-fill warranty from product's category
  const warrantyMonths = await getWarrantyMonths(product);
  const warrantyExpiresOn = warrantyMonths > 0 ? addMonths(installDate, warrantyMonths) : null;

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
      metersAssigned: resolvedMeters != null ? String(resolvedMeters) : null,
      warrantyMonths,
      warrantyExpiresOn,
      notes: notes ?? null,
    })
    .returning();

  if (fiber && resolvedMeters != null) {
    const newUsed = Number(product.usedMeters ?? 0) + resolvedMeters;
    const depleted = newUsed >= Number(product.lengthMeters ?? 0);
    await db.update(productsTable)
      .set({ usedMeters: String(newUsed), status: depleted ? "assigned" : "in_stock" })
      .where(eq(productsTable.id, Number(productId)));
  } else {
    await db.update(productsTable).set({ status: "assigned" }).where(eq(productsTable.id, Number(productId)));
  }

  const rows = await db
    .select()
    .from(assignmentsTable)
    .leftJoin(productsTable, eq(assignmentsTable.productId, productsTable.id))
    .leftJoin(clientsTable, eq(assignmentsTable.clientId, clientsTable.id))
    .leftJoin(employeesTable, eq(assignmentsTable.employeeId, employeesTable.id))
    .where(eq(assignmentsTable.id, assignment.id));

  const formatted = formatRow(rows[0]);

  // Fire-and-forget Telegram notification
  const recipient = formatted.client?.name ?? formatted.walkinName ?? "Walk-in";
  const productName = formatted.product
    ? [formatted.product.name, formatted.product.brand, formatted.product.model].filter(Boolean).join(" ")
    : "Product";
  const amtLine = formatted.saleType === "paid" && formatted.amount
    ? `\n💰 Amount: ৳${formatted.amount}`
    : "\n🎁 Free";
  const warrantyLine = warrantyMonths > 0 ? `\n🛡️ Warranty: ${warrantyMonths} month(s) — expires ${warrantyExpiresOn}` : "";
  sendTelegramNotification(
    `🔌 <b>New Assignment</b>\n` +
    `📦 Product: ${productName}\n` +
    `👤 Client: ${recipient}${amtLine}\n` +
    `📅 Date: ${formatted.installDate}${warrantyLine}`
  );

  res.status(201).json(formatted);
});

// POST /assignments/bulk — assign multiple products with per-product pricing
router.post("/assignments/bulk", async (req, res) => {
  const { items, clientId, walkinName, walkinPhone, walkinAddress, employeeId, installDate, notes } = req.body as {
    items: Array<{ productId: number; saleType: "paid" | "free"; amount?: number | null; metersAssigned?: number | null }>;
    clientId?: number | null;
    walkinName?: string;
    walkinPhone?: string;
    walkinAddress?: string;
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

  const products = await db
    .select()
    .from(productsTable)
    .where(inArray(productsTable.id, productIds));

  if (products.length !== productIds.length) {
    return res.status(404).json({ error: "Some products not found" });
  }

  const productMap = new Map(products.map((p) => [p.id, p]));

  // Validate all products
  for (const item of items) {
    const product = productMap.get(item.productId)!;
    if (product.status !== "in_stock") {
      return res.status(409).json({
        error: `Product "${product.name}" is not in stock`,
        products: [{ id: product.id, name: product.name, status: product.status }],
      });
    }
    if (isFiberProduct(product)) {
      const meters = Number(item.metersAssigned);
      if (!item.metersAssigned || isNaN(meters) || meters <= 0) {
        return res.status(400).json({ error: `metersAssigned is required for fiber product "${product.name}"` });
      }
      const remaining = Number(product.lengthMeters ?? 0) - Number(product.usedMeters ?? 0);
      if (meters > remaining) {
        return res.status(409).json({ error: `Only ${remaining}m remaining on drum "${product.name}" (requested ${meters}m)` });
      }
    }
  }

  // Fetch warranty months for each product (parallel)
  const warrantyMap = new Map<number, number>();
  await Promise.all(
    products.map(async (p) => {
      const wm = await getWarrantyMonths(p);
      warrantyMap.set(p.id, wm);
    })
  );

  // Insert assignments
  const insertedAssignments = await db
    .insert(assignmentsTable)
    .values(
      items.map((item) => {
        const wm = warrantyMap.get(item.productId) ?? 0;
        return {
          productId: item.productId,
          clientId: clientId ? Number(clientId) : null,
          walkinName: walkinName || null,
          walkinPhone: walkinPhone || null,
          walkinAddress: walkinAddress || null,
          employeeId: Number(employeeId),
          saleType: item.saleType,
          amount: item.saleType === "free" ? null : (item.amount != null ? String(item.amount) : null),
          installDate,
          metersAssigned: item.metersAssigned != null ? String(item.metersAssigned) : null,
          warrantyMonths: wm,
          warrantyExpiresOn: wm > 0 ? addMonths(installDate, wm) : null,
          notes: notes ?? null,
        };
      })
    )
    .returning();

  // Update products — fiber: update usedMeters; equipment: set assigned
  for (const item of items) {
    const product = productMap.get(item.productId)!;
    if (isFiberProduct(product)) {
      const addMeters = Number(item.metersAssigned);
      const newUsed = Number(product.usedMeters ?? 0) + addMeters;
      const depleted = newUsed >= Number(product.lengthMeters ?? 0);
      await db.update(productsTable)
        .set({ usedMeters: String(newUsed), status: depleted ? "assigned" : "in_stock" })
        .where(eq(productsTable.id, product.id));
    } else {
      await db.update(productsTable)
        .set({ status: "assigned" })
        .where(eq(productsTable.id, product.id));
    }
  }

  // Return all created assignments with joins
  const rows = await db
    .select()
    .from(assignmentsTable)
    .leftJoin(productsTable, eq(assignmentsTable.productId, productsTable.id))
    .leftJoin(clientsTable, eq(assignmentsTable.clientId, clientsTable.id))
    .leftJoin(employeesTable, eq(assignmentsTable.employeeId, employeesTable.id))
    .where(inArray(assignmentsTable.id, insertedAssignments.map((a) => a.id)));

  const formatted = rows.map(formatRow);

  // Fire-and-forget Telegram notification for bulk
  const recipient = formatted[0]?.client?.name ?? formatted[0]?.walkinName ?? "Walk-in";
  const productSummary = formatted
    .map((f) => f.product ? [f.product.name, f.product.brand, f.product.model].filter(Boolean).join(" ") : "Product")
    .slice(0, 5)
    .join(", ") + (formatted.length > 5 ? ` +${formatted.length - 5} more` : "");
  const totalAmount = formatted
    .filter((f) => f.saleType === "paid" && f.amount)
    .reduce((s, f) => s + Number(f.amount), 0);

  sendTelegramNotification(
    `🔌 <b>Bulk Assignment (${formatted.length} items)</b>\n` +
    `📦 Products: ${productSummary}\n` +
    `👤 Client: ${recipient}\n` +
    (totalAmount > 0 ? `💰 Total: ৳${totalAmount}\n` : `🎁 Free\n`) +
    `📅 Date: ${installDate}`
  );

  res.status(201).json(formatted);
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
  const allowed = ["saleType", "amount", "installDate", "status", "notes", "walkinName", "walkinPhone", "warrantyMonths"];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      updates[key] = key === "amount" && req.body[key] != null ? String(req.body[key]) : req.body[key];
    }
  }

  // If installDate or warrantyMonths changed, recalculate warrantyExpiresOn
  if (updates.installDate !== undefined || updates.warrantyMonths !== undefined) {
    // Fetch current record to fill in whichever field wasn't updated
    const [current] = await db.select().from(assignmentsTable).where(eq(assignmentsTable.id, id));
    if (current) {
      const wm = updates.warrantyMonths !== undefined ? Number(updates.warrantyMonths) : (current.warrantyMonths ?? 0);
      const dateStr = updates.installDate ?? current.installDate;
      updates.warrantyExpiresOn = wm > 0 ? addMonths(dateStr, wm) : null;
    }
  }

  await db.update(assignmentsTable).set(updates).where(eq(assignmentsTable.id, id));

  if (updates.status === "returned") {
    const [assignment] = await db.select().from(assignmentsTable).where(eq(assignmentsTable.id, id));
    if (assignment) {
      const [product] = await db.select().from(productsTable).where(eq(productsTable.id, assignment.productId));
      if (product && isFiberProduct(product) && assignment.metersAssigned != null) {
        // Restore usedMeters for fiber return
        const restored = Math.max(0, Number(product.usedMeters ?? 0) - Number(assignment.metersAssigned));
        await db.update(productsTable)
          .set({ usedMeters: String(restored), status: "in_stock" })
          .where(eq(productsTable.id, product.id));
      } else if (product) {
        await db.update(productsTable).set({ status: "in_stock" }).where(eq(productsTable.id, assignment.productId));
      }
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

  // Restore product status before deleting
  const [assignment] = await db.select().from(assignmentsTable).where(eq(assignmentsTable.id, id));
  if (assignment && assignment.status !== "returned") {
    const [product] = await db.select().from(productsTable).where(eq(productsTable.id, assignment.productId));
    if (product) {
      if (isFiberProduct(product) && assignment.metersAssigned != null) {
        const restored = Math.max(0, Number(product.usedMeters ?? 0) - Number(assignment.metersAssigned));
        await db.update(productsTable)
          .set({ usedMeters: String(restored), status: "in_stock" })
          .where(eq(productsTable.id, product.id));
      } else {
        await db.update(productsTable).set({ status: "in_stock" }).where(eq(productsTable.id, product.id));
      }
    }
  }

  await db.delete(assignmentsTable).where(eq(assignmentsTable.id, id));
  res.status(204).send();
});

export default router;
