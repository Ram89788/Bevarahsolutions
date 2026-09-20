import { Router, type IRouter, type Request, type Response } from "express";
import { sql } from "drizzle-orm";
import { db, certificatesTable, type Certificate } from "@workspace/db";

const router: IRouter = Router();

// Fallback seed records if DATABASE_URL is not yet connected or during local dev
const SEED_CERTIFICATES: Record<string, Partial<Certificate>> = {
  "BS-2025-101": {
    certificateId: "BS-2025-101",
    recipientName: "Aditya Varma",
    email: "aditya.varma@example.com",
    program: "Full Stack Web Development & Cloud Systems",
    domain: "Web Development",
    type: "Internship & Project Certification",
    issueDate: "January 15, 2025",
    duration: "3 Months (Oct 2024 – Jan 2025)",
    grade: "Outstanding (Grade A+ / 94%)",
    institution: "Andhra University College of Engineering",
    skills: "React.js, TypeScript, Node.js, Express, PostgreSQL, REST APIs, Tailwind CSS",
    verificationHash: "e7a93fbc21d54a91b8d234ce71038bc4f1a23847e92b34918e7492cba1804f92",
    status: "verified",
  },
  "BS-2025-102": {
    certificateId: "BS-2025-102",
    recipientName: "Priya Sharma",
    email: "priya.sharma@example.com",
    program: "Artificial Intelligence & Data Engineering",
    domain: "Data and AI",
    type: "Internship & Project Certification",
    issueDate: "January 20, 2025",
    duration: "3 Months (Oct 2024 – Jan 2025)",
    grade: "Distinction (Grade A / 91%)",
    institution: "Jawaharlal Nehru Technological University",
    skills: "Python, PyTorch, Scikit-Learn, Pandas, FastAPI, SQL, Model Deployment",
    verificationHash: "b4d82f7193ca04918e72c589b21f37ac01948572ea910482b817492cba3948e1",
    status: "verified",
  },
  "BS-2025-103": {
    certificateId: "BS-2025-103",
    recipientName: "Rahul Reddy",
    email: "rahul.reddy@example.com",
    program: "Enterprise UI/UX & Product Design",
    domain: "UI / UX design",
    type: "Internship & Project Certification",
    issueDate: "February 02, 2025",
    duration: "2 Months (Dec 2024 – Feb 2025)",
    grade: "Outstanding (Grade A+ / 96%)",
    institution: "GITAM University, Visakhapatnam",
    skills: "Figma, Design Systems, User Research, Prototyping, Usability Testing, Wireframing",
    verificationHash: "c9381e04859a274bc918472948e028b4c102948572ea8194b817492cba4839f2",
    status: "verified",
  },
  "BS-2025-104": {
    certificateId: "BS-2025-104",
    recipientName: "Sneha Patil",
    email: "sneha.patil@example.com",
    program: "Mobile Application Development (Flutter & React Native)",
    domain: "Mobile app development",
    type: "Internship & Project Certification",
    issueDate: "February 10, 2025",
    duration: "3 Months (Nov 2024 – Feb 2025)",
    grade: "Distinction (Grade A / 90%)",
    institution: "SRM Institute of Science and Technology",
    skills: "Flutter, Dart, React Native, Firebase, State Management, Android/iOS Deployment",
    verificationHash: "a18294f83749b01938e72c01948b37ac01948572ea910482b817492cba5029a7",
    status: "verified",
  },
  "BS-2025-105": {
    certificateId: "BS-2025-105",
    recipientName: "K. Uday Kumar",
    email: "uday.kumar@example.com",
    program: "Cloud Architecture & DevOps Automation",
    domain: "Cloud & DevOps",
    type: "Internship & Project Certification",
    issueDate: "February 18, 2025",
    duration: "3 Months (Nov 2024 – Feb 2025)",
    grade: "Outstanding (Grade A+ / 98%)",
    institution: "National Institute of Technology (NIT)",
    skills: "Docker, Kubernetes, AWS, CI/CD GitHub Actions, Terraform, Linux, Postgres",
    verificationHash: "d4829104859a384bc918472948e028b4c102948572ea8194b817492cba9182c3",
    status: "verified",
  },
};

/**
 * GET /api/certificates/:id
 * Verifies a certificate by Certificate ID using Supabase PostgreSQL.
 */
router.get("/certificates/:id", async (req: Request, res: Response) => {
  const rawId = String(req.params.id || "").trim();
  if (!rawId) {
    res.status(400).json({ verified: false, message: "Certificate ID is required." });
    return;
  }

  const normalizedId = rawId.toUpperCase();

  try {
    // 1. Attempt lookup in Supabase PostgreSQL via Drizzle
    if (process.env.DATABASE_URL) {
      const records = await db
        .select()
        .from(certificatesTable)
        .where(sql`lower(${certificatesTable.certificateId}) = lower(${normalizedId})`)
        .limit(1);

      if (records.length > 0) {
        const cert = records[0];
        res.json({
          verified: cert.status === "verified",
          source: "supabase_postgres",
          certificate: {
            certificateId: cert.certificateId,
            recipientName: cert.recipientName,
            email: cert.email,
            program: cert.program,
            domain: cert.domain,
            type: cert.type,
            issueDate: cert.issueDate,
            duration: cert.duration,
            grade: cert.grade,
            institution: cert.institution,
            skills: cert.skills,
            verificationHash: cert.verificationHash,
            status: cert.status,
            createdAt: cert.createdAt,
          },
        });
        return;
      }
    }
  } catch (err) {
    console.warn("[Certificates API] Supabase DB lookup warning, falling back to registry:", err);
  }

  // 2. Check fallback registry (case-insensitive)
  const match = Object.entries(SEED_CERTIFICATES).find(
    ([key]) => key.toLowerCase() === rawId.toLowerCase()
  );

  if (match) {
    const cert = match[1];
    res.json({
      verified: cert.status === "verified",
      source: "registry_store",
      certificate: cert,
    });
    return;
  }

  // 3. Not Found
  res.status(404).json({
    verified: false,
    message: `No certificate record found matching ID "${rawId}".`,
    certificateId: rawId,
  });
});

/**
 * GET /api/certificates
 * Returns sample certificate IDs for quick verification testing.
 */
router.get("/certificates", (_req: Request, res: Response) => {
  res.json({
    sampleIds: Object.keys(SEED_CERTIFICATES),
    totalSampleRecords: Object.keys(SEED_CERTIFICATES).length,
  });
});

export default router;
