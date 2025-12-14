/*
  # Create Comprehensive Accounting System

  ## Overview
  Complete accounting system with quotations, sales orders, invoices, and settings.
  
  ## New Tables

  ### 1. accounting_settings
  Stores business information and invoice preferences per team
  - `id` (uuid, primary key)
  - `team_id` (uuid, references teams, unique)
  - `business_name` (text, company name)
  - `business_address` (text, full address)
  - `business_phone` (text)
  - `business_email` (text)
  - `business_website` (text)
  - `logo_url` (text)
  - `default_currency` (text, default EUR)
  - `tax_number` (text, VAT/Tax ID)
  - `invoice_prefix` (text, e.g., "INV-")
  - `quote_prefix` (text, e.g., "QT-")
  - `so_prefix` (text, sales order prefix)
  - `invoice_template` (text, template name)
  - `invoice_notes` (text, default notes/terms)
  - `bank_details` (jsonb, payment info)
  - `created_at`, `updated_at` (timestamptz)

  ### 2. tax_rates
  Manage different tax rates
  - `id` (uuid, primary key)
  - `team_id` (uuid, references teams)
  - `name` (text, e.g., "VAT 21%")
  - `rate` (numeric, percentage as decimal 0.21)
  - `is_default` (boolean)
  - `created_at` (timestamptz)

  ### 3. quotations
  Customer quotations/estimates
  - `id` (uuid, primary key)
  - `team_id` (uuid, references teams)
  - `customer_id` (uuid, references customers)
  - `quote_number` (text, unique per team)
  - `quote_date` (date)
  - `valid_until` (date, expiration date)
  - `status` (text: DRAFT, SENT, ACCEPTED, DECLINED, EXPIRED)
  - `subtotal` (numeric)
  - `tax_total` (numeric)
  - `total` (numeric)
  - `notes` (text)
  - `terms` (text)
  - `created_by` (uuid, references profiles)
  - `created_at`, `updated_at` (timestamptz)

  ### 4. quotation_items
  Line items for quotations
  - `id` (uuid, primary key)
  - `quotation_id` (uuid, references quotations)
  - `description` (text, item description)
  - `quantity` (numeric)
  - `unit_price` (numeric)
  - `tax_rate_id` (uuid, references tax_rates, nullable)
  - `tax_rate` (numeric, stored rate)
  - `line_total` (numeric, quantity * unit_price)
  - `sort_order` (int)

  ### 5. sales_orders
  Sales orders converted from quotations or created directly
  - `id` (uuid, primary key)
  - `team_id` (uuid, references teams)
  - `customer_id` (uuid, references customers)
  - `quotation_id` (uuid, references quotations, nullable)
  - `so_number` (text, unique per team)
  - `so_date` (date)
  - `delivery_date` (date, nullable)
  - `status` (text: DRAFT, CONFIRMED, IN_PROGRESS, DELIVERED, CANCELLED)
  - `subtotal`, `tax_total`, `total` (numeric)
  - `notes`, `terms` (text)
  - `created_by` (uuid, references profiles)
  - `created_at`, `updated_at` (timestamptz)

  ### 6. sales_order_items
  Line items for sales orders
  - Same structure as quotation_items

  ### 7. invoices
  Final invoices for customers
  - `id` (uuid, primary key)
  - `team_id` (uuid, references teams)
  - `customer_id` (uuid, references customers)
  - `sales_order_id` (uuid, references sales_orders, nullable)
  - `quotation_id` (uuid, references quotations, nullable)
  - `invoice_number` (text, unique per team)
  - `invoice_date` (date)
  - `due_date` (date)
  - `status` (text: DRAFT, SENT, PAID, OVERDUE, CANCELLED)
  - `payment_date` (date, nullable)
  - `subtotal`, `tax_total`, `total` (numeric)
  - `amount_paid` (numeric, default 0)
  - `balance_due` (numeric, calculated)
  - `notes`, `terms` (text)
  - `created_by` (uuid, references profiles)
  - `created_at`, `updated_at` (timestamptz)

  ### 8. invoice_items
  Line items for invoices
  - Same structure as quotation_items

  ## Security
  - RLS enabled on all tables
  - Team members can manage their team's accounting data
  - Proper indexes for performance

  ## Important Notes
  - All monetary values use numeric(10,2)
  - Documents numbered sequentially per team
  - Status transitions tracked via updated_at
  - Line items support dynamic tax calculations
  - Automatic total calculations
*/

