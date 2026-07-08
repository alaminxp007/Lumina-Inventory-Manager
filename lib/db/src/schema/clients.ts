import { pgTable, text, serial, timestamp, boolean, numeric, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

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
  connectionId: text("connection_id").notNull().unique(),
  status: text("status", { enum: ["active", "inactive"] }).notNull().default("active"),
  isCompany: boolean("is_company").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("clients_phone_idx").on(table.phone),
  index("clients_client_code_idx").on(table.clientCode),
]);

export const insertClientSchema = createInsertSchema(clientsTable).omit({ id: true, createdAt: true });
export type InsertClient = z.infer<typeof insertClientSchema>;
export type Client = typeof clientsTable.$inferSelect;
