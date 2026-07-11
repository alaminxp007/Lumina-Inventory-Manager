import { pgTable, serial, integer, text, timestamp, index } from "drizzle-orm/pg-core";
import { clientsTable } from "./clients";
import { employeesTable } from "./employees";

// Persists each "Collected" tap from the field view.
// Keeps a history of who collected from which client and when.
export const cashCollectionLogsTable = pgTable("cash_collection_logs", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull().references(() => clientsTable.id, { onDelete: "cascade" }),
  collectedById: integer("collected_by_id").references(() => employeesTable.id, { onDelete: "set null" }),
  collectedAt: timestamp("collected_at", { withTimezone: true }).notNull().defaultNow(),
  notes: text("notes"),
}, (table) => [
  index("cash_logs_client_id_idx").on(table.clientId),
  index("cash_logs_collected_at_idx").on(table.collectedAt),
  index("cash_logs_collected_by_idx").on(table.collectedById),
]);

export type CashCollectionLog = typeof cashCollectionLogsTable.$inferSelect;
