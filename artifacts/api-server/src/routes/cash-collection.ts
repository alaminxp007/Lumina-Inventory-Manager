import { Router } from "express";
import { db } from "@workspace/db";
import { clientsTable, locationsTable } from "@workspace/db";
import { eq, and, asc, inArray } from "drizzle-orm";
import { requirePermission } from "../lib/permissions";

const router = Router();

// ── helpers ──────────────────────────────────────────────────────────────────

function formatClient(c: any) {
  return {
    id: c.id,
    name: c.name,
    clientCode: c.clientCode,
    pppoeId: c.pppoeId,
    phone: c.phone,
    address: c.address,
    monthlyBill: c.monthlyBill != null ? Number(c.monthlyBill) : null,
    status: c.status,
    isCompany: c.isCompany,
    thanaId: c.thanaId,
    locationZoneId: c.locationZoneId,
    locationSubZoneId: c.locationSubZoneId,
    tjBoxId: c.tjBoxId,
    isCashCollection: c.isCashCollection,
    collectionSequence: c.collectionSequence,
    landmark: c.landmark,
    floorFlat: c.floorFlat,
    googlePlusCode: c.googlePlusCode,
    collectionNotes: c.collectionNotes,
  };
}

// ── GET /cash-collection/clients ──────────────────────────────────────────────
// Filter by any combination of thanaId / zoneId / subZoneId / tjBoxId.
// If cashOnly=true, only returns clients with isCashCollection = true.
router.get("/cash-collection/clients", requirePermission("clients", "view"), async (req, res) => {
  const { thanaId, zoneId, subZoneId, tjBoxId, cashOnly } = req.query;

  const conditions = [];
  if (thanaId)   conditions.push(eq(clientsTable.thanaId,           Number(thanaId)));
  if (zoneId)    conditions.push(eq(clientsTable.locationZoneId,    Number(zoneId)));
  if (subZoneId) conditions.push(eq(clientsTable.locationSubZoneId, Number(subZoneId)));
  if (tjBoxId)   conditions.push(eq(clientsTable.tjBoxId,           Number(tjBoxId)));
  if (cashOnly === "true") conditions.push(eq(clientsTable.isCashCollection, true));

  const rows = await db
    .select()
    .from(clientsTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(clientsTable.collectionSequence), asc(clientsTable.name));

  res.json(rows.map(formatClient));
});

// ── PATCH /cash-collection/clients/:id ────────────────────────────────────────
// Update any combination of cash-collection fields for a single client.
router.patch("/cash-collection/clients/:id", requirePermission("clients", "edit"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid client id" });

  const [existing] = await db.select({ id: clientsTable.id }).from(clientsTable).where(eq(clientsTable.id, id)).limit(1);
  if (!existing) return res.status(404).json({ error: "Client not found" });

  const {
    isCashCollection,
    collectionSequence,
    landmark,
    floorFlat,
    googlePlusCode,
    collectionNotes,
  } = req.body as Record<string, any>;

  const updates: Record<string, any> = {};
  if (isCashCollection  !== undefined) updates.isCashCollection  = Boolean(isCashCollection);
  if (collectionSequence !== undefined) updates.collectionSequence = collectionSequence == null ? null : Number(collectionSequence);
  if (landmark          !== undefined) updates.landmark          = landmark          ?? null;
  if (floorFlat         !== undefined) updates.floorFlat         = floorFlat         ?? null;
  if (googlePlusCode    !== undefined) updates.googlePlusCode    = googlePlusCode    ?? null;
  if (collectionNotes   !== undefined) updates.collectionNotes   = collectionNotes   ?? null;

  if (Object.keys(updates).length === 0) return res.status(400).json({ error: "No fields to update" });

  const [updated] = await db.update(clientsTable).set(updates).where(eq(clientsTable.id, id)).returning();
  res.json(formatClient(updated));
});

// ── PATCH /cash-collection/sequence ───────────────────────────────────────────
// Bulk-update collectionSequence for a list of clients.
// Body: { items: [{ id: number; sequence: number }] }
router.patch("/cash-collection/sequence", requirePermission("clients", "edit"), async (req, res) => {
  const { items } = req.body as { items?: { id: number; sequence: number }[] };
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "items array is required" });
  }

  await db.transaction(async (tx) => {
    for (const { id, sequence } of items) {
      await tx
        .update(clientsTable)
        .set({ collectionSequence: Number(sequence) })
        .where(eq(clientsTable.id, Number(id)));
    }
  });

  res.json({ updated: items.length });
});

// ── GET /cash-collection/locations ───────────────────────────────────────────
// Convenience: return all locations (so the filter dropdowns can be built
// client-side in one request instead of cascading calls).
router.get("/cash-collection/locations", requirePermission("clients", "view"), async (req, res) => {
  const rows = await db
    .select()
    .from(locationsTable)
    .orderBy(locationsTable.level, locationsTable.name);
  res.json(rows.map((l) => ({ id: l.id, name: l.name, level: l.level, parentId: l.parentId ?? null })));
});

export default router;
