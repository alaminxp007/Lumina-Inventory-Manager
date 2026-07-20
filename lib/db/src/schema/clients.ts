import { pgTable, text, serial, timestamp, boolean, numeric, integer, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { locationsTable } from "./locations";

export const clientsTable = pgTable("clients", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  clientCode: text("client_code"),
  pppoeId: text("pppoe_id"),
  package: text("package"),
  monthlyBill: numeric("monthly_bill", { precision: 10, scale: 2 }),
  phone: text("phone").notNull(),
  address: text("address").notNull(),
  email: text("email"),
  zone: text("zone"),
  subZone: text("sub_zone"),
  tjBox: text("tj_box"),
  // Structured District > Thana > Zone > Sub-Zone > TJ/Box hierarchy — used
  // for company clients only; individual clients keep using the free-text
  // zone/subZone/tjBox fields above.
  districtId: integer("district_id").references(() => locationsTable.id, { onDelete: "set null" }),
  thanaId: integer("thana_id").references(() => locationsTable.id, { onDelete: "set null" }),
  locationZoneId: integer("location_zone_id").references(() => locationsTable.id, { onDelete: "set null" }),
  locationSubZoneId: integer("location_sub_zone_id").references(() => locationsTable.id, { onDelete: "set null" }),
  tjBoxId: integer("tj_box_id").references(() => locationsTable.id, { onDelete: "set null" }),
  connectionId: text("connection_id").notNull().unique(),
  status: text("status", { enum: ["active", "inactive"] }).notNull().default("active"),
  isCompany: boolean("is_company").notNull().default(false),
  // ── Cash Collection Route fields ─────────────────────────────────────────
  isCashCollection: boolean("is_cash_collection").notNull().default(false),
  collectionSequence: integer("collection_sequence"),
  landmark: text("landmark"),
  floorFlat: text("floor_flat"),
  googlePlusCode: text("google_plus_code"),
  collectionNotes: text("collection_notes"),
  latitude: text("latitude"),
  longitude: text("longitude"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("clients_phone_idx").on(table.phone),
  index("clients_client_code_idx").on(table.clientCode),
  index("clients_district_id_idx").on(table.districtId),
  index("clients_thana_id_idx").on(table.thanaId),
]);

export const insertClientSchema = createInsertSchema(clientsTable).omit({ id: true, createdAt: true });
export type InsertClient = z.infer<typeof insertClientSchema>;
export type Client = typeof clientsTable.$inferSelect;
