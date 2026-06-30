import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import vendorsRouter from "./vendors";
import productsRouter from "./products";
import clientsRouter from "./clients";
import employeesRouter from "./employees";
import assignmentsRouter from "./assignments";
import dashboardRouter from "./dashboard";
import searchRouter from "./search";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(vendorsRouter);
router.use(productsRouter);
router.use(clientsRouter);
router.use(employeesRouter);
router.use(assignmentsRouter);
router.use(dashboardRouter);
router.use(searchRouter);

export default router;
