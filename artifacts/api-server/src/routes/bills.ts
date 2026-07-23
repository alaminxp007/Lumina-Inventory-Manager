import { Router } from "express";
import { db } from "@workspace/db";
import { clientBillsTable, clientsTable, employeesTable } from "@workspace/db";
import { eq, and, desc, inArray, sql } from "drizzle-orm";
import { requirePermission } from "../lib/permissions";

const router = Router();

// ── Helpers ──────────────────────────────────────────────────────────────────

export function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function fmtBill(b: any) {
  return {
    id: b.id,
    clientId: b.clientId,
    billingMonth: b.billingMonth,
    amount: Number(b.amount),
    status: b.status,
    paidAt: b.paidAt?.toISOString() ?? null,
    paidById: b.paidById ?? null,
    paidByName: b.paidByName ?? null,
    paymentMethod: b.paymentMethod ?? null,
    transactionId: b.transactionId ?? null,
    notes: b.notes ?? null,
    createdAt: b.createdAt?.toISOString(),
    // joined fields
    clientName: b.clientName ?? null,
    clientCode: b.clientCode ?? null,
    clientPhone: b.clientPhone ?? null,
    clientPackage: b.clientPackage ?? null,
  };
}

// ── Auto-generate bills for a given month ─────────────────────────────────────
// Finds all active clients with a monthlyBill set and inserts a bill for each
// that doesn't already have one. Safe to call multiple times (upsert-style).
export async function autoGenerateBills(month: string) {
  const activeClients = await db
    .select({ id: clientsTable.id, monthlyBill: clientsTable.monthlyBill })
    .from(clientsTable)
    .where(and(eq(clientsTable.status, "active"), sql`${clientsTable.monthlyBill} IS NOT NULL AND ${clientsTable.monthlyBill}::numeric > 0`));

  if (activeClients.length === 0) return 0;

  // Find which clients already have a bill for this month
  const clientIds = activeClients.map((c) => c.id);
  const existing = await db
    .select({ clientId: clientBillsTable.clientId })
    .from(clientBillsTable)
    .where(and(eq(clientBillsTable.billingMonth, month), inArray(clientBillsTable.clientId, clientIds)));

  const existingSet = new Set(existing.map((e) => e.clientId));
  const toInsert = activeClients.filter((c) => !existingSet.has(c.id));

  if (toInsert.length === 0) return 0;

  await db.insert(clientBillsTable).values(
    toInsert.map((c) => ({
      clientId: c.id,
      billingMonth: month,
      amount: String(c.monthlyBill),
      status: "unpaid" as const,
    }))
  );

  return toInsert.length;
}

