import { pgTable, serial, integer, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { locationsTable } from "./locations";
import { employeesTable } from "./employees";

// Assigns a specific employee as the bill collector for a TJ/Box location.
// One collector per location; re-assigning replaces the old one via upsert.
export const cashCollectionAssignmentsTable = pgTable("cash_collection_assignments", {
  id: serial("id").primaryKey(),
  locationId: integer("location_id").notNull().references(() => locationsTable.id, { onDelete: "cascade" }),
  collectorId: integer("collector_id").notNull().references(() => employeesTable.id, { onDelete: "cascade" }),
  assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
  assignedById: integer("assigned_by_id").references(() => employeesTable.id, { onDelete: "set null" }),
}, (table) => [
  uniqueIndex("cc_assignments_location_idx").on(table.locationId),
]);

export type CashCollectionAssignment = typeof cashCollectionAssignmentsTable.$inferSelect;