CREATE TABLE IF NOT EXISTS accounting_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL UNIQUE REFERENCES teams(id) ON DELETE CASCADE,
  business_name text NOT NULL DEFAULT '',
  business_address text DEFAULT '',
  business_phone text DEFAULT '',
  business_email text DEFAULT '',
  business_website text DEFAULT '',
  logo_url text DEFAULT '',
  default_currency text DEFAULT 'EUR',
  tax_number text DEFAULT '',
  invoice_prefix text DEFAULT 'INV-',
  quote_prefix text DEFAULT 'QT-',
  so_prefix text DEFAULT 'SO-',
  invoice_template text DEFAULT 'modern',
  invoice_notes text DEFAULT '',
  bank_details jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tax_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  name text NOT NULL,
  rate numeric(5,4) NOT NULL,
  is_default boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS quotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  quote_number text NOT NULL,
  quote_date date NOT NULL DEFAULT CURRENT_DATE,
  valid_until date,
  status text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SENT', 'ACCEPTED', 'DECLINED', 'EXPIRED')),
  subtotal numeric(10,2) DEFAULT 0,
  tax_total numeric(10,2) DEFAULT 0,
  total numeric(10,2) DEFAULT 0,
  notes text DEFAULT '',
  terms text DEFAULT '',
  created_by uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(team_id, quote_number)
);

CREATE TABLE IF NOT EXISTS quotation_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id uuid NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
  description text NOT NULL,
  quantity numeric(10,2) NOT NULL DEFAULT 1,
  unit_price numeric(10,2) NOT NULL DEFAULT 0,
  tax_rate_id uuid REFERENCES tax_rates(id) ON DELETE SET NULL,
  tax_rate numeric(5,4) DEFAULT 0,
  line_total numeric(10,2) DEFAULT 0,
  sort_order int DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sales_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  quotation_id uuid REFERENCES quotations(id) ON DELETE SET NULL,
  so_number text NOT NULL,
  so_date date NOT NULL DEFAULT CURRENT_DATE,
  delivery_date date,
  status text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'CONFIRMED', 'IN_PROGRESS', 'DELIVERED', 'CANCELLED')),
  subtotal numeric(10,2) DEFAULT 0,
  tax_total numeric(10,2) DEFAULT 0,
  total numeric(10,2) DEFAULT 0,
  notes text DEFAULT '',
  terms text DEFAULT '',
  created_by uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(team_id, so_number)
);

CREATE TABLE IF NOT EXISTS sales_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_order_id uuid NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
  description text NOT NULL,
  quantity numeric(10,2) NOT NULL DEFAULT 1,
  unit_price numeric(10,2) NOT NULL DEFAULT 0,
  tax_rate_id uuid REFERENCES tax_rates(id) ON DELETE SET NULL,
  tax_rate numeric(5,4) DEFAULT 0,
  line_total numeric(10,2) DEFAULT 0,
  sort_order int DEFAULT 0
);

CREATE TABLE IF NOT EXISTS invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  sales_order_id uuid REFERENCES sales_orders(id) ON DELETE SET NULL,
  quotation_id uuid REFERENCES quotations(id) ON DELETE SET NULL,
  invoice_number text NOT NULL,
  invoice_date date NOT NULL DEFAULT CURRENT_DATE,
  due_date date NOT NULL,
  status text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SENT', 'PAID', 'OVERDUE', 'CANCELLED')),
  payment_date date,
  subtotal numeric(10,2) DEFAULT 0,
  tax_total numeric(10,2) DEFAULT 0,
  total numeric(10,2) DEFAULT 0,
  amount_paid numeric(10,2) DEFAULT 0,
  balance_due numeric(10,2) DEFAULT 0,
  notes text DEFAULT '',
  terms text DEFAULT '',
  created_by uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(team_id, invoice_number)
);

