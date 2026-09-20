-- ============================================================================
-- Supabase SQL: Create "client_inquiries" Table (Website: Client Inquiries)
-- ============================================================================
-- Execute this snippet in Supabase Dashboard: SQL Editor > New Query
-- Table name matches the website module: "client_inquiries"
-- ============================================================================

CREATE TABLE IF NOT EXISTS client_inquiries (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new', -- 'new', 'contacted', 'resolved', 'archived'
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Fast query index on submission date
CREATE INDEX IF NOT EXISTS idx_client_inquiries_created_at
  ON client_inquiries (created_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE client_inquiries ENABLE ROW LEVEL SECURITY;

-- 1. Public insert allows prospective clients/students to submit from website contact form
DROP POLICY IF EXISTS "Allow public insert for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public insert for client inquiries"
  ON client_inquiries FOR INSERT
  WITH CHECK (true);

-- 2. Public read allows Admin console to view submissions
DROP POLICY IF EXISTS "Allow public read for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public read for client inquiries"
  ON client_inquiries FOR SELECT
  USING (true);

-- 3. Update policy allows Admin to change status or add follow-up notes
DROP POLICY IF EXISTS "Allow public update for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public update for client inquiries"
  ON client_inquiries FOR UPDATE
  USING (true);

-- 4. Delete policy allows moving items to Recycle Bin or removing spam
DROP POLICY IF EXISTS "Allow public delete for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public delete for client inquiries"
  ON client_inquiries FOR DELETE
  USING (true);

-- End of client_inquiries table schema
