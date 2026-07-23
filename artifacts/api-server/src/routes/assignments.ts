import { Router, type Request, type Response, type NextFunction } from "express";
import { db } from "@workspace/db";
import { assignmentsTable, productsTable, clientsTable, employeesTable, productCategoriesTable } from "@workspace/db";
import { eq, and, inArray, sql } from "drizzle-orm";
import { sendTelegramNotification } from "../lib/telegram";
import { requirePermission } from "../lib/permissions";

const router = Router();

// ─── Date helpers ─────────────────────────────────────────────────────────────
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(dateStr: string): boolean {
  if (!DATE_RE.test(dateStr)) return false;
  const d = new Date(dateStr + "T00:00:00Z");
  return !isNaN(d.getTime());
}

/**
 * Add N calendar months to a YYYY-MM-DD string, preserving intent:
 * Jan 31 + 1 month → Feb 28/29, not Mar 2/3.
 */
function addMonths(dateStr: string, months: number): string {
  const src = new Date(dateStr + "T00:00:00Z");
  const targetMonth = src.getUTCMonth() + months;
  const targetYear  = src.getUTCFullYear() + Math.floor(targetMonth / 12);
  const normalizedMonth = ((targetMonth % 12) + 12) % 12;
  // Last day of target month (Day-0 trick)
  const lastDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const day = Math.min(src.getUTCDate(), lastDay);
  return new Date(Date.UTC(targetYear, normalizedMonth, day)).toISOString().split("T")[0];
}

function clampWarranty(v: any): number {
  const n = Number(v);
  return isNaN(n) ? 0 : Math.max(0, Math.min(Math.floor(n), 120));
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

function isFiberProduct(p: { unit: string; category: string }) {
  return p.unit === "meter" || p.category === "fiber";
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
      categoryId: p.categoryId ?? null,
      subCategoryId: p.subCategoryId ?? null,
      condition: p.condition,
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
      pppoeId: c.pppoeId,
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
    agentId: a.agentId ?? null,
    agentCommission: a.agentCommission != null ? Number(a.agentCommission) : null,
    notes: a.notes,
    createdAt: a.createdAt?.toISOString(),
  };
}

