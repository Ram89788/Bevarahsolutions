-- ============================================================================
-- Supabase Schema Update: Add document_type to uploaded_documents
-- ============================================================================
-- Execute in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/xvkxieibogajqfkiqfnz/sql/new
-- ============================================================================

-- 1. Add document_type column to distinguish Offer Letters vs Completion Certificates
ALTER TABLE uploaded_documents 
ADD COLUMN IF NOT EXISTS document_type TEXT DEFAULT 'Internship Certificate of Completion';

-- 2. Fast Index for document_type
CREATE INDEX IF NOT EXISTS idx_uploaded_documents_doc_type 
ON uploaded_documents (document_type);

-- 3. Retroactively set document_type based on unique_id prefix if any exist
UPDATE uploaded_documents 
SET document_type = 'Internship Offer Letter'
WHERE unique_id LIKE 'BHS-OFL%' OR unique_id ILIKE '%OFL%';

UPDATE uploaded_documents 
SET document_type = 'Internship Certificate of Completion'
WHERE unique_id LIKE 'BHS-COC%' OR unique_id ILIKE '%COC%';
