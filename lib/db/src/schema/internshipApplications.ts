import { createInsertSchema } from "drizzle-zod";
import {
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { z } from "zod/v4";

export const internshipApplicationsTable = pgTable("internship_applications", {
  id: serial("id").primaryKey(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  college: text("college").notNull(),
  degree: text("degree").notNull(),
  branch: text("branch").notNull(),
  yearSemester: text("year_semester").notNull(),
  domain: text("domain").notNull(),
  duration: text("duration").notNull(),
  profileLink: text("profile_link"),
  resumeObjectPath: text("resume_object_path").notNull(),
  resumeName: text("resume_name").notNull(),
  resumeContentType: text("resume_content_type").notNull(),
  resumeSize: integer("resume_size").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertInternshipApplicationSchema = createInsertSchema(
  internshipApplicationsTable,
).omit({ id: true, createdAt: true });

export type InsertInternshipApplication = z.infer<
  typeof insertInternshipApplicationSchema
>;
export type InternshipApplication =
  typeof internshipApplicationsTable.$inferSelect;