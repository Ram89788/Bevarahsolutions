import { createInsertSchema } from "drizzle-zod";
import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { z } from "zod/v4";

export const clientInquiriesTable = pgTable("client_inquiries", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  message: text("message").notNull(),
  status: text("status").notNull().default("new"), // 'new' | 'contacted' | 'resolved' | 'archived'
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertClientInquirySchema = createInsertSchema(
  clientInquiriesTable,
).omit({ id: true, createdAt: true });

export type InsertClientInquiry = z.infer<typeof insertClientInquirySchema>;
export type ClientInquiry = typeof clientInquiriesTable.$inferSelect;

// Backwards compatibility alias
export const contactInquiriesTable = clientInquiriesTable;
export const insertContactInquirySchema = insertClientInquirySchema;
export type InsertContactInquiry = InsertClientInquiry;
export type ContactInquiry = ClientInquiry;
