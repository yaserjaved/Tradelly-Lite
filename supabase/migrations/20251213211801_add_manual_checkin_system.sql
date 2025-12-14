/*
  # Add Manual Check-in System

  ## Changes Made

  1. Schema Updates
     - Make `job_id` nullable in `time_entries` table to support manual check-ins without a specific job
     - This allows users to check in/out for general work time tracking via calendar

  2. Security
     - Existing RLS policies remain unchanged and secure
     - Manual time entries still require team membership

  ## Important Notes
  - This change is backward compatible
  - Existing time entries with `job_id` are unaffected
  - New time entries can be created without a job assignment (manual check-ins)
*/

-- Make job_id nullable to support manual check-ins
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'time_entries' 
    AND column_name = 'job_id'
    AND is_nullable = 'NO'
  ) THEN
    ALTER TABLE time_entries ALTER COLUMN job_id DROP NOT NULL;
  END IF;
END $$;