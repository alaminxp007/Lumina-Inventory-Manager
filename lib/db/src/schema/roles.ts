import { pgTable, serial, text, jsonb, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

// Modules that can be individually permissioned.
export const MODULE_KEYS = [
  "dashboard",
  "inventory",
  "assignments",
  "payments",
  "clients",
  "agents",
  "reports",
  "vendors",
  "categories",
  "team",
  "roles",
  "general",
] as const;
export type ModuleKey = (typeof MODULE_KEYS)[number];

export const PERMISSION_ACTIONS = ["view", "add", "edit", "delete", "print"] as const;
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export type ModulePermissions = Partial<Record<PermissionAction, boolean>>;
export type RolePermissions = Partial<Record<ModuleKey, ModulePermissions>>;

export const rolesTable = pgTable("roles", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description"),
  permissions: jsonb("permissions").$type<RolePermissions>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertRoleSchema = createInsertSchema(rolesTable).omit({ id: true, createdAt: true });
export type InsertRole = z.infer<typeof insertRoleSchema>;
export type Role = typeof rolesTable.$inferSelect;
