-- ============================================================================
-- supabase_password_migration.sql
-- Bevarah Solutions Admin Password Security Migration (Updated)
-- ============================================================================
-- Run this in the Supabase SQL Editor.
-- ============================================================================

-- Step 1: Add password_hash column if it does not exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'admin_users' AND column_name = 'password_hash'
  ) THEN
    ALTER TABLE admin_users ADD COLUMN password_hash TEXT;
    RAISE NOTICE 'Added password_hash column.';
  END IF;
END $$;

-- Step 2: Make the old plaintext "password" column NULLABLE so INSERT doesn't fail
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'admin_users' AND column_name = 'password'
  ) THEN
    ALTER TABLE admin_users ALTER COLUMN password DROP NOT NULL;
    RAISE NOTICE 'Relaxed NOT NULL constraint on old password column.';
  END IF;
END $$;

-- Step 3: Insert / update admin accounts with PBKDF2-SHA256 hashed passwords
INSERT INTO admin_users (username, password_hash, full_name, email, role, status)
VALUES
  (
    'admin',
    'pbkdf2$543032e5bf6e58d15d26db0fbc9a0e63$ee3feaffb8d5b7012bb540b96377bc224d59edd4f5a3c2c23d911f27f586d8d3',
    'Primary Super Admin',
    'admin@bevarahsolutions.com',
    'super_admin',
    'active'
  ),
  (
    'bevarah',
    'pbkdf2$2fc2134cabba54b601176f99b95f03d0$58d5208bb05f400364db43dccc001f1748b8c5a99ddb2fc81c86c19e9860bbe4',
    'Operations Executive',
    'contact@bevarahsolutions.com',
    'admin',
    'active'
  )
ON CONFLICT (username) DO UPDATE SET
  password_hash = EXCLUDED.password_hash,
  role          = EXCLUDED.role,
  status        = EXCLUDED.status;

-- Step 4: Make password_hash NOT NULL
ALTER TABLE admin_users ALTER COLUMN password_hash SET NOT NULL;

-- Step 5: Drop the old plaintext password column completely
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'admin_users' AND column_name = 'password'
  ) THEN
    ALTER TABLE admin_users DROP COLUMN password;
    RAISE NOTICE 'Dropped plaintext password column.';
  END IF;
END $$;

-- Step 6: Confirmation check
SELECT id, username, full_name, role, status,
       LEFT(password_hash, 30) || '...' AS hash_preview
FROM admin_users;
