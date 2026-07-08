import { pgTable, serial, integer, numeric, text, date, timestamp, index } from "drizzle-orm/pg-core";
import { clientsTable } from "./clients";
import { employeesTable } from "./employees";

export const paymentsTable = pgTable("payments", {
  id: serial("id").primaryKey(),
  // Link to group — same keys the frontend uses to group assignments
  clientId: integer("client_id").references(() => clientsTable.id),
  walkinName: text("walkin_name"),
  walkinPhone: text("walkin_phone"),
  employeeId: integer("employee_id").notNull().references(() => employeesTable.id),
  installDate: date("install_date", { mode: "string" }).notNull(),
  // Payment details
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  discount: numeric("discount", { precision: 12, scale: 2 }).notNull().default("0"),
  method: text("method", { enum: ["cash", "bkash", "nagad", "bank"] }).notNull().default("cash"),
  accountNumber: text("account_number"),
  transactionId: text("transaction_id"),
  notes: text("notes"),
  receivedById: integer("received_by_id").references(() => employeesTable.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("payments_client_id_idx").on(table.clientId),
  index("payments_employee_id_idx").on(table.employeeId),
]);

export type Payment = typeof paymentsTable.$inferSelect;
