import { Router } from "express";
import { db } from "@workspace/db";
import { clientsTable, assignmentsTable, productsTable, employeesTable, locationsTable } from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";
import { requirePermission } from "../lib/permissions";
import { autoGenerateBills, currentMonth } from "./bills";

const router = Router();

const LOCATION_FIELDS = ["districtId", "thanaId", "locationZoneId", "locationSubZoneId", "tjBoxId"] as const;
// Each field must hold a location row of exactly this level, and each level
// must be the direct child of the previous one — enforces the same
// District > Thana > Zone > Sub-Zone > TJ/Box chain the /locations route uses.
const LOCATION_FIELD_LEVELS: Record<(typeof LOCATION_FIELDS)[number], string> = {
  districtId: "district",
  thanaId: "thana",
  locationZoneId: "zone",
  locationSubZoneId: "sub_zone",
  tjBoxId: "tj_box",
};

// Validates that the supplied location IDs (a) exist, (b) are at the level
// their field name implies, and (c) form an unbroken parent chain. Returns
// an error string if invalid, or null if the chain (which may be partially
// filled, e.g. district+thana with no zone) is consistent.
async function validateLocationChain(updates: Record<string, number | null>): Promise<string | null> {
  const ids = LOCATION_FIELDS.map((f) => updates[f]).filter((v): v is number => v != null);
  if (ids.length === 0) return null;

  const rows = await db.select().from(locationsTable).where(inArray(locationsTable.id, ids));
  const byId = new Map(rows.map((r) => [r.id, r]));

  let expectedParentId: number | null = null;
  for (const field of LOCATION_FIELDS) {
    const id = updates[field];
    if (id === undefined) continue;
    if (id === null) {
      // Once a level is missing, all deeper levels must also be missing.
      expectedParentId = "stop" as any;
      continue;
    }
    if (expectedParentId === ("stop" as any)) {
      return "Location hierarchy has a gap — fill in each level before selecting a deeper one";
    }
    const loc = byId.get(id);
    if (!loc) return `Location ${id} not found`;
    if (loc.level !== LOCATION_FIELD_LEVELS[field]) {
      return `${field} must reference a ${LOCATION_FIELD_LEVELS[field].replace("_", "-")} location`;
    }
    if (expectedParentId !== null && loc.parentId !== expectedParentId) {
      return "Location hierarchy selections do not form a valid parent chain";
    }
    expectedParentId = id;
  }
  return null;
}

function formatClient(c: any, locMap?: Map<number, { id: number; name: string; level: string }>) {
  const resolveLoc = (id: number | null | undefined) =>
    id != null ? locMap?.get(id) ?? null : null;

  return {
    id: c.id,
    name: c.name,
    clientCode: c.clientCode ?? null,
    pppoeId: c.pppoeId ?? null,
    package: c.package ?? null,
    monthlyBill: c.monthlyBill != null ? Number(c.monthlyBill) : null,
    phone: c.phone,
    address: c.address,
    email: c.email ?? null,
    zone: c.zone ?? null,
    subZone: c.subZone ?? null,
    tjBox: c.tjBox ?? null,
    // Structured location hierarchy — only meaningful for company clients.
    districtId: c.districtId ?? null,
    thanaId: c.thanaId ?? null,
    locationZoneId: c.locationZoneId ?? null,
    locationSubZoneId: c.locationSubZoneId ?? null,
    tjBoxId: c.tjBoxId ?? null,
    district: resolveLoc(c.districtId),
    thana: resolveLoc(c.thanaId),
    locationZone: resolveLoc(c.locationZoneId),
    locationSubZone: resolveLoc(c.locationSubZoneId),
    tjBoxLocation: resolveLoc(c.tjBoxId),
    latitude: c.latitude ?? null,
    longitude: c.longitude ?? null,
    connectionId: c.connectionId,
    status: c.status,
    isCompany: c.isCompany,
    createdAt: c.createdAt?.toISOString(),
  };
}

async function buildLocationMap(clients: any[]) {
  const ids = new Set<number>();
  for (const c of clients) {
    for (const f of LOCATION_FIELDS) {
      if (c[f] != null) ids.add(c[f]);
    }
  }
  if (ids.size === 0) return new Map();
  const rows = await db.select().from(locationsTable).where(inArray(locationsTable.id, [...ids]));
  return new Map(rows.map((r) => [r.id, { id: r.id, name: r.name, level: r.level }]));
}

