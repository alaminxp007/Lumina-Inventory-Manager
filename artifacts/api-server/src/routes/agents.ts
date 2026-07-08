import { Router } from "express";
import { db } from "@workspace/db";
import { agentsTable, agentPaymentsTable, assignmentsTable, clientsTable, productsTable } from "@workspace/db";
import { eq, isNotNull, and } from "drizzle-orm";
import { requirePermission } from "../lib/permissions";

const router = Router();

function calcCommission(agent: { commissionType: string; commissionValue: string | number }, amount: number): number {
  if (agent.commissionType === "percent") {
    return Math.round(amount * Number(agent.commissionValue)) / 100;
  }
  return Number(agent.commissionValue);
}

function formatAgent(agent: any) {
  return { ...agent, commissionValue: Number(agent.commissionValue) };
}

function formatPayment(p: any) {
  return { ...p, commissionAmount: Number(p.commissionAmount), salesAmount: Number(p.salesAmount ?? 0) };
}

// GET /agents — list all agents with commission summary
router.get("/agents", requirePermission("agents", "view"), async (_req, res) => {
  const [agents, allSales, allPayments] = await Promise.all([
    db.select().from(agentsTable).orderBy(agentsTable.createdAt),
    db
      .select({
        id: assignmentsTable.id,
        agentId: assignmentsTable.agentId,
        amount: assignmentsTable.amount,
        agentCommission: assignmentsTable.agentCommission,
        installDate: assignmentsTable.installDate,
        clientId: assignmentsTable.clientId,
        walkinName: assignmentsTable.walkinName,
      })
      .from(assignmentsTable)
      .where(and(isNotNull(assignmentsTable.agentId), eq(assignmentsTable.saleType, "paid"), eq(assignmentsTable.status, "active"))),
    db.select().from(agentPaymentsTable),
  ]);

  const result = agents.map((agent) => {
    const sales = allSales.filter((s) => s.agentId === agent.id);
    const payments = allPayments.filter((p) => p.agentId === agent.id);
    const totalSales = sales.reduce((sum, s) => sum + Number(s.amount ?? 0), 0);
    const totalCommission = sales.reduce((sum, s) =>
      sum + (s.agentCommission != null ? Number(s.agentCommission) : calcCommission(agent, Number(s.amount ?? 0))), 0);
    const totalPaid = payments.reduce((sum, p) => sum + Number(p.commissionAmount), 0);
    return {
      ...formatAgent(agent),
      salesCount: sales.length,
      totalSales: Math.round(totalSales * 100) / 100,
      totalCommission: Math.round(totalCommission * 100) / 100,
      totalPaid: Math.round(totalPaid * 100) / 100,
      totalDue: Math.max(0, Math.round((totalCommission - totalPaid) * 100) / 100),
    };
  });

  res.json(result);
});

// POST /agents — create agent
router.post("/agents", requirePermission("agents", "add"), async (req, res) => {
  const { name, phone, email, type, employeeId, commissionType, commissionValue, notes, status } = req.body as {
    name: string;
    phone?: string;
    email?: string;
    type?: "employee" | "external";
    employeeId?: number | null;
    commissionType?: "percent" | "fixed";
    commissionValue?: number;
    notes?: string;
    status?: "active" | "inactive";
  };

  if (!name) return res.status(400).json({ error: "name is required" });

  const [agent] = await db
    .insert(agentsTable)
    .values({
      name,
      phone: phone || null,
      email: email || null,
      type: type ?? "external",
      employeeId: employeeId || null,
      commissionType: commissionType ?? "percent",
      commissionValue: String(commissionValue ?? 0),
      notes: notes || null,
      status: status ?? "active",
    })
    .returning();

  res.status(201).json(formatAgent(agent));
});

