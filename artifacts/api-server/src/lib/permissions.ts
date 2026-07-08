import type { Request, Response, NextFunction } from "express";
import type { ModuleKey, PermissionAction } from "@workspace/db";

/** Require the current user to have a specific module/action permission.
 *  super_admin always bypasses (unrestricted, hardcoded). */
export function requirePermission(moduleKey: ModuleKey, action: PermissionAction) {
  return (req: Request, res: Response, next: NextFunction) => {
    const u = (req as any).user;
    if (!u) return res.status(401).json({ error: "Not authenticated" });
    if (u.role === "super_admin") return next();
    const perms = u.permissions?.[moduleKey];
    if (perms && perms[action]) return next();
    return res.status(403).json({ error: "You do not have permission to perform this action" });
  };
}

/** Require the current user to be the hardcoded super_admin — used for
 *  sensitive operations (managing roles, granting super_admin) that must
 *  never be delegable via the permission system to avoid privilege escalation. */
export function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
  const u = (req as any).user;
  if (u?.role !== "super_admin") {
    return res.status(403).json({ error: "Super admin access required" });
  }
  next();
}
