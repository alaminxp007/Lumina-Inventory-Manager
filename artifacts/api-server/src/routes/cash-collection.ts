import { Router } from "express";
import { db } from "@workspace/db";
import {
  clientsTable, locationsTable, cashCollectionLogsTable,
  cashCollectionAssignmentsTable, employeesTable,
} from "@workspace/db";
import { eq, and, asc, gte } from "drizzle-orm";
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
    package: c.package ?? null,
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
    latitude: c.latitude ?? null,
    longitude: c.longitude ?? null,
  };
}

// ── GET /cash-collection/clients ──────────────────────────────────────────────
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
router.patch("/cash-collection/clients/:id", requirePermission("clients", "edit"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid client id" });

  const [existing] = await db.select({ id: clientsTable.id }).from(clientsTable).where(eq(clientsTable.id, id)).limit(1);
  if (!existing) return res.status(404).json({ error: "Client not found" });

  const {
    isCashCollection, collectionSequence, landmark,
    floorFlat, googlePlusCode, collectionNotes,
  } = req.body as Record<string, any>;

  const updates: Record<string, any> = {};
  if (isCashCollection   !== undefined) updates.isCashCollection   = Boolean(isCashCollection);
  if (collectionSequence !== undefined) updates.collectionSequence = collectionSequence == null ? null : Number(collectionSequence);
  if (landmark           !== undefined) updates.landmark           = landmark           ?? null;
  if (floorFlat          !== undefined) updates.floorFlat          = floorFlat          ?? null;
  if (googlePlusCode     !== undefined) updates.googlePlusCode     = googlePlusCode     ?? null;
  if (collectionNotes    !== undefined) updates.collectionNotes    = collectionNotes    ?? null;

  if (Object.keys(updates).length === 0) return res.status(400).json({ error: "No fields to update" });

  const [updated] = await db.update(clientsTable).set(updates).where(eq(clientsTable.id, id)).returning();
  res.json(formatClient(updated));
});

// ── PATCH /cash-collection/sequence ───────────────────────────────────────────
router.patch("/cash-collection/sequence", requirePermission("clients", "edit"), async (req, res) => {
  const { items } = req.body as { items?: { id: number; sequence: number }[] };
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "items array is required" });
  }

  await db.transaction(async (tx) => {
    for (const { id, sequence } of items) {
      await tx.update(clientsTable).set({ collectionSequence: Number(sequence) }).where(eq(clientsTable.id, Number(id)));
    }
  });

  res.json({ updated: items.length });
});

// ── POST /cash-collection/clients/:id/collect ─────────────────────────────────
router.post("/cash-collection/clients/:id/collect", requirePermission("clients", "view"), async (req, res) => {
  const clientId = Number(req.params.id);
  if (!Number.isInteger(clientId)) return res.status(400).json({ error: "Invalid client id" });

  const [existing] = await db.select({ id: clientsTable.id }).from(clientsTable).where(eq(clientsTable.id, clientId)).limit(1);
  if (!existing) return res.status(404).json({ error: "Client not found" });

  const collectedById = (req as any).user?.id ?? null;

  const [log] = await db
    .insert(cashCollectionLogsTable)
    .values({ clientId, collectedById, notes: (req.body as any)?.notes ?? null })
    .returning();

  res.status(201).json({ id: log.id, clientId: log.clientId, collectedAt: log.collectedAt });
});

// ── GET /cash-collection/collected-today ──────────────────────────────────────
router.get("/cash-collection/collected-today", requirePermission("clients", "view"), async (req, res) => {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const rows = await db
    .select({ clientId: cashCollectionLogsTable.clientId })
    .from(cashCollectionLogsTable)
    .where(gte(cashCollectionLogsTable.collectedAt, todayStart));

  const ids = [...new Set(rows.map((r) => r.clientId))];
  res.json(ids);
});

// ── GET /cash-collection/assignments ─────────────────────────────────────────
// Get the assigned collector for a location (tjBoxId or any location level).
// Returns null if no assignment exists.
router.get("/cash-collection/assignments", requirePermission("clients", "view"), async (req, res) => {
  const locationId = Number(req.query.locationId);
  if (!locationId) return res.status(400).json({ error: "locationId is required" });

  const [row] = await db
    .select({
      id: cashCollectionAssignmentsTable.id,
      locationId: cashCollectionAssignmentsTable.locationId,
      collectorId: cashCollectionAssignmentsTable.collectorId,
      assignedAt: cashCollectionAssignmentsTable.assignedAt,
      collectorName: employeesTable.name,
      collectorPhone: employeesTable.phone,
      collectorRole: employeesTable.role,
    })
    .from(cashCollectionAssignmentsTable)
    .leftJoin(employeesTable, eq(cashCollectionAssignmentsTable.collectorId, employeesTable.id))
    .where(eq(cashCollectionAssignmentsTable.locationId, locationId))
    .limit(1);

  res.json(row ?? null);
});

