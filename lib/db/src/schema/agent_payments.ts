import { pgTable, serial, integer, numeric, text, timestamp } from "drizzle-orm/pg-core";
import { agentsTable } from "./agents";

export const agentPaymentsTable = pgTable("agent_payments", {
  id: serial("id").primaryKey(),
  agentId: integer("agent_id").notNull().references(() => agentsTable.id, { onDelete: "cascade" }),
  period: text("period").notNull(),
  salesAmount: numeric("sales_amount", { precision: 12, scale: 2 }).notNull().default("0"),
  commissionAmount: numeric("commission_amount", { precision: 12, scale: 2 }).notNull(),
  method: text("method", { enum: ["cash", "bkash", "nagad", "bank"] }).notNull().default("cash"),
  accountNumber: text("account_number"),
  transactionId: text("transaction_id"),
  notes: text("notes"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type AgentPayment = typeof agentPaymentsTable.$inferSelect;
