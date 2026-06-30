import { Router } from "express";
import { db } from "@workspace/db";
import { employeesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import crypto from "crypto";

const router = Router();

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "isp_salt_2024").digest("hex");
}

function formatEmployee(e: any) {
  return {
    id: e.id,
    name: e.name,
    phone: e.phone,
    email: e.email,
    role: e.role,
    status: e.status,
    createdAt: e.createdAt?.toISOString(),
  };
}

router.get("/employees", async (req, res) => {
  const { status } = req.query;
  const conditions = [];
  if (status) conditions.push(eq(employeesTable.status, status as string));

  const employees = await db
    .select()
    .from(employeesTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(employeesTable.createdAt);

  res.json(employees.map(formatEmployee));
});

router.post("/employees", async (req, res) => {
  const { name, phone, email, role, status, password } = req.body;
  const passwordHash = hashPassword(password ?? "changeme123");
  const [employee] = await db
    .insert(employeesTable)
    .values({ name, phone, email, role: role ?? "employee", status: status ?? "active", passwordHash })
    .returning();
  res.status(201).json(formatEmployee(employee));
});

router.get("/employees/:id", async (req, res) => {
  const id = Number(req.params.id);
  const [employee] = await db.select().from(employeesTable).where(eq(employeesTable.id, id));
  if (!employee) return res.status(404).json({ error: "Employee not found" });
  res.json(formatEmployee(employee));
});

router.patch("/employees/:id", async (req, res) => {
  const id = Number(req.params.id);
  const updates: Record<string, any> = {};
  const allowed = ["name", "phone", "email", "role", "status"];
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }
  if (req.body.password) {
    updates.passwordHash = hashPassword(req.body.password);
  }

  const [employee] = await db.update(employeesTable).set(updates).where(eq(employeesTable.id, id)).returning();
  if (!employee) return res.status(404).json({ error: "Employee not found" });
  res.json(formatEmployee(employee));
});

router.delete("/employees/:id", async (req, res) => {
  const id = Number(req.params.id);
  await db.delete(employeesTable).where(eq(employeesTable.id, id));
  res.status(204).send();
});

export default router;
