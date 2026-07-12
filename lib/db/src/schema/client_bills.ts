import { pgTable, serial, integer, numeric, text, timestamp, index, unique } from "drizzle-orm/pg-core";
import { clientsTable } from "./clients";
import { employeesTable } from "./employees";

export const clientBillsTable = pgTable("client_bills", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull().references(() => clientsTable.id, { onDelete: "cascade" }),
  // Billing month stored as YYYY-MM string (e.g. "2026-07")
  billingMonth: text("billing_month").notNull(),
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
  status: text("status", { enum: ["unpaid", "paid"] }).notNull().default("unpaid"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  paidById: integer("paid_by_id").references(() => employeesTable.id, { onDelete: "set null" }),
  paymentMethod: text("payment_method", { enum: ["cash", "bkash", "nagad", "bank"] }),
  transactionId: text("transaction_id"),
  notes: text("notes"),
  // Who generated this bill (null = auto-generated)
  createdById: integer("created_by_id").references(() => employeesTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  // One bill per client per month
  unique("client_bills_client_month_unique").on(table.clientId, table.billingMonth),
  index("client_bills_client_id_idx").on(table.clientId),
  index("client_bills_billing_month_idx").on(table.billingMonth),
  index("client_bills_status_idx").on(table.status),
]);

export type ClientBill = typeof clientBillsTable.$inferSelect;
