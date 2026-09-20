-- ============================================================================
-- Clean / Reset Database Script for Bevarah Solutions
-- ============================================================================
-- Execute this script in your Supabase Dashboard:
-- https://supabase.com/dashboard/project/xvkxieibogajqfkiqfnz/sql/new
--
-- What this script does:
-- 1. Cleans all rows from internship_applications and resets the ID counter.
-- 2. Cleans all rows from uploaded_documents and resets the ID counter.
-- 3. Cleans all rows from client_inquiries and resets the ID counter.
-- 4. Cleans all rows from recycle_bin.
-- 5. Configures DELETE and UPDATE RLS policies on internship_applications so
--    administrators can delete/manage records directly from the frontend.
-- 6. Removes obsolete demo/unwanted tables (certificates, internships).
-- ============================================================================

-- Step 1: Wipe all internship applications and reset ID
TRUNCATE TABLE internship_applications RESTART IDENTITY CASCADE;

-- Step 2: Wipe all uploaded documents and reset ID
TRUNCATE TABLE uploaded_documents RESTART IDENTITY CASCADE;

-- Step 3: Wipe all client inquiries and reset ID (if table exists)
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'client_inquiries') THEN
    TRUNCATE TABLE client_inquiries RESTART IDENTITY CASCADE;
  END IF;
END $$;

-- Step 4: Wipe recycle bin
TRUNCATE TABLE recycle_bin RESTART IDENTITY CASCADE;

-- Step 5: Add DELETE & UPDATE policies on internship_applications
-- (Previously missing, which prevented deletion of applications)
DROP POLICY IF EXISTS "Allow public delete for internship applications" ON internship_applications;
CREATE POLICY "Allow public delete for internship applications"
  ON internship_applications FOR DELETE
  USING (true);

DROP POLICY IF EXISTS "Allow public update for internship applications" ON internship_applications;
CREATE POLICY "Allow public update for internship applications"
  ON internship_applications FOR UPDATE
  USING (true);

-- Step 6: Ensure uploaded_documents has all policies
DROP POLICY IF EXISTS "Allow public delete for uploaded documents" ON uploaded_documents;
CREATE POLICY "Allow public delete for uploaded documents"
  ON uploaded_documents FOR DELETE
  USING (true);

-- Step 7: Drop legacy tables if they still exist
DROP TABLE IF EXISTS certificates CASCADE;
DROP TABLE IF EXISTS internships CASCADE;
DROP VIEW IF EXISTS contact_inquiries CASCADE;

-- Step 8: Verify table counts (should all return 0)
SELECT 'internship_applications' AS table_name, count(*) AS total_records FROM internship_applications
UNION ALL
SELECT 'uploaded_documents' AS table_name, count(*) AS total_records FROM uploaded_documents
UNION ALL
SELECT 'recycle_bin' AS table_name, count(*) AS total_records FROM recycle_bin;
