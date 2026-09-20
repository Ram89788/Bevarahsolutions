-- ============================================================================
-- Supabase PostgreSQL Schema for Bevarah Solutions Platform
-- ============================================================================
-- Execute this SQL in your Supabase Project: Dashboard > SQL Editor > New Query
-- ============================================================================

-- ============================================================================
-- 1. Internship Applications Table
-- ============================================================================
CREATE TABLE IF NOT EXISTS internship_applications (
  id SERIAL PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  college TEXT NOT NULL,
  degree TEXT NOT NULL,
  branch TEXT NOT NULL,
  year_semester TEXT NOT NULL,
  domain TEXT NOT NULL,
  duration TEXT NOT NULL,
  profile_link TEXT,
  resume_object_path TEXT NOT NULL,
  resume_name TEXT NOT NULL,
  resume_content_type TEXT NOT NULL,
  resume_size INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Fast Index for Search & Sorting
CREATE INDEX IF NOT EXISTS idx_internship_applications_created_at 
  ON internship_applications (created_at DESC);

-- Enable RLS for internship applications
ALTER TABLE internship_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public insert for internship applications" ON internship_applications;
CREATE POLICY "Allow public insert for internship applications"
  ON internship_applications FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public read for internship applications" ON internship_applications;
CREATE POLICY "Allow public read for internship applications"
  ON internship_applications FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow public update for internship applications" ON internship_applications;
CREATE POLICY "Allow public update for internship applications"
  ON internship_applications FOR UPDATE
  USING (true);

DROP POLICY IF EXISTS "Allow public delete for internship applications" ON internship_applications;
CREATE POLICY "Allow public delete for internship applications"
  ON internship_applications FOR DELETE
  USING (true);

-- Storage Bucket for Resumes (PDF / DOC files)
INSERT INTO storage.buckets (id, name, public)
VALUES ('resumes', 'resumes', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Allow public uploads to resumes" ON storage.objects;
CREATE POLICY "Allow public uploads to resumes"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'resumes');

DROP POLICY IF EXISTS "Allow public read access to resumes" ON storage.objects;
CREATE POLICY "Allow public read access to resumes"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'resumes');

-- ============================================================================
-- 2. Uploaded Documents & Credential Records Table
-- ============================================================================
CREATE TABLE IF NOT EXISTS uploaded_documents (
  id SERIAL PRIMARY KEY,
  unique_id TEXT NOT NULL UNIQUE, -- Format: BHS-OFL-yeardatetime or BHS-COC-yeardatetime
  document_type TEXT DEFAULT 'Internship Certificate of Completion', -- 'Internship Offer Letter' | 'Internship Certificate of Completion'
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL, -- 'pdf', 'docx', 'xlsx', 'csv', etc.
  file_size INTEGER NOT NULL, -- in bytes (<= 5242880 = 5MB)
  file_url TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  college TEXT NOT NULL,
  degree TEXT,
  branch TEXT,
  year_semester TEXT,
  domain TEXT,
  duration TEXT,
  notes TEXT,
  uploaded_by TEXT DEFAULT 'Admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Fast Index for unique_id Lookups
CREATE INDEX IF NOT EXISTS idx_uploaded_documents_unique_id 
  ON uploaded_documents (unique_id);

-- Enable Row Level Security (RLS)
ALTER TABLE uploaded_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read for uploaded documents" ON uploaded_documents;
CREATE POLICY "Allow public read for uploaded documents"
  ON uploaded_documents FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow public insert for uploaded documents" ON uploaded_documents;
CREATE POLICY "Allow public insert for uploaded documents"
  ON uploaded_documents FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public update for uploaded documents" ON uploaded_documents;
CREATE POLICY "Allow public update for uploaded documents"
  ON uploaded_documents FOR UPDATE
  USING (true);

DROP POLICY IF EXISTS "Allow public delete for uploaded documents" ON uploaded_documents;
CREATE POLICY "Allow public delete for uploaded documents"
  ON uploaded_documents FOR DELETE
  USING (true);

-- Storage Bucket for Uploaded Documents (PDF, Word, Excel <= 5MB)
INSERT INTO storage.buckets (id, name, public)
VALUES ('documents', 'documents', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Allow public uploads to documents" ON storage.objects;
CREATE POLICY "Allow public uploads to documents"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'documents');

DROP POLICY IF EXISTS "Allow public read access to documents" ON storage.objects;
CREATE POLICY "Allow public read access to documents"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'documents');

-- ============================================================================
-- 3. Client Inquiries Table (Matches Website "Client Inquiries")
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

-- Fast Index for created_at
CREATE INDEX IF NOT EXISTS idx_client_inquiries_created_at
  ON client_inquiries (created_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE client_inquiries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public insert for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public insert for client inquiries"
  ON client_inquiries FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public read for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public read for client inquiries"
  ON client_inquiries FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow public update for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public update for client inquiries"
  ON client_inquiries FOR UPDATE
  USING (true);

DROP POLICY IF EXISTS "Allow public delete for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public delete for client inquiries"
  ON client_inquiries FOR DELETE
  USING (true);

-- ============================================================================
-- 4. Admin Users Table (For Super Admin and Admin Staff)
-- ============================================================================
CREATE TABLE IF NOT EXISTS admin_users (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  -- Stores PBKDF2-SHA256 hashes only. Never store plaintext passwords.
  -- Format: pbkdf2$<saltHex>$<hashHex>  (produced by the frontend hashPassword() helper)
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'admin', -- 'super_admin' or 'admin'
  status TEXT NOT NULL DEFAULT 'active', -- 'active' or 'suspended'
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS for admin_users
ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read for admin users auth" ON admin_users;
CREATE POLICY "Allow public read for admin users auth"
  ON admin_users FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow admin users insert" ON admin_users;
CREATE POLICY "Allow admin users insert"
  ON admin_users FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow admin users update" ON admin_users;
CREATE POLICY "Allow admin users update"
  ON admin_users FOR UPDATE
  USING (true);

DROP POLICY IF EXISTS "Allow admin users delete" ON admin_users;
CREATE POLICY "Allow admin users delete"
  ON admin_users FOR DELETE
  USING (true);

-- IMPORTANT: Do NOT insert plaintext passwords in this file.
-- Run supabase_password_migration.sql to seed admin accounts with hashed passwords.
-- The hash format is: pbkdf2$<saltHex>$<hashHex>  (PBKDF2-SHA256, 100k iterations)

-- ============================================================================
-- 5. Recycle Bin Table
-- ============================================================================
CREATE TABLE IF NOT EXISTS recycle_bin (
  id SERIAL PRIMARY KEY,
  item_type TEXT NOT NULL, -- 'application', 'document', 'inquiry'
  original_id TEXT NOT NULL,
  item_data JSONB NOT NULL,
  deleted_by TEXT NOT NULL DEFAULT 'Admin',
  deleted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE recycle_bin ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public all for recycle bin" ON recycle_bin;
CREATE POLICY "Allow public all for recycle bin"
  ON recycle_bin FOR ALL
  USING (true)
  WITH CHECK (true);