// ─── GET /assignments ─────────────────────────────────────────────────────────
router.get("/assignments", requirePermission("assignments", "view"), async (req, res) => {
  try {
    const { clientId, employeeId, status, saleType } = req.query;
    const conditions = [];
    if (clientId)    conditions.push(eq(assignmentsTable.clientId, Number(clientId)));
    if (employeeId)  conditions.push(eq(assignmentsTable.employeeId, Number(employeeId)));
    if (status)      conditions.push(eq(assignmentsTable.status, status as string));
    if (saleType)    conditions.push(eq(assignmentsTable.saleType, saleType as string));

    const rows = await db
      .select()
      .from(assignmentsTable)
      .leftJoin(productsTable, eq(assignmentsTable.productId, productsTable.id))
      .leftJoin(clientsTable, eq(assignmentsTable.clientId, clientsTable.id))
      .leftJoin(employeesTable, eq(assignmentsTable.employeeId, employeesTable.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(assignmentsTable.createdAt);

    res.json(rows.map(formatRow));
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to fetch assignments" });
  }
});

// ─── POST /assignments — single (admin+) ─────────────────────────────────────
router.post("/assignments", requirePermission("assignments", "add"), async (req, res) => {
  try {
  const { productId, clientId, walkinName, walkinPhone, employeeId, agentId, agentCommission, saleType, amount, installDate, notes, metersAssigned } = req.body;

  if (!productId || !employeeId || !installDate) {
    return res.status(400).json({ error: "productId, employeeId, and installDate are required" });
  }
  if (!isValidDate(installDate)) {
    return res.status(400).json({ error: "installDate must be a valid YYYY-MM-DD date" });
  }
  if (!clientId && !walkinName) {
    return res.status(400).json({ error: "Either clientId or walkinName is required" });
  }

  // Atomic: lock the product row and validate inside a transaction
  const result = await db.transaction(async (tx) => {
    // Lock the product row for update to prevent concurrent assignment races
    const [product] = await tx
      .select()
      .from(productsTable)
      .where(eq(productsTable.id, Number(productId)))
      .for("update");

    if (!product) return { error: "Product not found", status: 404 };
    if (product.status !== "in_stock") return { error: "Product is not in stock", status: 409 };

    const fiber = isFiberProduct(product);
    let resolvedMeters: number | null = null;

    if (fiber) {
      const meters = Number(metersAssigned);
      if (!metersAssigned || isNaN(meters) || meters <= 0) {
        return { error: "metersAssigned is required and must be > 0 for fiber products", status: 400 };
      }
      const remaining = Number(product.lengthMeters ?? 0) - Number(product.usedMeters ?? 0);
      if (meters > remaining) {
        return { error: `Only ${remaining}m remaining on this drum (requested ${meters}m)`, status: 409 };
      }
      resolvedMeters = meters;
    }

    const warrantyMonths = await getWarrantyMonths(product);
    const warrantyExpiresOn = warrantyMonths > 0 ? addMonths(installDate, warrantyMonths) : null;

    const [assignment] = await tx
      .insert(assignmentsTable)
      .values({
        productId: Number(productId),
        clientId: clientId ? Number(clientId) : null,
        walkinName: walkinName || null,
        walkinPhone: walkinPhone || null,
        employeeId: Number(employeeId),
        agentId: agentId ? Number(agentId) : null,
        agentCommission: agentCommission != null ? String(agentCommission) : null,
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
      await tx.update(productsTable)
        .set({ usedMeters: String(newUsed), status: depleted ? "assigned" : "in_stock" })
        .where(eq(productsTable.id, Number(productId)));
    } else {
      await tx.update(productsTable).set({ status: "assigned" }).where(eq(productsTable.id, Number(productId)));
    }

    return { assignment };
  });

  if ("error" in result) {
    return res.status(result.status).json({ error: result.error });
  }

  const rows = await db
    .select()
    .from(assignmentsTable)
    .leftJoin(productsTable, eq(assignmentsTable.productId, productsTable.id))
    .leftJoin(clientsTable, eq(assignmentsTable.clientId, clientsTable.id))
    .leftJoin(employeesTable, eq(assignmentsTable.employeeId, employeesTable.id))
    .where(eq(assignmentsTable.id, result.assignment.id));

  const formatted = formatRow(rows[0]);

  const recipient   = formatted.client?.name ?? formatted.walkinName ?? "Walk-in";
  const productName = formatted.product
    ? [formatted.product.name, formatted.product.brand, formatted.product.model].filter(Boolean).join(" ")
    : "Product";
  const amtLine     = formatted.saleType === "paid" && formatted.amount
    ? `\n💰 Amount: ৳${formatted.amount}` : "\n🎁 Free";
  const wm          = formatted.warrantyMonths ?? 0;
  const warrantyLine = wm > 0 ? `\n🛡️ Warranty: ${wm} month(s) — expires ${formatted.warrantyExpiresOn}` : "";
  sendTelegramNotification(
    `🔌 <b>New Assignment</b>\n` +
    `📦 Product: ${productName}\n` +
    `👤 Client: ${recipient}${amtLine}\n` +
    `📅 Date: ${formatted.installDate}${warrantyLine}`
  );

  res.status(201).json(formatted);
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to create assignment" });
  }
});

// ─── POST /assignments/bulk — atomic multi-product (admin+) ───────────────────
router.post("/assignments/bulk", requirePermission("assignments", "add"), async (req, res) => {
  const { items, clientId, walkinName, walkinPhone, walkinAddress, employeeId, agentId, agentCommission, installDate, notes } = req.body as {
    items: Array<{ productId: number; saleType: "paid" | "free"; amount?: number | null; metersAssigned?: number | null }>;
    clientId?: number | null;
    walkinName?: string;
    walkinPhone?: string;
    walkinAddress?: string;
    employeeId: number;
    agentId?: number | null;
    agentCommission?: number | null;
    installDate: string;
    notes?: string | null;
  };

  try {
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "items array is required" });
  }
  if (!employeeId || !installDate) {
    return res.status(400).json({ error: "employeeId and installDate are required" });
  }
  if (!isValidDate(installDate)) {
    return res.status(400).json({ error: "installDate must be a valid YYYY-MM-DD date" });
  }
  if (!clientId && !walkinName) {
    return res.status(400).json({ error: "Either clientId or walkinName is required" });
  }

  // Reject duplicate productIds in a single bulk request
  const productIds = items.map((i) => i.productId);
  const uniqueIds = new Set(productIds);
  if (uniqueIds.size !== productIds.length) {
    return res.status(400).json({ error: "Duplicate productId entries are not allowed in a bulk request" });
  }

  const result = await db.transaction(async (tx) => {
    // Lock all product rows for update (sorted to prevent deadlock)
    const sortedIds = [...uniqueIds].sort((a, b) => a - b);
    const products = await tx
      .select()
      .from(productsTable)
      .where(inArray(productsTable.id, sortedIds))
      .for("update");

    if (products.length !== sortedIds.length) {
      return { error: "Some products not found", status: 404 };
    }

    const productMap = new Map(products.map((p) => [p.id, p]));

    // Validate all products
    for (const item of items) {
      const product = productMap.get(item.productId)!;
      if (product.status !== "in_stock") {
        return {
          error: `Product "${product.name}" is not in stock`,
          products: [{ id: product.id, name: product.name, status: product.status }],
          status: 409,
        };
      }
      if (isFiberProduct(product)) {
        const meters = Number(item.metersAssigned);
        if (!item.metersAssigned || isNaN(meters) || meters <= 0) {
          return { error: `metersAssigned is required for fiber product "${product.name}"`, status: 400 };
        }
        const remaining = Number(product.lengthMeters ?? 0) - Number(product.usedMeters ?? 0);
        if (meters > remaining) {
          return { error: `Only ${remaining}m remaining on drum "${product.name}" (requested ${meters}m)`, status: 409 };
        }
      }
    }

    // Fetch warranty months per product (can use tx or outer db — read-only)
    const warrantyMap = new Map<number, number>();
    await Promise.all(
      products.map(async (p) => {
        const wm = await getWarrantyMonths(p);
        warrantyMap.set(p.id, wm);
      })
    );

    // Distribute agentCommission equally across items (rounded to 2 decimals; remainder on first item)
    const commissionPerItem: (string | null)[] = items.map(() => null);
    if (agentId && agentCommission != null && agentCommission > 0) {
      const perItem = Math.floor((agentCommission / items.length) * 100) / 100;
      const remainder = Math.round((agentCommission - perItem * items.length) * 100) / 100;
      for (let i = 0; i < items.length; i++) {
        commissionPerItem[i] = String(i === 0 ? perItem + remainder : perItem);
      }
    }

    // Insert all assignments
    const insertedAssignments = await tx
      .insert(assignmentsTable)
      .values(
        items.map((item, i) => {
          const wm = warrantyMap.get(item.productId) ?? 0;
          return {
            productId: item.productId,
            clientId: clientId ? Number(clientId) : null,
            walkinName: walkinName || null,
            walkinPhone: walkinPhone || null,
            walkinAddress: walkinAddress || null,
            employeeId: Number(employeeId),
            agentId: agentId ? Number(agentId) : null,
            agentCommission: commissionPerItem[i],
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

    // Update products inside the same transaction
    for (const item of items) {
      const product = productMap.get(item.productId)!;
      if (isFiberProduct(product)) {
        const addMeters = Number(item.metersAssigned);
        const newUsed   = Number(product.usedMeters ?? 0) + addMeters;
        const depleted  = newUsed >= Number(product.lengthMeters ?? 0);
        await tx.update(productsTable)
          .set({ usedMeters: String(newUsed), status: depleted ? "assigned" : "in_stock" })
          .where(eq(productsTable.id, product.id));
      } else {
        await tx.update(productsTable)
          .set({ status: "assigned" })
          .where(eq(productsTable.id, product.id));
      }
    }

    return { insertedIds: insertedAssignments.map((a) => a.id) };
  });

  if ("error" in result) {
    return res.status(result.status).json({ error: result.error, ...(result as any).products ? { products: (result as any).products } : {} });
  }

  const rows = await db
    .select()
    .from(assignmentsTable)
    .leftJoin(productsTable, eq(assignmentsTable.productId, productsTable.id))
    .leftJoin(clientsTable, eq(assignmentsTable.clientId, clientsTable.id))
    .leftJoin(employeesTable, eq(assignmentsTable.employeeId, employeesTable.id))
    .where(inArray(assignmentsTable.id, result.insertedIds));

  const formatted = rows.map(formatRow);

  const recipient      = formatted[0]?.client?.name ?? formatted[0]?.walkinName ?? "Walk-in";
  const productSummary = formatted
    .map((f) => f.product ? [f.product.name, f.product.brand, f.product.model].filter(Boolean).join(" ") : "Product")
    .slice(0, 5).join(", ") + (formatted.length > 5 ? ` +${formatted.length - 5} more` : "");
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
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to bulk assign" });
  }
});

// ─── GET /assignments/returns/pending ─────────────────────────────────────────
// Products still with a client (assignment.status = 'active') whose client
// account has been deactivated — these need to be physically collected back.
// Free-sale-type items (TJ box, patch cord, etc. given away alongside a paid
// ONU) are flagged separately since they're the ones most often forgotten.
router.get("/assignments/returns/pending", requirePermission("assignments", "view"), async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(assignmentsTable)
      .leftJoin(productsTable, eq(assignmentsTable.productId, productsTable.id))
      .leftJoin(clientsTable, eq(assignmentsTable.clientId, clientsTable.id))
      .leftJoin(employeesTable, eq(assignmentsTable.employeeId, employeesTable.id))
      .where(and(eq(assignmentsTable.status, "active"), eq(clientsTable.status, "inactive")))
      .orderBy(clientsTable.name, assignmentsTable.createdAt);

    const formatted = rows.map(formatRow);
    const summary = {
      totalPending: formatted.length,
      freePending: formatted.filter((a) => a.saleType === "free").length,
      paidPending: formatted.filter((a) => a.saleType === "paid").length,
      clientsWithPending: new Set(formatted.map((a) => a.clientId)).size,
    };
    res.json({ summary, items: formatted });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to fetch pending returns" });
  }
});

// ─── GET /assignments/:id ─────────────────────────────────────────────────────
router.get("/assignments/:id", requirePermission("assignments", "view"), async (req, res) => {
  try {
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
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to fetch assignment" });
  }
});

// ─── PATCH /assignments/:id — (admin+) ───────────────────────────────────────
router.patch("/assignments/:id", requirePermission("assignments", "edit"), async (req, res) => {
  try {
  const id = Number(req.params.id);
  const updates: Record<string, any> = {};
  const allowed = ["saleType", "amount", "installDate", "status", "notes", "walkinName", "walkinPhone", "walkinAddress", "warrantyMonths", "agentId", "agentCommission"];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      if (key === "amount") updates[key] = req.body[key] != null ? String(req.body[key]) : null;
      else if (key === "agentCommission") updates[key] = req.body[key] != null && req.body[key] !== "" ? String(req.body[key]) : null;
      else if (key === "warrantyMonths") updates[key] = clampWarranty(req.body[key]);
      else if (key === "installDate") {
        if (!isValidDate(req.body[key])) {
          return res.status(400).json({ error: "installDate must be a valid YYYY-MM-DD date" });
        }
        updates[key] = req.body[key];
      }
      else updates[key] = req.body[key];
    }
  }

  // Recalculate warrantyExpiresOn if date or months changed
  if (updates.installDate !== undefined || updates.warrantyMonths !== undefined) {
    const [current] = await db.select().from(assignmentsTable).where(eq(assignmentsTable.id, id));
    if (current) {
      const wm      = updates.warrantyMonths !== undefined ? Number(updates.warrantyMonths) : (current.warrantyMonths ?? 0);
      const dateStr = updates.installDate ?? current.installDate;
      updates.warrantyExpiresOn = wm > 0 ? addMonths(dateStr, wm) : null;
    }
  }

  // By default, marking an assignment "returned" restores its product to
  // in_stock. When the return is instead being processed through a new
  // Purchase Entry (the physical unit is re-entered as a fresh "used" stock
  // item so the intake is visible in the Purchase history), pass
  // `restock: false` to skip restoring this original product row — it gets
  // marked "retired" instead so it isn't double-counted alongside the new
  // purchase-entry product representing the same returned unit.
  const restock = req.body.restock !== false;

  await db.transaction(async (tx) => {
    await tx.update(assignmentsTable).set(updates).where(eq(assignmentsTable.id, id));

    if (updates.status === "returned") {
      const [assignment] = await tx.select().from(assignmentsTable).where(eq(assignmentsTable.id, id));
      if (assignment) {
        const [product] = await tx.select().from(productsTable).where(eq(productsTable.id, assignment.productId));
        if (!restock) {
          if (product) {
            await tx.update(productsTable).set({ status: "retired" }).where(eq(productsTable.id, product.id));
          }
        } else if (product && isFiberProduct(product) && assignment.metersAssigned != null) {
          const restored = Math.max(0, Number(product.usedMeters ?? 0) - Number(assignment.metersAssigned));
          await tx.update(productsTable)
            .set({ usedMeters: String(restored), status: "in_stock" })
            .where(eq(productsTable.id, product.id));
        } else if (product) {
          await tx.update(productsTable).set({ status: "in_stock" }).where(eq(productsTable.id, assignment.productId));
        }
      }
    }
  });

  const rows = await db
    .select()
    .from(assignmentsTable)
    .leftJoin(productsTable, eq(assignmentsTable.productId, productsTable.id))
    .leftJoin(clientsTable, eq(assignmentsTable.clientId, clientsTable.id))
    .leftJoin(employeesTable, eq(assignmentsTable.employeeId, employeesTable.id))
    .where(eq(assignmentsTable.id, id));

  if (!rows.length) return res.status(404).json({ error: "Assignment not found" });
  res.json(formatRow(rows[0]));
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to update assignment" });
  }
});

// ─── DELETE /assignments/:id — (super_admin only) ─────────────────────────────
router.delete("/assignments/:id", requirePermission("assignments", "delete"), async (req, res) => {
  try {
    const id = Number(req.params.id);

    await db.transaction(async (tx) => {
      const [assignment] = await tx.select().from(assignmentsTable).where(eq(assignmentsTable.id, id));
      if (assignment && assignment.status !== "returned") {
        const [product] = await tx.select().from(productsTable).where(eq(productsTable.id, assignment.productId));
        if (product) {
          if (isFiberProduct(product) && assignment.metersAssigned != null) {
            const restored = Math.max(0, Number(product.usedMeters ?? 0) - Number(assignment.metersAssigned));
            await tx.update(productsTable)
              .set({ usedMeters: String(restored), status: "in_stock" })
              .where(eq(productsTable.id, product.id));
          } else {
            await tx.update(productsTable).set({ status: "in_stock" }).where(eq(productsTable.id, product.id));
          }
        }
      }
      await tx.delete(assignmentsTable).where(eq(assignmentsTable.id, id));
    });
    res.status(204).send();
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to delete assignment" });
  }
});

export default router;
