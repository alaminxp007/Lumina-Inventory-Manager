import { pgTable, text, serial, timestamp, integer, numeric, date, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { productsTable } from "./products";
import { clientsTable } from "./clients";
import { employeesTable } from "./employees";
import { agentsTable } from "./agents";

export const assignmentsTable = pgTable("assignments", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => productsTable.id),
  clientId: integer("client_id").references(() => clientsTable.id),
  walkinName: text("walkin_name"),
  walkinPhone: text("walkin_phone"),
  walkinAddress: text("walkin_address"),
  employeeId: integer("employee_id").notNull().references(() => employeesTable.id),
  agentId: integer("agent_id").references(() => agentsTable.id, { onDelete: "set null" }),
  saleType: text("sale_type", { enum: ["paid", "free"] }).notNull().default("paid"),
  amount: numeric("amount", { precision: 12, scale: 2 }),
  installDate: date("install_date", { mode: "string" }).notNull(),
  status: text("status", { enum: ["active", "returned"] }).notNull().default("active"),
  metersAssigned: numeric("meters_assigned", { precision: 10, scale: 2 }),
  warrantyMonths: integer("warranty_months").notNull().default(0),
  warrantyExpiresOn: date("warranty_expires_on", { mode: "string" }),
  agentCommission: numeric("agent_commission", { precision: 10, scale: 2 }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("assignments_product_id_idx").on(table.productId),
  index("assignments_client_id_idx").on(table.clientId),
  index("assignments_employee_id_idx").on(table.employeeId),
  index("assignments_agent_id_idx").on(table.agentId),
]);

export const insertAssignmentSchema = createInsertSchema(assignmentsTable).omit({ id: true, createdAt: true });
export type InsertAssignment = z.infer<typeof insertAssignmentSchema>;
export type Assignment = typeof assignmentsTable.$inferSelect;
