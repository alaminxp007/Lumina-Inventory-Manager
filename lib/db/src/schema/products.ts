import { pgTable, text, serial, timestamp, integer, numeric, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { vendorsTable } from "./vendors";
import { purchaseEntriesTable } from "./purchase_entries";

export const productsTable = pgTable("products", {
  id: serial("id").primaryKey(),
  purchaseEntryId: integer("purchase_entry_id").references(() => purchaseEntriesTable.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  brand: text("brand"),
  model: text("model"),
  category: text("category", { enum: ["equipment", "fiber"] }).notNull(),
  subCategory: text("sub_category").notNull(),
  categoryId: integer("category_id"),
  subCategoryId: integer("sub_category_id"),
  vendorId: integer("vendor_id").references(() => vendorsTable.id),
  serialNumber: text("serial_number").unique(),
  macAddress: text("mac_address").unique(),
  purchasePrice: numeric("purchase_price", { precision: 12, scale: 2 }).notNull().default("0"),
  salePrice: numeric("sale_price", { precision: 12, scale: 2 }).notNull().default("0"),
  condition: text("condition", { enum: ["new", "used"] }).notNull().default("new"),
  status: text("status", { enum: ["in_stock", "assigned", "sold", "damaged", "retired"] }).notNull().default("in_stock"),
  unit: text("unit", { enum: ["pcs", "meter"] }).notNull().default("pcs"),
  meterStart: numeric("meter_start", { precision: 10, scale: 2 }),
  meterEnd: numeric("meter_end", { precision: 10, scale: 2 }),
  lengthMeters: numeric("length_meters", { precision: 10, scale: 2 }),
  usedMeters: numeric("used_meters", { precision: 10, scale: 2 }).notNull().default("0"),
  defaultAgentCommission: numeric("default_agent_commission", { precision: 12, scale: 2 }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("products_status_idx").on(table.status),
  index("products_purchase_entry_id_idx").on(table.purchaseEntryId),
  index("products_category_id_idx").on(table.categoryId),
  index("products_sub_category_id_idx").on(table.subCategoryId),
  index("products_vendor_id_idx").on(table.vendorId),
]);

export const insertProductSchema = createInsertSchema(productsTable).omit({ id: true, createdAt: true });
export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Product = typeof productsTable.$inferSelect;
