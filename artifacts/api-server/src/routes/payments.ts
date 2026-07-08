import { Router } from "express";
import { db } from "@workspace/db";
import { paymentsTable, clientsTable, employeesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requirePermission } from "../lib/permissions";

const router = Router();

// GET /payments — list all payments
router.get("/payments", requirePermission("payments", "view"), async (req, res) => {
  const rows = await db
    .select()
    .from(paymentsTable)
    .orderBy(paymentsTable.createdAt);
  res.json(rows.map((p) => ({
    ...p,
    amount: Number(p.amount),
    discount: Number(p.discount ?? 0),
  })));
});

// POST /payments — record a payment for a group
router.post("/payments", requirePermission("payments", "add"), async (req, res) => {
  const { clientId, walkinName, walkinPhone, employeeId, installDate, amount, discount, method, accountNumber, transactionId, notes, receivedById } = req.body as {
    clientId?: number | null;
    walkinName?: string;
    walkinPhone?: string;
    employeeId: number;
    installDate: string;
    amount: number;
    discount?: number;
    method: "cash" | "bkash" | "nagad" | "bank";
    accountNumber?: string;
    transactionId?: string;
    notes?: string;
    receivedById?: number | null;
  };

  if (!employeeId || !installDate) {
    return res.status(400).json({ error: "employeeId and installDate are required" });
  }
  if (clientId && walkinName) {
    return res.status(400).json({ error: "Provide either clientId or walkinName, not both" });
  }
  if (!clientId && !walkinName) {
    return res.status(400).json({ error: "Either clientId or walkinName is required" });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(installDate)) {
    return res.status(400).json({ error: "installDate must be YYYY-MM-DD" });
  }
  const amtNum = Number(amount ?? 0);
  const discNum = Number(discount ?? 0);
  if (isNaN(amtNum) || amtNum < 0) {
    return res.status(400).json({ error: "amount must be a non-negative number" });
  }
  if (amtNum <= 0 && discNum <= 0) {
    return res.status(400).json({ error: "amount or discount must be greater than 0" });
  }
  if (discount !== undefined && (isNaN(Number(discount)) || Number(discount) < 0)) {
    return res.status(400).json({ error: "discount must be a non-negative number" });
  }
  if (!["cash", "bkash", "nagad", "bank"].includes(method)) {
    return res.status(400).json({ error: "method must be cash, bkash, nagad, or bank" });
  }
  // Account number required only when there is a non-zero cash-transfer amount
  if (amtNum > 0 && method !== "cash" && !accountNumber) {
    return res.status(400).json({ error: "accountNumber is required for non-cash payments" });
  }

  // Verify referenced records exist
  const [emp] = await db.select({ id: employeesTable.id }).from(employeesTable)
    .where(eq(employeesTable.id, Number(employeeId))).limit(1);
  if (!emp) return res.status(400).json({ error: "Employee not found" });

  if (clientId) {
    const [cli] = await db.select({ id: clientsTable.id }).from(clientsTable)
      .where(eq(clientsTable.id, Number(clientId))).limit(1);
    if (!cli) return res.status(400).json({ error: "Client not found" });
  }

  const [inserted] = await db
    .insert(paymentsTable)
    .values({
      clientId: clientId ? Number(clientId) : null,
      walkinName: walkinName || null,
      walkinPhone: walkinPhone || null,
      employeeId: Number(employeeId),
      installDate,
      amount: String(amtNum),
      discount: String(discount ?? 0),
      method,
      accountNumber: accountNumber || null,
      transactionId: transactionId || null,
      notes: notes || null,
      receivedById: receivedById ? Number(receivedById) : null,
    })
    .returning();

  res.status(201).json({ ...inserted, amount: Number(inserted.amount), discount: Number(inserted.discount) });
});

// DELETE /payments/:id — remove a payment record
router.delete("/payments/:id", requirePermission("payments", "delete"), async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
  await db.delete(paymentsTable).where(eq(paymentsTable.id, id));
  res.json({ ok: true });
});

export default router;
