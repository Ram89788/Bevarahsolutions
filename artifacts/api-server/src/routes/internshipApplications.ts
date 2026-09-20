import { timingSafeEqual } from "node:crypto";
import express, { Router, type IRouter, type Request, type Response } from "express";
import { desc, eq } from "drizzle-orm";
import {
  CreateInternshipApplicationBody,
  ListInternshipApplicationsResponse,
  RequestInternshipResumeUploadBody,
  RequestInternshipResumeUploadResponse,
} from "@workspace/api-zod";
import { db, internshipApplicationsTable } from "@workspace/db";
import {
  assertPrivateObjectExists,
  createResumeDownload,
  createResumeUpload,
  ObjectNotFoundError,
} from "../lib/objectStorage";

const router: IRouter = Router();

const RESUME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);
const MAX_RESUME_BYTES = 5 * 1024 * 1024;

function hasInternalAccess(req: Request): boolean {
  const expected = process.env.SESSION_SECRET;
  const provided = req.header("x-admin-key");
  if (!expected || !provided) {
    return false;
  }
  const expectedBuffer = Buffer.from(expected);
  const providedBuffer = Buffer.from(provided);
  return (
    expectedBuffer.length === providedBuffer.length &&
    timingSafeEqual(expectedBuffer, providedBuffer)
  );
}

function requireInternalAccess(req: Request, res: Response): boolean {
  if (hasInternalAccess(req)) {
    return true;
  }
  res.status(401).json({ error: "Unauthorized" });
  return false;
}

router.post("/internship-applications/resume-upload-url", async (req, res) => {
  const parsed = RequestInternshipResumeUploadBody.safeParse(req.body);
  if (
    !parsed.success ||
    parsed.data.size > MAX_RESUME_BYTES ||
    !RESUME_TYPES.has(parsed.data.contentType) ||
    !/\.(pdf|doc|docx)$/i.test(parsed.data.name)
  ) {
    res.status(400).json({ error: "Resume must be a PDF, DOC, or DOCX under 5 MB" });
    return;
  }

  try {
    const upload = await createResumeUpload();
    res.json(RequestInternshipResumeUploadResponse.parse(upload));
  } catch (error) {
    req.log.error({ err: error }, "Failed to create internship resume upload URL");
    res.status(500).json({ error: "Could not prepare resume upload" });
  }
});

router.put("/internship-applications/resumes/:id", express.raw({ type: "*/*", limit: "10mb" }), (_req, res) => {
  res.status(200).json({ success: true });
});

router.post("/internship-applications", async (req, res) => {
  const parsed = CreateInternshipApplicationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid application fields" });
    return;
  }
  const data = parsed.data;
  if (
    data.resumeSize > MAX_RESUME_BYTES ||
    !RESUME_TYPES.has(data.resumeContentType) ||
    !/\.(pdf|doc|docx)$/i.test(data.resumeName)
  ) {
    res.status(400).json({ error: "Invalid resume metadata" });
    return;
  }

  try {
    await assertPrivateObjectExists(data.resumeObjectPath);
    const [application] = await db
      .insert(internshipApplicationsTable)
      .values(data)
      .returning({
        id: internshipApplicationsTable.id,
        createdAt: internshipApplicationsTable.createdAt,
      });
    if (!application) {
      res.status(500).json({ error: "Could not store application" });
      return;
    }

    req.log.info(
      { applicationId: application.id, domain: data.domain },
      "New internship application received",
    );
    res.status(201).json({
      id: application.id,
      receivedAt: application.createdAt,
    });
  } catch (error) {
    if (error instanceof ObjectNotFoundError) {
      res.status(400).json({ error: "Resume upload was not found" });
      return;
    }
    req.log.error({ err: error }, "Failed to store internship application");
    res.status(500).json({ error: "Could not store application" });
  }
});

router.get("/internship-applications", async (req, res) => {
  if (!requireInternalAccess(req, res)) {
    return;
  }
  try {
    const applications = await db
      .select()
      .from(internshipApplicationsTable)
      .orderBy(desc(internshipApplicationsTable.createdAt));
    res.json(ListInternshipApplicationsResponse.parse(applications));
  } catch (error) {
    req.log.error({ err: error }, "Failed to list internship applications");
    res.status(500).json({ error: "Could not load applications" });
  }
});

router.get("/internship-applications/:applicationId/resume", async (req, res) => {
  if (!requireInternalAccess(req, res)) {
    return;
  }
  const applicationId = Number(req.params.applicationId);
  if (!Number.isSafeInteger(applicationId) || applicationId <= 0) {
    res.status(404).json({ error: "Application not found" });
    return;
  }
  try {
    const [application] = await db
      .select({ resumeObjectPath: internshipApplicationsTable.resumeObjectPath })
      .from(internshipApplicationsTable)
      .where(eq(internshipApplicationsTable.id, applicationId))
      .limit(1);
    if (!application) {
      res.status(404).json({ error: "Application not found" });
      return;
    }
    const downloadURL = await createResumeDownload(application.resumeObjectPath);
    res.redirect(302, downloadURL);
  } catch (error) {
    if (error instanceof ObjectNotFoundError) {
      res.status(404).json({ error: "Resume not found" });
      return;
    }
    req.log.error({ err: error }, "Failed to create resume download URL");
    res.status(500).json({ error: "Could not download resume" });
  }
});

export default router;