import { pgTable, serial, text, integer, numeric, timestamp } from "drizzle-orm/pg-core";
import { employeesTable } from "./employees";

export const agentsTable = pgTable("agents", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone"),
  email: text("email"),
  type: text("type", { enum: ["employee", "external"] }).notNull().default("external"),
  employeeId: integer("employee_id").references(() => employeesTable.id, { onDelete: "set null" }),
  commissionType: text("commission_type", { enum: ["percent", "fixed"] }).notNull().default("percent"),
  commissionValue: numeric("commission_value", { precision: 10, scale: 2 }).notNull().default("0"),
  notes: text("notes"),
  status: text("status", { enum: ["active", "inactive"] }).notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Agent = typeof agentsTable.$inferSelect;
