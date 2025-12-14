/*
  # Tradelly Lite - Initial Database Schema

  ## Overview
  This migration creates the complete database schema for the Tradelly Lite team management application.

  ## New Tables

  1. `teams` - Business teams/organizations
     - `id` (uuid, primary key)
     - `name` (text) - Team display name
     - `invite_code` (text, unique) - Code for joining the team
     - `created_by_user_id` (uuid) - User who created the team
     - `industry` (text) - Business industry type
     - `size` (text) - Team size range
     - `created_at` (timestamptz)

  2. `profiles` - User profiles extending Supabase auth.users
     - `id` (uuid, primary key, references auth.users)
     - `name` (text) - Display name
     - `email` (text, unique)
     - `role` (text) - System role: PLATFORM_ADMIN or USER
     - `team_id` (uuid) - Associated team
     - `team_role` (text) - Role in team: OWNER or MEMBER
     - `status` (text) - User status: ACTIVE, PENDING, REJECTED
     - `avatar` (text) - Avatar URL
     - `phone` (text) - Phone number
     - `bio` (text) - User biography
     - `skills` (text[]) - Array of skills
     - `joined_at` (timestamptz)

  3. `customers` - Customer records per team
     - `id` (uuid, primary key)
     - `team_id` (uuid) - Owning team
     - `name`, `phone`, `email`, `address`, `notes`
     - `created_at` (timestamptz)

  4. `jobs` - Job/task records
     - `id` (uuid, primary key)
     - `team_id` (uuid) - Owning team
     - `title`, `description`
     - `status` (text) - TODO, IN_PROGRESS, DONE
     - `priority` (text) - LOW, MED, HIGH
     - `due_date` (timestamptz)
     - `customer_id` (uuid) - Associated customer
     - `assigned_user_id` (uuid) - Assigned team member
     - `created_by_user_id` (uuid) - Creator
     - `tags` (text[]) - Job tags
     - `archived`, `archived_at` - Archive status
     - `share_token`, `share_pin` - Public sharing
     - `pinned` - Pin status
     - `created_at`, `updated_at` (timestamptz)

  5. `job_messages` - Messages/notes on jobs or team chat
     - `id` (uuid, primary key)
     - `job_id` (uuid, nullable) - Associated job (null for team chat)
     - `team_id` (uuid) - Team for filtering
     - `user_id` (uuid, nullable) - Author (null for guest)
     - `guest_name` (text) - Guest name for customer messages
     - `type` (text) - TEXT, NOTE, PHOTO, FILE
     - `text`, `file_url`, `file_name`
     - `reply_to_id` (uuid) - Reply reference
     - `is_pinned`, `is_edited`
     - `created_at` (timestamptz)

  6. `time_entries` - Time tracking records
     - `id` (uuid, primary key)
     - `job_id` (uuid) - Associated job
     - `team_id` (uuid) - Owning team
     - `user_id` (uuid) - Worker
     - `start_time`, `end_time` (timestamptz)
     - `duration_minutes` (integer)
     - `note` (text)
     - `created_at` (timestamptz)

  ## Security
  - RLS enabled on all tables
  - Policies restrict access based on team membership and ownership
*/

-- Create teams table
CREATE TABLE IF NOT EXISTS teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  invite_code text UNIQUE NOT NULL,
  created_by_user_id uuid,
  industry text NOT NULL DEFAULT '',
  size text NOT NULL DEFAULT '1-5',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE teams ENABLE ROW LEVEL SECURITY;

-- Create profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  name text NOT NULL,
  email text UNIQUE NOT NULL,
  role text NOT NULL DEFAULT 'USER' CHECK (role IN ('PLATFORM_ADMIN', 'USER')),
  team_id uuid REFERENCES teams(id) ON DELETE SET NULL,
  team_role text CHECK (team_role IN ('OWNER', 'MEMBER')),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('ACTIVE', 'PENDING', 'REJECTED')),
  avatar text,
  phone text,
  bio text,
  skills text[] DEFAULT '{}',
  joined_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Create customers table
CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  name text NOT NULL,
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  notes text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE customers ENABLE ROW LEVEL SECURITY;

-- Create jobs table
CREATE TABLE IF NOT EXISTS jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'TODO' CHECK (status IN ('TODO', 'IN_PROGRESS', 'DONE')),
  priority text NOT NULL DEFAULT 'MED' CHECK (priority IN ('LOW', 'MED', 'HIGH')),
  due_date timestamptz,
  customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  assigned_user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_by_user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  tags text[] DEFAULT '{}',
  archived boolean DEFAULT false,
  archived_at timestamptz,
  share_token text,
  share_pin text,
  pinned boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;

