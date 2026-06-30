import { Router } from "express";
import { db } from "@workspace/db";
import { vendorsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/vendors", async (_req, res) => {
  const vendors = await db.select().from(vendorsTable).orderBy(vendorsTable.createdAt);
  const result = vendors.map((v) => ({
    ...v,
    createdAt: v.createdAt?.toISOString(),
  }));
  res.json(result);
});

router.post("/vendors", async (req, res) => {
  const { name, phone, email, address, companyName } = req.body;
  if (!name || !phone || !email || !address || !companyName) {
    return res.status(400).json({ error: "All fields are required" });
  }

  const [vendor] = await db
    .insert(vendorsTable)
    .values({ name, phone, email, address, companyName })
    .returning();

  res.status(201).json({ ...vendor, createdAt: vendor.createdAt?.toISOString() });
});

router.get("/vendors/:id", async (req, res) => {
  const id = Number(req.params.id);
  const [vendor] = await db.select().from(vendorsTable).where(eq(vendorsTable.id, id));
  if (!vendor) return res.status(404).json({ error: "Vendor not found" });
  res.json({ ...vendor, createdAt: vendor.createdAt?.toISOString() });
});

router.patch("/vendors/:id", async (req, res) => {
  const id = Number(req.params.id);
  const { name, phone, email, address, companyName } = req.body;
  const [vendor] = await db
    .update(vendorsTable)
    .set({ ...(name && { name }), ...(phone && { phone }), ...(email && { email }), ...(address && { address }), ...(companyName && { companyName }) })
    .where(eq(vendorsTable.id, id))
    .returning();
  if (!vendor) return res.status(404).json({ error: "Vendor not found" });
  res.json({ ...vendor, createdAt: vendor.createdAt?.toISOString() });
});

router.delete("/vendors/:id", async (req, res) => {
  const id = Number(req.params.id);
  await db.delete(vendorsTable).where(eq(vendorsTable.id, id));
  res.status(204).send();
});

export default router;
