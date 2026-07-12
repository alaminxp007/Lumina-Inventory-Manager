import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import healthRouter from "./health";
import authRouter, { verifyToken, loadUserContext } from "./auth";
import vendorsRouter from "./vendors";
import productsRouter from "./products";
import purchasesRouter from "./purchases";
import clientsRouter from "./clients";
import employeesRouter from "./employees";
import assignmentsRouter from "./assignments";
import dashboardRouter from "./dashboard";
import searchRouter from "./search";
import categoriesRouter from "./categories";
import paymentsRouter from "./payments";
import agentsRouter from "./agents";
import settingsRouter from "./settings";
import rolesRouter from "./roles";
import locationsRouter from "./locations";
import cashCollectionRouter from "./cash-collection";
import packagesRouter from "./packages";
import billsRouter from "./bills";

const router: IRouter = Router();

// Public routes — no auth required
router.use(healthRouter);
router.use(authRouter);

// Global auth guard — all routes below require a valid token.
// Also loads the user's live permission context (role/roleId/permissions)
// on every request so role edits take effect immediately without re-login.
router.use(async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Not authenticated" });
  }
  const payload = verifyToken(authHeader.slice(7));
  if (!payload) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
  const ctx = await loadUserContext(payload.userId);
  if (!ctx) {
    return res.status(401).json({ error: "User not found or inactive" });
  }
  (req as any).user = ctx;
  next();
});

router.use(vendorsRouter);
router.use(purchasesRouter);
router.use(productsRouter);
router.use(clientsRouter);
router.use(employeesRouter);
router.use(assignmentsRouter);
router.use(dashboardRouter);
router.use(searchRouter);
router.use(categoriesRouter);
router.use(paymentsRouter);
router.use(agentsRouter);
router.use(settingsRouter);
router.use(rolesRouter);
router.use(locationsRouter);
router.use(cashCollectionRouter);
router.use(packagesRouter);
router.use(billsRouter);

export default router;