// ── POST /cash-collection/assignments ────────────────────────────────────────
// Assign (or re-assign) a collector to a location.
// Upserts: one location can only have one collector at a time.
router.post("/cash-collection/assignments", requirePermission("clients", "edit"), async (req, res) => {
  const { locationId, collectorId } = req.body as { locationId?: number; collectorId?: number | null };

  if (!locationId) return res.status(400).json({ error: "locationId is required" });

  // If collectorId is null/missing, remove assignment
  if (!collectorId) {
    await db
      .delete(cashCollectionAssignmentsTable)
      .where(eq(cashCollectionAssignmentsTable.locationId, locationId));
    return res.json({ removed: true });
  }

  const assignedById = (req as any).user?.id ?? null;

  // Check collector exists
  const [emp] = await db.select({ id: employeesTable.id }).from(employeesTable).where(eq(employeesTable.id, collectorId)).limit(1);
  if (!emp) return res.status(404).json({ error: "Employee not found" });

  // Upsert: delete old, insert new
  await db.delete(cashCollectionAssignmentsTable).where(eq(cashCollectionAssignmentsTable.locationId, locationId));
  const [assignment] = await db
    .insert(cashCollectionAssignmentsTable)
    .values({ locationId, collectorId, assignedById })
    .returning();

  // Return with collector name
  const [full] = await db
    .select({
      id: cashCollectionAssignmentsTable.id,
      locationId: cashCollectionAssignmentsTable.locationId,
      collectorId: cashCollectionAssignmentsTable.collectorId,
      assignedAt: cashCollectionAssignmentsTable.assignedAt,
      collectorName: employeesTable.name,
      collectorPhone: employeesTable.phone,
      collectorRole: employeesTable.role,
    })
    .from(cashCollectionAssignmentsTable)
    .leftJoin(employeesTable, eq(cashCollectionAssignmentsTable.collectorId, employeesTable.id))
    .where(eq(cashCollectionAssignmentsTable.id, assignment.id))
    .limit(1);

  res.status(201).json(full);
});

// ── GET /cash-collection/employees ───────────────────────────────────────────
// Returns all active employees — used to populate the collector dropdown.
router.get("/cash-collection/employees", requirePermission("clients", "view"), async (req, res) => {
  const rows = await db
    .select({ id: employeesTable.id, name: employeesTable.name, phone: employeesTable.phone, role: employeesTable.role })
    .from(employeesTable)
    .where(eq(employeesTable.status, "active"))
    .orderBy(asc(employeesTable.name));
  res.json(rows);
});

// ── GET /cash-collection/today-progress ──────────────────────────────────────
// Today's collection progress grouped by route (top-level zone/thana location).
// A "route" is the client's thana (falls back to legacy zone text) since that's
// the level collectors are usually assigned to.
router.get("/cash-collection/today-progress", requirePermission("clients", "view"), async (_req, res) => {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const [cashClients, collectedRows, locations] = await Promise.all([
    db
      .select({
        id: clientsTable.id,
        monthlyBill: clientsTable.monthlyBill,
        thanaId: clientsTable.thanaId,
        zone: clientsTable.zone,
      })
      .from(clientsTable)
      .where(and(eq(clientsTable.isCashCollection, true), eq(clientsTable.status, "active"))),
    db
      .select({ clientId: cashCollectionLogsTable.clientId })
      .from(cashCollectionLogsTable)
      .where(gte(cashCollectionLogsTable.collectedAt, todayStart)),
    db.select({ id: locationsTable.id, name: locationsTable.name }).from(locationsTable),
  ]);

  const collectedIds = new Set(collectedRows.map((r) => r.clientId));
  const locationName = new Map(locations.map((l) => [l.id, l.name]));

  const byRoute = new Map<string, { expected: number; collected: number; totalClients: number; collectedClients: number }>();
  let expected = 0, collected = 0, collectedClients = 0;

  for (const c of cashClients) {
    const bill = c.monthlyBill != null ? Number(c.monthlyBill) : 0;
    const route = (c.thanaId != null ? locationName.get(c.thanaId) : null) ?? c.zone ?? "Unassigned";
    const entry = byRoute.get(route) ?? { expected: 0, collected: 0, totalClients: 0, collectedClients: 0 };
    entry.expected += bill;
    entry.totalClients += 1;
    expected += bill;
    if (collectedIds.has(c.id)) {
      entry.collected += bill;
      entry.collectedClients += 1;
      collected += bill;
      collectedClients += 1;
    }
    byRoute.set(route, entry);
  }

  res.json({
    expected,
    collected,
    totalClients: cashClients.length,
    collectedClients,
    routes: [...byRoute.entries()]
      .map(([route, v]) => ({ route, ...v }))
      .sort((a, b) => b.expected - a.expected),
  });
});

// ── GET /cash-collection/locations ───────────────────────────────────────────
router.get("/cash-collection/locations", requirePermission("clients", "view"), async (req, res) => {
  const rows = await db
    .select()
    .from(locationsTable)
    .orderBy(locationsTable.level, locationsTable.name);
  res.json(rows.map((l) => ({ id: l.id, name: l.name, level: l.level, parentId: l.parentId ?? null })));
});

export default router;
