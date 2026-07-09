import { Router } from "express";
import { db } from "@workspace/db";
import { locationsTable, clientsTable, LOCATION_LEVELS } from "@workspace/db";
import type { LocationLevel } from "@workspace/db";
import { eq, and, isNull, or } from "drizzle-orm";
import { requirePermission } from "../lib/permissions";

const router = Router();

// Which level must be the direct parent of each level (district has none).
const PARENT_LEVEL: Record<LocationLevel, LocationLevel | null> = {
  district: null,
  thana: "district",
  zone: "thana",
  sub_zone: "zone",
  tj_box: "sub_zone",
};

function formatLocation(l: any) {
  return {
    id: l.id,
    name: l.name,
    level: l.level,
    parentId: l.parentId ?? null,
    createdAt: l.createdAt?.toISOString(),
  };
}

function isValidLevel(v: unknown): v is LocationLevel {
  return typeof v === "string" && (LOCATION_LEVELS as readonly string[]).includes(v);
}

// Read access matches the Clients module — this data is only ever surfaced
// inside the client add/edit form and the Settings > Locations manager (which
// requires "general" edit anyway to mutate).
router.get("/locations", requirePermission("clients", "view"), async (req, res) => {
  const { level, parentId } = req.query;

  const conditions = [];
  if (level) {
    if (!isValidLevel(level)) return res.status(400).json({ error: "Invalid level" });
    conditions.push(eq(locationsTable.level, level));
  }
  if (parentId === "null" || parentId === "") {
    conditions.push(isNull(locationsTable.parentId));
  } else if (parentId) {
    const n = Number(parentId);
    if (!Number.isInteger(n)) return res.status(400).json({ error: "Invalid parentId" });
    conditions.push(eq(locationsTable.parentId, n));
  }

  const rows = await db
    .select()
    .from(locationsTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(locationsTable.level, locationsTable.name);

  res.json(rows.map(formatLocation));
});

router.post("/locations", requirePermission("general", "edit"), async (req, res) => {
  const { name, level, parentId } = req.body as { name?: string; level?: string; parentId?: number | null };
  if (!name?.trim()) return res.status(400).json({ error: "Name is required" });
  if (!isValidLevel(level)) {
    return res.status(400).json({ error: `Level must be one of: ${LOCATION_LEVELS.join(", ")}` });
  }

  const requiredParentLevel = PARENT_LEVEL[level];
  if (requiredParentLevel === null) {
    if (parentId != null) return res.status(400).json({ error: "District cannot have a parent" });
  } else {
    if (parentId == null) {
      return res.status(400).json({ error: `A parent ${requiredParentLevel.replace("_", "-")} is required` });
    }
    const [parent] = await db.select().from(locationsTable).where(eq(locationsTable.id, Number(parentId))).limit(1);
    if (!parent) return res.status(400).json({ error: "Parent not found" });
    if (parent.level !== requiredParentLevel) {
      return res.status(400).json({ error: `Parent must be a ${requiredParentLevel.replace("_", "-")}` });
    }
  }

  const [loc] = await db
    .insert(locationsTable)
    .values({ name: name.trim(), level, parentId: parentId ?? null })
    .returning();
  res.status(201).json(formatLocation(loc));
});

router.patch("/locations/:id", requirePermission("general", "edit"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid location id" });
  const [existing] = await db.select().from(locationsTable).where(eq(locationsTable.id, id)).limit(1);
  if (!existing) return res.status(404).json({ error: "Location not found" });

  const { name } = req.body as { name?: string };
  if (name === undefined || !String(name).trim()) {
    return res.status(400).json({ error: "Name is required" });
  }

  // Level and parent are intentionally immutable after creation — changing
  // them could silently orphan or re-parent an entire subtree.
  const [loc] = await db
    .update(locationsTable)
    .set({ name: String(name).trim() })
    .where(eq(locationsTable.id, id))
    .returning();
  res.json(formatLocation(loc));
});

router.delete("/locations/:id", requirePermission("general", "edit"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid location id" });
  const [existing] = await db.select().from(locationsTable).where(eq(locationsTable.id, id)).limit(1);
  if (!existing) return res.status(404).json({ error: "Location not found" });

  const [childLoc] = await db.select({ id: locationsTable.id }).from(locationsTable).where(eq(locationsTable.parentId, id)).limit(1);
  if (childLoc) {
    return res.status(400).json({ error: "Delete the child locations under this entry first" });
  }

  const [inUse] = await db
    .select({ id: clientsTable.id })
    .from(clientsTable)
    .where(
      or(
        eq(clientsTable.districtId, id),
        eq(clientsTable.thanaId, id),
        eq(clientsTable.locationZoneId, id),
        eq(clientsTable.locationSubZoneId, id),
        eq(clientsTable.tjBoxId, id),
      )
    )
    .limit(1);
  if (inUse) {
    return res.status(400).json({ error: "Cannot delete a location that is assigned to one or more clients" });
  }

  await db.delete(locationsTable).where(eq(locationsTable.id, id));
  res.status(204).send();
});

export default router;
