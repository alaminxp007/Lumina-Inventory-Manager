import { pgTable, text, serial, timestamp, integer, date } from "drizzle-orm/pg-core";
import { vendorsTable } from "./vendors";
import { employeesTable } from "./employees";

export const purchaseEntriesTable = pgTable("purchase_entries", {
  id: serial("id").primaryKey(),
  invoiceNumber: text("invoice_number"),
  purchaseDate: date("purchase_date").notNull(),
  vendorId: integer("vendor_id").references(() => vendorsTable.id),
  addedById: integer("added_by_id").references(() => employeesTable.id),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type PurchaseEntry = typeof purchaseEntriesTable.$inferSelect;
