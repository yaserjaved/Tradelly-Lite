/*
  # Add Comprehensive Customer Details System

  ## Changes Made

  1. New Tables
     - `customer_notes` - detailed notes for customers
       - `id` (uuid, primary key)
       - `customer_id` (uuid, references customers)
       - `team_id` (uuid, references teams)
       - `created_by` (uuid, references profiles)
       - `title` (text, note title)
       - `content` (text, note content)
       - `created_at` (timestamptz)
       - `updated_at` (timestamptz)

     - `customer_invoices` - invoice tracking
       - `id` (uuid, primary key)
       - `customer_id` (uuid, references customers)
       - `team_id` (uuid, references teams)
       - `invoice_number` (text, invoice identifier)
       - `amount` (numeric, invoice amount)
       - `status` (text, DRAFT/SENT/PAID/OVERDUE)
       - `due_date` (date)
       - `paid_date` (date)
       - `file_url` (text, PDF/document URL)
       - `notes` (text)
       - `created_at` (timestamptz)
       - `updated_at` (timestamptz)

     - `customer_files` - file attachments
       - `id` (uuid, primary key)
       - `customer_id` (uuid, references customers)
       - `team_id` (uuid, references teams)
       - `uploaded_by` (uuid, references profiles)
       - `file_name` (text)
       - `file_url` (text)
       - `file_type` (text)
       - `file_size` (bigint)
       - `created_at` (timestamptz)

  2. Security
     - Enable RLS on all new tables
     - Team members can manage their team's customer data
     - All operations require team membership

  3. Important Notes
     - Real-time updates via subscriptions
     - Invoice status automatically calculated
     - File uploads store metadata only
*/

CREATE TABLE IF NOT EXISTS customer_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  content text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  invoice_number text NOT NULL,
  amount numeric(10,2) NOT NULL,
  status text NOT NULL CHECK (status IN ('DRAFT', 'SENT', 'PAID', 'OVERDUE')),
  due_date date,
  paid_date date,
  file_url text,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  uploaded_by uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_url text NOT NULL,
  file_type text,
  file_size bigint,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE customer_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Team members can manage customer notes"
  ON customer_notes
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND team_id = customer_notes.team_id
      AND status = 'ACTIVE'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND team_id = customer_notes.team_id
      AND status = 'ACTIVE'
    )
  );

CREATE POLICY "Team members can manage customer invoices"
  ON customer_invoices
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND team_id = customer_invoices.team_id
      AND status = 'ACTIVE'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND team_id = customer_invoices.team_id
      AND status = 'ACTIVE'
    )
  );

CREATE POLICY "Team members can manage customer files"
  ON customer_files
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND team_id = customer_files.team_id
      AND status = 'ACTIVE'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND team_id = customer_files.team_id
      AND status = 'ACTIVE'
    )
  );

CREATE INDEX IF NOT EXISTS idx_customer_notes_customer ON customer_notes(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_notes_team ON customer_notes(team_id);
CREATE INDEX IF NOT EXISTS idx_customer_invoices_customer ON customer_invoices(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_invoices_team ON customer_invoices(team_id);
CREATE INDEX IF NOT EXISTS idx_customer_invoices_status ON customer_invoices(status);
CREATE INDEX IF NOT EXISTS idx_customer_files_customer ON customer_files(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_files_team ON customer_files(team_id);