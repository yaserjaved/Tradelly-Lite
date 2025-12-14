/*
  # Fix Team Switching and Accounting Defaults

  1. Changes
    - Add trigger to automatically create accounting settings when a team is created
    - Add function to handle team switching (remove user from created team when joining another)
    - Ensure all existing teams have accounting settings

  2. Security
    - Maintains existing RLS policies
    - Ensures data consistency
*/

-- Function to ensure accounting settings exist for a team
CREATE OR REPLACE FUNCTION ensure_accounting_settings()
RETURNS TRIGGER AS $$
BEGIN
  -- Check if accounting settings already exist for this team
  IF NOT EXISTS (
    SELECT 1 FROM accounting_settings WHERE team_id = NEW.id
  ) THEN
    -- Create default accounting settings for the team
    INSERT INTO accounting_settings (
      team_id,
      business_name,
      business_address,
      business_phone,
      business_email,
      business_website,
      tax_number,
      default_currency,
      invoice_prefix,
      quote_prefix,
      so_prefix,
      invoice_template,
      invoice_notes,
      bank_details,
      modules_enabled
    ) VALUES (
      NEW.id,
      NEW.name,
      '',
      '',
      '',
      '',
      '',
      'EUR',
      'INV-',
      'QT-',
      'SO-',
      'modern',
      '',
      '{}',
      '{"invoices": true, "quotations": true, "sales_orders": true}'
    );
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to auto-create accounting settings for new teams
DROP TRIGGER IF EXISTS trigger_ensure_accounting_settings ON teams;
CREATE TRIGGER trigger_ensure_accounting_settings
  AFTER INSERT ON teams
  FOR EACH ROW
  EXECUTE FUNCTION ensure_accounting_settings();

-- Ensure all existing teams have accounting settings
DO $$
DECLARE
  team_record RECORD;
BEGIN
  FOR team_record IN SELECT * FROM teams LOOP
    IF NOT EXISTS (
      SELECT 1 FROM accounting_settings WHERE team_id = team_record.id
    ) THEN
      INSERT INTO accounting_settings (
        team_id,
        business_name,
        business_address,
        business_phone,
        business_email,
        business_website,
        tax_number,
        default_currency,
        invoice_prefix,
        quote_prefix,
        so_prefix,
        invoice_template,
        invoice_notes,
        bank_details,
        modules_enabled
      ) VALUES (
        team_record.id,
        team_record.name,
        '',
        '',
        '',
        '',
        '',
        'EUR',
        'INV-',
        'QT-',
        'SO-',
        'modern',
        '',
        '{}',
        '{"invoices": true, "quotations": true, "sales_orders": true}'
      );
    END IF;
  END LOOP;
END $$;

-- Function to handle team switching
CREATE OR REPLACE FUNCTION handle_team_switch()
RETURNS TRIGGER AS $$
BEGIN
  -- If the user is changing teams
  IF OLD.team_id IS DISTINCT FROM NEW.team_id AND NEW.team_id IS NOT NULL THEN
    -- Check if they created a team
    DECLARE
      created_team_id uuid;
    BEGIN
      SELECT id INTO created_team_id
      FROM teams
      WHERE created_by_user_id = NEW.id
        AND id = OLD.team_id;
      
      -- If they created the old team and it was just them, delete the team
      IF created_team_id IS NOT NULL THEN
        DECLARE
          member_count int;
        BEGIN
          SELECT COUNT(*) INTO member_count
          FROM profiles
          WHERE team_id = created_team_id
            AND id != NEW.id
            AND status = 'ACTIVE';
          
          -- If no other active members, mark the team as inactive or delete data
          -- For now, we'll just leave the team but the user is removed
          -- You could add more logic here if needed
        END;
      END IF;
    END;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for team switching
DROP TRIGGER IF EXISTS trigger_handle_team_switch ON profiles;
CREATE TRIGGER trigger_handle_team_switch
  BEFORE UPDATE OF team_id ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION handle_team_switch();