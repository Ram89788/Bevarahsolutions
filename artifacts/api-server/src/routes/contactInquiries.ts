import { Router, type IRouter, type Request, type Response } from "express";
import { desc, eq } from "drizzle-orm";
import { db, clientInquiriesTable } from "@workspace/db";

const router: IRouter = Router();

// In-memory fallback if database connection is offline during development
const IN_MEMORY_INQUIRIES: any[] = [];

// POST /client-inquiries and /inquiries — Submit a new contact note
router.post(["/client-inquiries", "/inquiries"], async (req: Request, res: Response) => {
  try {
    const { name, email, phone, message } = req.body || {};

    if (!name || !email || !phone || !message) {
      res.status(400).json({
        error: "Missing required fields: name, email, phone, and message are required.",
      });
      return;
    }

    const newInquiry = {
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      phone: String(phone).trim(),
      message: String(message).trim(),
      status: "new",
      notes: null,
      createdAt: new Date(),
    };

    if (db) {
      try {
        const [inserted] = await db
          .insert(clientInquiriesTable)
          .values(newInquiry)
          .returning();
        res.status(201).json({ success: true, data: inserted });
        return;
      } catch (dbErr) {
        console.warn("Database insert failed, using fallback:", dbErr);
      }
    }

    // Fallback store
    const fallbackItem = {
      id: Date.now(),
      ...newInquiry,
      createdAt: newInquiry.createdAt.toISOString(),
    };
    IN_MEMORY_INQUIRIES.unshift(fallbackItem);
    res.status(201).json({ success: true, data: fallbackItem });
  } catch (err: any) {
    console.error("Error creating inquiry:", err);
    res.status(500).json({ error: "Failed to submit inquiry. Please try again." });
  }
});

// GET /client-inquiries and /inquiries — List all contact notes for Admin
router.get(["/client-inquiries", "/inquiries"], async (_req: Request, res: Response) => {
  try {
    if (db) {
      try {
        const rows = await db
          .select()
          .from(clientInquiriesTable)
          .orderBy(desc(clientInquiriesTable.createdAt));
        res.json({ success: true, data: rows });
        return;
      } catch (dbErr) {
        console.warn("Database query failed, returning fallback:", dbErr);
      }
    }

    res.json({ success: true, data: IN_MEMORY_INQUIRIES });
  } catch (err: any) {
    console.error("Error fetching inquiries:", err);
    res.status(500).json({ error: "Failed to retrieve inquiries." });
  }
});

// PATCH /client-inquiries/:id and /inquiries/:id — Update status or admin notes
router.patch(["/client-inquiries/:id", "/inquiries/:id"], async (req: Request, res: Response) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    const { status, notes } = req.body || {};

    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid inquiry ID" });
      return;
    }

    const updatePayload: Record<string, any> = {};
    if (status !== undefined) updatePayload.status = status;
    if (notes !== undefined) updatePayload.notes = notes;

    if (db) {
      try {
        const [updated] = await db
          .update(clientInquiriesTable)
          .set(updatePayload)
          .where(eq(clientInquiriesTable.id, id))
          .returning();
        if (updated) {
          res.json({ success: true, data: updated });
          return;
        }
      } catch (dbErr) {
        console.warn("Database update failed:", dbErr);
      }
    }

    // Fallback update
    const idx = IN_MEMORY_INQUIRIES.findIndex((item) => item.id === id);
    if (idx !== -1) {
      IN_MEMORY_INQUIRIES[idx] = { ...IN_MEMORY_INQUIRIES[idx], ...updatePayload };
      res.json({ success: true, data: IN_MEMORY_INQUIRIES[idx] });
      return;
    }

    res.status(404).json({ error: "Inquiry not found" });
  } catch (err: any) {
    console.error("Error updating inquiry:", err);
    res.status(500).json({ error: "Failed to update inquiry." });
  }
});

// DELETE /client-inquiries/:id and /inquiries/:id — Delete inquiry
router.delete(["/client-inquiries/:id", "/inquiries/:id"], async (req: Request, res: Response) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid inquiry ID" });
      return;
    }

    if (db) {
      try {
        await db
          .delete(clientInquiriesTable)
          .where(eq(clientInquiriesTable.id, id));
        res.json({ success: true });
        return;
      } catch (dbErr) {
        console.warn("Database delete failed:", dbErr);
      }
    }

    const idx = IN_MEMORY_INQUIRIES.findIndex((item) => item.id === id);
    if (idx !== -1) {
      IN_MEMORY_INQUIRIES.splice(idx, 1);
    }
    res.json({ success: true });
  } catch (err: any) {
    console.error("Error deleting inquiry:", err);
    res.status(500).json({ error: "Failed to delete inquiry." });
  }
});

export default router;
