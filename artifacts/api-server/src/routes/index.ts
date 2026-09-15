import { Router, type IRouter } from "express";
import healthRouter from "./health";
import internshipApplicationsRouter from "./internshipApplications";

const router: IRouter = Router();

router.use(healthRouter);
router.use(internshipApplicationsRouter);

export default router;
