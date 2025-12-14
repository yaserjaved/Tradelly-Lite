/*
  # Add Accounting Module Settings

  ## Overview
  Add module enable/disable settings for accounting features (quotations, sales orders, invoicing).
  Teams can control which modules are active based on their business needs.

  ## Changes

  ### 1. Add Module Settings Columns to accounting_settings
  - `modules_enabled` (jsonb) - Stores which modules are enabled
    - Default: All modules enabled
    - Structure: { "quotations": true, "sales_orders": true, "invoices": true }

  ## Notes
  - All modules are enabled by default for backward compatibility
  - Teams can selectively disable modules they don't need
*/

-- Add modules_enabled column to accounting_settings
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'accounting_settings' AND column_name = 'modules_enabled'
  ) THEN
    ALTER TABLE accounting_settings 
    ADD COLUMN modules_enabled jsonb DEFAULT '{"quotations": true, "sales_orders": true, "invoices": true}'::jsonb;
  END IF;
END $$;

-- Update existing rows to have default module settings
UPDATE accounting_settings 
SET modules_enabled = '{"quotations": true, "sales_orders": true, "invoices": true}'::jsonb
WHERE modules_enabled IS NULL;