function extractLocationUpdates(body: Record<string, any>) {
  const updates: Record<string, number | null> = {};
  for (const f of LOCATION_FIELDS) {
    if (body[f] !== undefined) updates[f] = body[f] != null ? Number(body[f]) : null;
  }
  return updates;
}

router.get("/clients", requirePermission("clients", "view"), async (req, res) => {
  const { status } = req.query;
  const conditions = [];
  if (status) conditions.push(eq(clientsTable.status, status as string));

  const clients = await db
    .select()
    .from(clientsTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(clientsTable.createdAt);

  const locMap = await buildLocationMap(clients);
  res.json(clients.map((c) => formatClient(c, locMap)));
});

router.post("/clients", requirePermission("clients", "add"), async (req, res) => {
  const {
    name, clientCode, pppoeId, package: pkg, monthlyBill,
    phone, address, email, zone, subZone, tjBox,
    latitude, longitude,
    connectionId, status, isCompany,
  } = req.body;
  const [client] = await db
    .insert(clientsTable)
    .values({
      name, clientCode, pppoeId, package: pkg,
      monthlyBill: monthlyBill != null ? String(monthlyBill) : null,
      phone, address, email, zone, subZone, tjBox,
      latitude: latitude ?? null, longitude: longitude ?? null,
      ...extractLocationUpdates(req.body),
      connectionId, status: status ?? "active", isCompany: isCompany ?? false,
    })
    .returning();

  // New active clients with a monthly bill should show up in the current
  // month's billing immediately, not wait for the next server restart /
  // scheduled cron tick.
  if (client.status === "active" && client.monthlyBill != null) {
    await autoGenerateBills(currentMonth());
  }

  const locMap = await buildLocationMap([client]);
  res.status(201).json(formatClient(client, locMap));
});

router.get("/clients/:id", requirePermission("clients", "view"), async (req, res) => {
  const id = Number(req.params.id);
  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, id));
  if (!client) return res.status(404).json({ error: "Client not found" });

  const assignmentRows = await db
    .select()
    .from(assignmentsTable)
    .leftJoin(productsTable, eq(assignmentsTable.productId, productsTable.id))
    .leftJoin(employeesTable, eq(assignmentsTable.employeeId, employeesTable.id))
    .where(eq(assignmentsTable.clientId, id));

  const assignments = assignmentRows.map((row) => ({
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
    client: formatClient(client),
    employeeId: row.assignments.employeeId,
    employee: row.employees ? {
      id: row.employees.id,
      name: row.employees.name,
      email: row.employees.email,
      phone: row.employees.phone,
      role: row.employees.role,
      status: row.employees.status,
      createdAt: row.employees.createdAt?.toISOString(),
    } : undefined,
    saleType: row.assignments.saleType,
    amount: row.assignments.amount ? Number(row.assignments.amount) : null,
    installDate: row.assignments.installDate,
    status: row.assignments.status,
    notes: row.assignments.notes,
    createdAt: row.assignments.createdAt?.toISOString(),
  }));

  const locMap = await buildLocationMap([client]);
  res.json({ ...formatClient(client, locMap), assignments });
});

router.patch("/clients/:id", requirePermission("clients", "edit"), async (req, res) => {
  const id = Number(req.params.id);
  const updates: Record<string, any> = {};
  const allowed = [
    "name", "clientCode", "pppoeId", "package", "monthlyBill",
    "phone", "address", "email", "zone", "subZone", "tjBox",
    "latitude", "longitude",
    "connectionId", "status", "isCompany",
  ];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      if (key === "monthlyBill") {
        updates[key] = req.body[key] != null ? String(req.body[key]) : null;
      } else {
        updates[key] = req.body[key];
      }
    }
  }
  Object.assign(updates, extractLocationUpdates(req.body));

  const [client] = await db.update(clientsTable).set(updates).where(eq(clientsTable.id, id)).returning();
  if (!client) return res.status(404).json({ error: "Client not found" });

  // If the edit reactivated the client or gave it a monthly bill for the
  // first time, make sure the current month's bill shows up right away.
  if (("status" in updates || "monthlyBill" in updates) && client.status === "active" && client.monthlyBill != null) {
    await autoGenerateBills(currentMonth());
  }

  const locMap = await buildLocationMap([client]);
  res.json(formatClient(client, locMap));
});

router.delete("/clients/:id", requirePermission("clients", "delete"), async (req, res) => {
  const id = Number(req.params.id);
  await db.delete(clientsTable).where(eq(clientsTable.id, id));
  res.status(204).send();
});

export default router;