-- Create job_messages table
CREATE TABLE IF NOT EXISTS job_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid REFERENCES jobs(id) ON DELETE CASCADE,
  team_id uuid REFERENCES teams(id) ON DELETE CASCADE,
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  guest_name text,
  type text NOT NULL DEFAULT 'TEXT' CHECK (type IN ('TEXT', 'NOTE', 'PHOTO', 'FILE')),
  text text,
  file_url text,
  file_name text,
  reply_to_id uuid REFERENCES job_messages(id) ON DELETE SET NULL,
  is_pinned boolean DEFAULT false,
  is_edited boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE job_messages ENABLE ROW LEVEL SECURITY;

-- Create time_entries table
CREATE TABLE IF NOT EXISTS time_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  start_time timestamptz NOT NULL DEFAULT now(),
  end_time timestamptz,
  duration_minutes integer,
  note text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE time_entries ENABLE ROW LEVEL SECURITY;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_profiles_team_id ON profiles(team_id);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email);
CREATE INDEX IF NOT EXISTS idx_customers_team_id ON customers(team_id);
CREATE INDEX IF NOT EXISTS idx_jobs_team_id ON jobs(team_id);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
CREATE INDEX IF NOT EXISTS idx_jobs_share_token ON jobs(share_token);
CREATE INDEX IF NOT EXISTS idx_job_messages_job_id ON job_messages(job_id);
CREATE INDEX IF NOT EXISTS idx_job_messages_team_id ON job_messages(team_id);
CREATE INDEX IF NOT EXISTS idx_time_entries_team_id ON time_entries(team_id);
CREATE INDEX IF NOT EXISTS idx_time_entries_job_id ON time_entries(job_id);

-- RLS Policies for profiles
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can view team members"
  ON profiles FOR SELECT
  TO authenticated
  USING (
    team_id IS NOT NULL AND 
    team_id IN (SELECT team_id FROM profiles WHERE id = auth.uid())
  );

CREATE POLICY "Platform admins can view all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'PLATFORM_ADMIN')
  );

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Team owners can update member status"
  ON profiles FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p 
      WHERE p.id = auth.uid() 
      AND p.team_role = 'OWNER' 
      AND p.team_id = profiles.team_id
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles p 
      WHERE p.id = auth.uid() 
      AND p.team_role = 'OWNER' 
      AND p.team_id = profiles.team_id
    )
  );

CREATE POLICY "Platform admins can update any profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'PLATFORM_ADMIN')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'PLATFORM_ADMIN')
  );

CREATE POLICY "Platform admins can delete profiles"
  ON profiles FOR DELETE
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'PLATFORM_ADMIN')
  );

-- RLS Policies for teams
CREATE POLICY "Authenticated users can view teams they belong to"
  ON teams FOR SELECT
  TO authenticated
  USING (
    id IN (SELECT team_id FROM profiles WHERE id = auth.uid())
    OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'PLATFORM_ADMIN')
  );

CREATE POLICY "Authenticated users can create teams"
  ON teams FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by_user_id);

CREATE POLICY "Team owners can update their team"
  ON teams FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND team_id = teams.id 
      AND team_role = 'OWNER'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND team_id = teams.id 
      AND team_role = 'OWNER'
    )
  );

CREATE POLICY "Platform admins can manage all teams"
  ON teams FOR DELETE
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'PLATFORM_ADMIN')
  );

-- Allow public to read teams by invite code (for joining)
CREATE POLICY "Anyone can lookup team by invite code"
  ON teams FOR SELECT
  TO authenticated
  USING (invite_code IS NOT NULL);

-- RLS Policies for customers
CREATE POLICY "Team members can view customers"
  ON customers FOR SELECT
  TO authenticated
  USING (
    team_id IN (SELECT team_id FROM profiles WHERE id = auth.uid() AND status = 'ACTIVE')
  );

CREATE POLICY "Team members can create customers"
  ON customers FOR INSERT
  TO authenticated
  WITH CHECK (
    team_id IN (SELECT team_id FROM profiles WHERE id = auth.uid() AND status = 'ACTIVE')
  );

