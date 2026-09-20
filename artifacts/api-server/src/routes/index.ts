import { Router, type IRouter } from "express";
import healthRouter from "./health";
import internshipApplicationsRouter from "./internshipApplications";
import certificatesRouter from "./certificates";
import contactInquiriesRouter from "./contactInquiries";

const router: IRouter = Router();

router.use(healthRouter);
router.use(internshipApplicationsRouter);
router.use(certificatesRouter);
router.use(contactInquiriesRouter);

export default router;