// GET /agents/:id — agent detail with full sales and payments
router.get("/agents/:id", requirePermission("agents", "view"), async (req, res) => {
  const id = Number(req.params.id);
  const [agent] = await db.select().from(agentsTable).where(eq(agentsTable.id, id));
  if (!agent) return res.status(404).json({ error: "Agent not found" });

  const [sales, payments] = await Promise.all([
    db
      .select({
        id: assignmentsTable.id,
        agentId: assignmentsTable.agentId,
        amount: assignmentsTable.amount,
        agentCommission: assignmentsTable.agentCommission,
        installDate: assignmentsTable.installDate,
        clientId: assignmentsTable.clientId,
        walkinName: assignmentsTable.walkinName,
        walkinPhone: assignmentsTable.walkinPhone,
        status: assignmentsTable.status,
        saleType: assignmentsTable.saleType,
        createdAt: assignmentsTable.createdAt,
        productName:  productsTable.name,
        productBrand: productsTable.brand,
        productModel: productsTable.model,
      })
      .from(assignmentsTable)
      .leftJoin(productsTable, eq(assignmentsTable.productId, productsTable.id))
      .where(and(eq(assignmentsTable.agentId, id), eq(assignmentsTable.saleType, "paid"), eq(assignmentsTable.status, "active"))),
    db.select().from(agentPaymentsTable).where(eq(agentPaymentsTable.agentId, id)).orderBy(agentPaymentsTable.createdAt),
  ]);

  const totalSales = sales.reduce((sum, s) => sum + Number(s.amount ?? 0), 0);
  const totalCommission = sales.reduce((sum, s) =>
    sum + (s.agentCommission != null ? Number(s.agentCommission) : calcCommission(agent, Number(s.amount ?? 0))), 0);
  const totalPaid = payments.reduce((sum, p) => sum + Number(p.commissionAmount), 0);

  res.json({
    ...formatAgent(agent),
    salesCount: sales.length,
    totalSales: Math.round(totalSales * 100) / 100,
    totalCommission: Math.round(totalCommission * 100) / 100,
    totalPaid: Math.round(totalPaid * 100) / 100,
    totalDue: Math.max(0, Math.round((totalCommission - totalPaid) * 100) / 100),
    sales: sales.map((s) => ({
      ...s,
      amount: Number(s.amount ?? 0),
      commission: Math.round((s.agentCommission != null ? Number(s.agentCommission) : calcCommission(agent, Number(s.amount ?? 0))) * 100) / 100,
    })),
    payments: payments.map(formatPayment),
  });
});

// PATCH /agents/:id — update agent
router.patch("/agents/:id", requirePermission("agents", "edit"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid agent id" });
  const allowed = ["name", "phone", "email", "type", "employeeId", "commissionType", "commissionValue", "notes", "status"];
  const updates: Record<string, any> = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      updates[key] = key === "commissionValue" ? String(req.body[key]) : req.body[key] === "" ? null : req.body[key];
    }
  }
  const [agent] = await db.update(agentsTable).set(updates).where(eq(agentsTable.id, id)).returning();
  if (!agent) return res.status(404).json({ error: "Agent not found" });
  res.json(formatAgent(agent));
});

// DELETE /agents/:id — delete agent
router.delete("/agents/:id", requirePermission("agents", "delete"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid agent id" });
  const [deleted] = await db.delete(agentsTable).where(eq(agentsTable.id, id)).returning();
  if (!deleted) return res.status(404).json({ error: "Agent not found" });
  res.json({ success: true });
});

// GET /agent-payments — list payments, optionally filtered by agentId
router.get("/agent-payments", requirePermission("agents", "view"), async (req, res) => {
  const { agentId } = req.query;
  const conditions = [];
  if (agentId) conditions.push(eq(agentPaymentsTable.agentId, Number(agentId)));

  const payments = await db
    .select()
    .from(agentPaymentsTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(agentPaymentsTable.createdAt);

  res.json(payments.map(formatPayment));
});

// POST /agent-payments — record commission payment
router.post("/agent-payments", requirePermission("agents", "add"), async (req, res) => {
  const { agentId, period, salesAmount, commissionAmount, method, accountNumber, transactionId, notes, paidAt } = req.body as {
    agentId: number;
    period: string;
    salesAmount?: number;
    commissionAmount: number;
    method?: "cash" | "bkash" | "nagad" | "bank";
    accountNumber?: string;
    transactionId?: string;
    notes?: string;
    paidAt?: string;
  };

  if (!agentId || !commissionAmount) return res.status(400).json({ error: "agentId and commissionAmount are required" });

  const [payment] = await db
    .insert(agentPaymentsTable)
    .values({
      agentId,
      period: period || new Date().toISOString().slice(0, 7),
      salesAmount: String(salesAmount ?? 0),
      commissionAmount: String(commissionAmount),
      method: method ?? "cash",
      accountNumber: accountNumber || null,
      transactionId: transactionId || null,
      notes: notes || null,
      paidAt: paidAt ? new Date(paidAt) : new Date(),
    })
    .returning();

  res.status(201).json(formatPayment(payment));
});

// DELETE /agent-payments/:id — delete a payment
router.delete("/agent-payments/:id", requirePermission("agents", "delete"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid payment id" });
  const [deleted] = await db.delete(agentPaymentsTable).where(eq(agentPaymentsTable.id, id)).returning();
  if (!deleted) return res.status(404).json({ error: "Payment not found" });
  res.json({ success: true });
});

export default router;