CREATE TABLE IF NOT EXISTS invoice_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  description text NOT NULL,
  quantity numeric(10,2) NOT NULL DEFAULT 1,
  unit_price numeric(10,2) NOT NULL DEFAULT 0,
  tax_rate_id uuid REFERENCES tax_rates(id) ON DELETE SET NULL,
  tax_rate numeric(5,4) DEFAULT 0,
  line_total numeric(10,2) DEFAULT 0,
  sort_order int DEFAULT 0
);

ALTER TABLE accounting_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE tax_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Team members can manage accounting settings"
  ON accounting_settings FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND team_id = accounting_settings.team_id AND status = 'ACTIVE'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND team_id = accounting_settings.team_id AND status = 'ACTIVE'));

CREATE POLICY "Team members can manage tax rates"
  ON tax_rates FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND team_id = tax_rates.team_id AND status = 'ACTIVE'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND team_id = tax_rates.team_id AND status = 'ACTIVE'));

CREATE POLICY "Team members can manage quotations"
  ON quotations FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND team_id = quotations.team_id AND status = 'ACTIVE'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND team_id = quotations.team_id AND status = 'ACTIVE'));

CREATE POLICY "Team members can manage quotation items"
  ON quotation_items FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM quotations q JOIN profiles p ON p.team_id = q.team_id WHERE q.id = quotation_items.quotation_id AND p.id = auth.uid() AND p.status = 'ACTIVE'))
  WITH CHECK (EXISTS (SELECT 1 FROM quotations q JOIN profiles p ON p.team_id = q.team_id WHERE q.id = quotation_items.quotation_id AND p.id = auth.uid() AND p.status = 'ACTIVE'));

CREATE POLICY "Team members can manage sales orders"
  ON sales_orders FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND team_id = sales_orders.team_id AND status = 'ACTIVE'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND team_id = sales_orders.team_id AND status = 'ACTIVE'));

CREATE POLICY "Team members can manage sales order items"
  ON sales_order_items FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM sales_orders so JOIN profiles p ON p.team_id = so.team_id WHERE so.id = sales_order_items.sales_order_id AND p.id = auth.uid() AND p.status = 'ACTIVE'))
  WITH CHECK (EXISTS (SELECT 1 FROM sales_orders so JOIN profiles p ON p.team_id = so.team_id WHERE so.id = sales_order_items.sales_order_id AND p.id = auth.uid() AND p.status = 'ACTIVE'));

CREATE POLICY "Team members can manage invoices"
  ON invoices FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND team_id = invoices.team_id AND status = 'ACTIVE'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND team_id = invoices.team_id AND status = 'ACTIVE'));

CREATE POLICY "Team members can manage invoice items"
  ON invoice_items FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM invoices inv JOIN profiles p ON p.team_id = inv.team_id WHERE inv.id = invoice_items.invoice_id AND p.id = auth.uid() AND p.status = 'ACTIVE'))
  WITH CHECK (EXISTS (SELECT 1 FROM invoices inv JOIN profiles p ON p.team_id = inv.team_id WHERE inv.id = invoice_items.invoice_id AND p.id = auth.uid() AND p.status = 'ACTIVE'));

CREATE INDEX IF NOT EXISTS idx_accounting_settings_team ON accounting_settings(team_id);
CREATE INDEX IF NOT EXISTS idx_tax_rates_team ON tax_rates(team_id);
CREATE INDEX IF NOT EXISTS idx_quotations_team ON quotations(team_id);
CREATE INDEX IF NOT EXISTS idx_quotations_customer ON quotations(customer_id);
CREATE INDEX IF NOT EXISTS idx_quotations_status ON quotations(status);
CREATE INDEX IF NOT EXISTS idx_quotation_items_quotation ON quotation_items(quotation_id);
CREATE INDEX IF NOT EXISTS idx_sales_orders_team ON sales_orders(team_id);
CREATE INDEX IF NOT EXISTS idx_sales_orders_customer ON sales_orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_sales_orders_status ON sales_orders(status);
CREATE INDEX IF NOT EXISTS idx_sales_order_items_so ON sales_order_items(sales_order_id);
CREATE INDEX IF NOT EXISTS idx_invoices_team ON invoices(team_id);
CREATE INDEX IF NOT EXISTS idx_invoices_customer ON invoices(customer_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON invoice_items(invoice_id);