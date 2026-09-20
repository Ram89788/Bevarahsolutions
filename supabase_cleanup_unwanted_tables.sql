-- ============================================================================
-- SQL Cleanup Script: Drop Unwanted Tables and Views from Supabase
-- ============================================================================
-- Run this snippet in your Supabase Project: Dashboard > SQL Editor > New Query
-- URL: https://supabase.com/dashboard/project/xvkxieibogajqfkiqfnz/sql/new
-- ============================================================================

-- 1. Drop the contact_inquiries VIEW (removes the eye-icon view from your Table Editor)
DROP VIEW IF EXISTS contact_inquiries CASCADE;

-- 2. Drop the unused internships table (removes the table from Table Editor)
DROP TABLE IF EXISTS internships CASCADE;

-- 3. Drop the unused certificates table (removes the table from Table Editor)
DROP TABLE IF EXISTS certificates CASCADE;
