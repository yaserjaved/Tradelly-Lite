/*
  # Add Customer Attachments

  ## Changes Made

  1. Schema Updates
     - Add `attachments` text[] field to customers table to store file URLs or paths
     - Default to empty array for backward compatibility

  2. Important Notes
     - Backward compatible - existing customers default to empty array
     - Attachments stored as array of strings (URLs or file paths)
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'customers' AND column_name = 'attachments'
  ) THEN
    ALTER TABLE customers ADD COLUMN attachments text[] DEFAULT '{}';
  END IF;
END $$;