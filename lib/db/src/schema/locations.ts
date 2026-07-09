import { pgTable, text, serial, timestamp, integer, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

// A single self-referencing table models the whole District > Thana > Zone >
// Sub-Zone > TJ/Box hierarchy (mirrors the productCategories parent/child
// pattern already used elsewhere in this codebase, instead of 5 near-identical
// tables). `level` pins each row to exactly one tier, and `parentId` must
// point at a row one tier up (enforced in the route layer).
export const LOCATION_LEVELS = ["district", "thana", "zone", "sub_zone", "tj_box"] as const;
export type LocationLevel = (typeof LOCATION_LEVELS)[number];

export const locationsTable = pgTable("locations", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  level: text("level", { enum: LOCATION_LEVELS }).notNull(),
  parentId: integer("parent_id").references((): any => locationsTable.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("locations_parent_id_idx").on(table.parentId),
  index("locations_level_idx").on(table.level),
]);

export const insertLocationSchema = createInsertSchema(locationsTable).omit({ id: true, createdAt: true });
export type InsertLocation = z.infer<typeof insertLocationSchema>;
export type Location = typeof locationsTable.$inferSelect;
