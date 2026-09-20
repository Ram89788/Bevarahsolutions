import { createInsertSchema } from "drizzle-zod";
import {
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { z } from "zod/v4";

export const certificatesTable = pgTable("certificates", {
  id: serial("id").primaryKey(),
  certificateId: text("certificate_id").notNull().unique(),
  recipientName: text("recipient_name").notNull(),
  email: text("email"),
  program: text("program").notNull(),
  domain: text("domain").notNull(),
  type: text("type").notNull().default("Internship & Project Certification"),
  issueDate: text("issue_date").notNull(),
  duration: text("duration").notNull(),
  grade: text("grade").notNull(),
  institution: text("institution").notNull(),
  skills: text("skills").notNull(),
  verificationHash: text("verification_hash").notNull(),
  status: text("status").notNull().default("verified"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertCertificateSchema = createInsertSchema(
  certificatesTable,
).omit({ id: true, createdAt: true });

export type InsertCertificate = z.infer<typeof insertCertificateSchema>;
export type Certificate = typeof certificatesTable.$inferSelect;
