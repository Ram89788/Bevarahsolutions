import { createInsertSchema } from "drizzle-zod";
import {
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { z } from "zod/v4";

export const uploadedDocumentsTable = pgTable("uploaded_documents", {
  id: serial("id").primaryKey(),
  uniqueId: text("unique_id").notNull().unique(), // Format: BHSyeardatetime (e.g., BHS20260916105306)
  fileName: text("file_name").notNull(),
  fileType: text("file_type").notNull(), // 'pdf', 'docx', 'xlsx', etc.
  fileSize: integer("file_size").notNull(), // bytes <= 5MB
  fileUrl: text("file_url").notNull(),
  fullName: text("full_name").notNull(),
  email: text("email"),
  phone: text("phone"),
  college: text("college").notNull(),
  degree: text("degree"),
  branch: text("branch"),
  yearSemester: text("year_semester"),
  domain: text("domain"),
  duration: text("duration"),
  notes: text("notes"),
  uploadedBy: text("uploaded_by").default("Admin"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertUploadedDocumentSchema = createInsertSchema(
  uploadedDocumentsTable,
).omit({ id: true, createdAt: true });

export type InsertUploadedDocument = z.infer<
  typeof insertUploadedDocumentSchema
>;
export type UploadedDocument =
  typeof uploadedDocumentsTable.$inferSelect;