// ── GET /bills — list bills (with optional filters) ──────────────────────────
// Query params: ?clientId=N  ?month=YYYY-MM  ?status=unpaid|paid
router.get("/bills", requirePermission("payments", "view"), async (req, res) => {
  try {
    const { clientId, month, status } = req.query;

    const conditions: any[] = [];
    if (clientId) conditions.push(eq(clientBillsTable.clientId, Number(clientId)));
    if (month) conditions.push(eq(clientBillsTable.billingMonth, String(month)));
    if (status) conditions.push(eq(clientBillsTable.status, String(status) as any));

    // Join clients for display info
    const paidByEmp = employeesTable;
    const rows = await db
      .select({
        id: clientBillsTable.id,
        clientId: clientBillsTable.clientId,
        billingMonth: clientBillsTable.billingMonth,
        amount: clientBillsTable.amount,
        status: clientBillsTable.status,
        paidAt: clientBillsTable.paidAt,
        paidById: clientBillsTable.paidById,
        paidByName: paidByEmp.name,
        paymentMethod: clientBillsTable.paymentMethod,
        transactionId: clientBillsTable.transactionId,
        notes: clientBillsTable.notes,
        createdAt: clientBillsTable.createdAt,
        clientName: clientsTable.name,
        clientCode: clientsTable.clientCode,
        clientPhone: clientsTable.phone,
        clientPackage: clientsTable.package,
      })
      .from(clientBillsTable)
      .leftJoin(clientsTable, eq(clientBillsTable.clientId, clientsTable.id))
      .leftJoin(paidByEmp, eq(clientBillsTable.paidById, paidByEmp.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(clientBillsTable.billingMonth), clientBillsTable.clientId);

    res.json(rows.map(fmtBill));
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to fetch bills" });
  }
});

// ── GET /bills/summary — due count + amount for dashboard ────────────────────
// Optional ?month=YYYY-MM to scope to a single billing month (defaults to all-time
// for backward compatibility with the Bills page header widget).
router.get("/bills/summary", requirePermission("payments", "view"), async (req, res) => {
  try {
    const { month } = req.query;

    const rows = await db
      .select({
        status: clientBillsTable.status,
        count: sql<number>`count(*)::int`,
        total: sql<number>`coalesce(sum(${clientBillsTable.amount}::numeric), 0)`,
      })
      .from(clientBillsTable)
      .where(month ? eq(clientBillsTable.billingMonth, String(month)) : undefined)
      .groupBy(clientBillsTable.status);

    const summary = { unpaid: { count: 0, total: 0 }, paid: { count: 0, total: 0 } };
    for (const r of rows) {
      summary[r.status as "unpaid" | "paid"] = { count: Number(r.count), total: Number(r.total) };
    }
    res.json(summary);
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to fetch summary" });
  }
});

// ── GET /bills/trend — last N months paid vs unpaid billed totals ────────────
router.get("/bills/trend", requirePermission("payments", "view"), async (req, res) => {
  try {
    const months = Math.min(Number(req.query.months) || 6, 12);

    const rows = await db
      .select({
        month: clientBillsTable.billingMonth,
        status: clientBillsTable.status,
        total: sql<number>`coalesce(sum(${clientBillsTable.amount}::numeric), 0)`,
      })
      .from(clientBillsTable)
      .groupBy(clientBillsTable.billingMonth, clientBillsTable.status);

    const byMonth = new Map<string, { paid: number; unpaid: number }>();
    for (const r of rows) {
      const entry = byMonth.get(r.month) ?? { paid: 0, unpaid: 0 };
      if (r.status === "paid") entry.paid = Number(r.total);
      if (r.status === "unpaid") entry.unpaid = Number(r.total);
      byMonth.set(r.month, entry);
    }

    const result = [];
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(1); // prevent day-overflow (e.g. Jan 31 → Feb 31 → Mar 3)
      d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleString("default", { month: "short", year: "2-digit" });
      const entry = byMonth.get(key) ?? { paid: 0, unpaid: 0 };
      result.push({ month: label, paid: entry.paid, unpaid: entry.unpaid, total: entry.paid + entry.unpaid });
    }

    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to fetch trend" });
  }
});

// ── POST /bills/generate — generate bills for a month ────────────────────────
// Body: { month?: "YYYY-MM" }  — defaults to current month
router.post("/bills/generate", requirePermission("payments", "add"), async (req, res) => {
  try {
    const month: string = req.body?.month || currentMonth();
    if (!/^\d{4}-\d{2}$/.test(month)) {
      return res.status(400).json({ error: "month must be YYYY-MM" });
    }

    const generated = await autoGenerateBills(month);
    res.json({ ok: true, month, generated });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to generate bills" });
  }
});

// ── PATCH /bills/:id/pay — mark a bill as paid ───────────────────────────────
router.patch("/bills/:id/pay", requirePermission("payments", "add"), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const user = (req as any).user;
    const { method, transactionId, notes } = req.body ?? {};

    const [bill] = await db.select().from(clientBillsTable).where(eq(clientBillsTable.id, id));
    if (!bill) return res.status(404).json({ error: "Bill not found" });
    if (bill.status === "paid") return res.status(400).json({ error: "Bill already paid" });

    const [updated] = await db
      .update(clientBillsTable)
      .set({
        status: "paid",
        paidAt: new Date(),
        paidById: user?.id ?? null,
        paymentMethod: method ?? "cash",
        transactionId: transactionId ?? null,
        notes: notes ?? null,
      })
      .where(eq(clientBillsTable.id, id))
      .returning();

    res.json(fmtBill({ ...updated, paidByName: null }));
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to mark bill as paid" });
  }
});

// ── PATCH /bills/:id/unpay — revert a paid bill back to unpaid ───────────────
router.patch("/bills/:id/unpay", requirePermission("payments", "edit"), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [bill] = await db.select().from(clientBillsTable).where(eq(clientBillsTable.id, id));
    if (!bill) return res.status(404).json({ error: "Bill not found" });

    const [updated] = await db
      .update(clientBillsTable)
      .set({ status: "unpaid", paidAt: null, paidById: null, paymentMethod: null, transactionId: null })
      .where(eq(clientBillsTable.id, id))
      .returning();

    res.json(fmtBill({ ...updated, paidByName: null }));
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to revert bill" });
  }
});

// ── DELETE /bills/:id — delete a bill ────────────────────────────────────────
router.delete("/bills/:id", requirePermission("payments", "edit"), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [row] = await db.delete(clientBillsTable).where(eq(clientBillsTable.id, id)).returning();
    if (!row) return res.status(404).json({ error: "Bill not found" });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to delete bill" });
  }
});

export default router;