CREATE POLICY "Team members can update customers"
  ON customers FOR UPDATE
  TO authenticated
  USING (
    team_id IN (SELECT team_id FROM profiles WHERE id = auth.uid() AND status = 'ACTIVE')
  )
  WITH CHECK (
    team_id IN (SELECT team_id FROM profiles WHERE id = auth.uid() AND status = 'ACTIVE')
  );

CREATE POLICY "Team members can delete customers"
  ON customers FOR DELETE
  TO authenticated
  USING (
    team_id IN (SELECT team_id FROM profiles WHERE id = auth.uid() AND status = 'ACTIVE')
  );

-- RLS Policies for jobs
CREATE POLICY "Team members can view jobs"
  ON jobs FOR SELECT
  TO authenticated
  USING (
    team_id IN (SELECT team_id FROM profiles WHERE id = auth.uid() AND status = 'ACTIVE')
  );

CREATE POLICY "Public can view jobs by share token"
  ON jobs FOR SELECT
  TO anon
  USING (share_token IS NOT NULL);

CREATE POLICY "Team members can create jobs"
  ON jobs FOR INSERT
  TO authenticated
  WITH CHECK (
    team_id IN (SELECT team_id FROM profiles WHERE id = auth.uid() AND status = 'ACTIVE')
  );

CREATE POLICY "Team members can update jobs"
  ON jobs FOR UPDATE
  TO authenticated
  USING (
    team_id IN (SELECT team_id FROM profiles WHERE id = auth.uid() AND status = 'ACTIVE')
  )
  WITH CHECK (
    team_id IN (SELECT team_id FROM profiles WHERE id = auth.uid() AND status = 'ACTIVE')
  );

CREATE POLICY "Team members can delete jobs"
  ON jobs FOR DELETE
  TO authenticated
  USING (
    team_id IN (SELECT team_id FROM profiles WHERE id = auth.uid() AND status = 'ACTIVE')
  );

-- RLS Policies for job_messages
CREATE POLICY "Team members can view job messages"
  ON job_messages FOR SELECT
  TO authenticated
  USING (
    team_id IN (SELECT team_id FROM profiles WHERE id = auth.uid() AND status = 'ACTIVE')
    OR job_id IN (SELECT id FROM jobs WHERE share_token IS NOT NULL)
  );

CREATE POLICY "Public can view messages for shared jobs"
  ON job_messages FOR SELECT
  TO anon
  USING (
    job_id IN (SELECT id FROM jobs WHERE share_token IS NOT NULL)
  );

CREATE POLICY "Team members can create messages"
  ON job_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    team_id IN (SELECT team_id FROM profiles WHERE id = auth.uid() AND status = 'ACTIVE')
  );

CREATE POLICY "Guests can add messages to shared jobs"
  ON job_messages FOR INSERT
  TO anon
  WITH CHECK (
    job_id IN (SELECT id FROM jobs WHERE share_token IS NOT NULL)
    AND guest_name IS NOT NULL
  );

CREATE POLICY "Users can update own messages"
  ON job_messages FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete own messages"
  ON job_messages FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- RLS Policies for time_entries
CREATE POLICY "Team members can view time entries"
  ON time_entries FOR SELECT
  TO authenticated
  USING (
    team_id IN (SELECT team_id FROM profiles WHERE id = auth.uid() AND status = 'ACTIVE')
  );

CREATE POLICY "Team members can create time entries"
  ON time_entries FOR INSERT
  TO authenticated
  WITH CHECK (
    team_id IN (SELECT team_id FROM profiles WHERE id = auth.uid() AND status = 'ACTIVE')
    AND user_id = auth.uid()
  );

CREATE POLICY "Users can update own time entries"
  ON time_entries FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete own time entries"
  ON time_entries FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Function to handle new user signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO profiles (id, name, email, avatar, role, status)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'avatar', 'https://ui-avatars.com/api/?name=' || COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)) || '&background=random'),
    'USER',
    'PENDING'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile on signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for jobs updated_at
DROP TRIGGER IF EXISTS update_jobs_updated_at ON jobs;
CREATE TRIGGER update_jobs_updated_at
  BEFORE UPDATE ON jobs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Enable realtime for all tables
ALTER PUBLICATION supabase_realtime ADD TABLE profiles;
ALTER PUBLICATION supabase_realtime ADD TABLE teams;
ALTER PUBLICATION supabase_realtime ADD TABLE customers;
ALTER PUBLICATION supabase_realtime ADD TABLE jobs;
ALTER PUBLICATION supabase_realtime ADD TABLE job_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE time_entries;
