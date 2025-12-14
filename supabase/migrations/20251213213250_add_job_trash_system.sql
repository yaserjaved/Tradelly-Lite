/*
  # Add Job Trash/Recovery System

  ## Changes Made

  1. Schema Updates
     - Add `deleted` boolean field to jobs table (default false)
     - Add `deleted_at` timestamptz field to track deletion time
     - Add `deleted_by_user_id` uuid field to track who deleted it

  2. Important Notes
     - Backward compatible - existing jobs default to deleted = false
     - Jobs with deleted = true will be hidden from main views
     - Deleted jobs can be recovered by setting deleted = false
     - Permanent deletion still available via actual DELETE operation
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'jobs' AND column_name = 'deleted'
  ) THEN
    ALTER TABLE jobs ADD COLUMN deleted boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'jobs' AND column_name = 'deleted_at'
  ) THEN
    ALTER TABLE jobs ADD COLUMN deleted_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'jobs' AND column_name = 'deleted_by_user_id'
  ) THEN
    ALTER TABLE jobs ADD COLUMN deleted_by_user_id uuid REFERENCES profiles(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_jobs_deleted ON jobs(deleted);