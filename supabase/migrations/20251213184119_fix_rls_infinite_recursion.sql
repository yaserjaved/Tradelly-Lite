/*
  # Fix RLS Infinite Recursion and Database Policies

  ## Issue
  - Infinite recursion in profiles policies when querying profiles table within RLS check
  - Team creation failing due to policy restrictions

  ## Solution
  - Create security definer helper functions to bypass RLS when checking user properties
  - Rewrite all policies to use these helper functions
  - Ensure proper permissions for team creation flow

  ## Changes
  1. Create helper functions: get_user_team_id(), get_user_role(), get_user_team_role(), is_user_active()
  2. Drop all existing policies
  3. Recreate policies using helper functions
*/

-- Helper function to get current user's team_id (bypasses RLS)
CREATE OR REPLACE FUNCTION get_user_team_id()
RETURNS uuid AS $$
  SELECT team_id FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Helper function to get current user's role (bypasses RLS)
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS text AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Helper function to get current user's team_role (bypasses RLS)
CREATE OR REPLACE FUNCTION get_user_team_role()
RETURNS text AS $$
  SELECT team_role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Helper function to check if current user is active (bypasses RLS)
CREATE OR REPLACE FUNCTION is_user_active()
RETURNS boolean AS $$
  SELECT COALESCE((SELECT status = 'ACTIVE' FROM public.profiles WHERE id = auth.uid()), false);
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Helper function to check if user is platform admin (bypasses RLS)
CREATE OR REPLACE FUNCTION is_platform_admin()
RETURNS boolean AS $$
  SELECT COALESCE((SELECT role = 'PLATFORM_ADMIN' FROM public.profiles WHERE id = auth.uid()), false);
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Drop all existing policies on profiles
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Users can view team members" ON profiles;
DROP POLICY IF EXISTS "Platform admins can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
DROP POLICY IF EXISTS "Team owners can update member status" ON profiles;
DROP POLICY IF EXISTS "Platform admins can update any profile" ON profiles;
DROP POLICY IF EXISTS "Platform admins can delete profiles" ON profiles;

-- Drop all existing policies on teams
DROP POLICY IF EXISTS "Authenticated users can view teams they belong to" ON teams;
DROP POLICY IF EXISTS "Authenticated users can create teams" ON teams;
DROP POLICY IF EXISTS "Team owners can update their team" ON teams;
DROP POLICY IF EXISTS "Platform admins can manage all teams" ON teams;
DROP POLICY IF EXISTS "Anyone can lookup team by invite code" ON teams;

-- Drop all existing policies on customers
DROP POLICY IF EXISTS "Team members can view customers" ON customers;
DROP POLICY IF EXISTS "Team members can create customers" ON customers;
DROP POLICY IF EXISTS "Team members can update customers" ON customers;
DROP POLICY IF EXISTS "Team members can delete customers" ON customers;

-- Drop all existing policies on jobs
DROP POLICY IF EXISTS "Team members can view jobs" ON jobs;
DROP POLICY IF EXISTS "Public can view jobs by share token" ON jobs;
DROP POLICY IF EXISTS "Team members can create jobs" ON jobs;
DROP POLICY IF EXISTS "Team members can update jobs" ON jobs;
DROP POLICY IF EXISTS "Team members can delete jobs" ON jobs;

-- Drop all existing policies on job_messages
DROP POLICY IF EXISTS "Team members can view job messages" ON job_messages;
DROP POLICY IF EXISTS "Public can view messages for shared jobs" ON job_messages;
DROP POLICY IF EXISTS "Team members can create messages" ON job_messages;
DROP POLICY IF EXISTS "Guests can add messages to shared jobs" ON job_messages;
DROP POLICY IF EXISTS "Users can update own messages" ON job_messages;
DROP POLICY IF EXISTS "Users can delete own messages" ON job_messages;

-- Drop all existing policies on time_entries
DROP POLICY IF EXISTS "Team members can view time entries" ON time_entries;
DROP POLICY IF EXISTS "Team members can create time entries" ON time_entries;
DROP POLICY IF EXISTS "Users can update own time entries" ON time_entries;
DROP POLICY IF EXISTS "Users can delete own time entries" ON time_entries;

-- ==========================================
-- PROFILES POLICIES (using helper functions)
-- ==========================================

CREATE POLICY "profiles_select_own"
  ON profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid());

CREATE POLICY "profiles_select_team_members"
  ON profiles FOR SELECT
  TO authenticated
  USING (team_id IS NOT NULL AND team_id = get_user_team_id());

CREATE POLICY "profiles_select_admin"
  ON profiles FOR SELECT
  TO authenticated
  USING (is_platform_admin());

CREATE POLICY "profiles_insert_own"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (id = auth.uid());

CREATE POLICY "profiles_update_own"
  ON profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY "profiles_update_team_owner"
  ON profiles FOR UPDATE
  TO authenticated
  USING (
    team_id IS NOT NULL 
    AND team_id = get_user_team_id() 
    AND get_user_team_role() = 'OWNER'
  )
  WITH CHECK (
    team_id IS NOT NULL 
    AND team_id = get_user_team_id() 
    AND get_user_team_role() = 'OWNER'
  );

CREATE POLICY "profiles_update_admin"
  ON profiles FOR UPDATE
  TO authenticated
  USING (is_platform_admin())
  WITH CHECK (is_platform_admin());

CREATE POLICY "profiles_delete_admin"
  ON profiles FOR DELETE
  TO authenticated
  USING (is_platform_admin());

-- ==========================================
-- TEAMS POLICIES
-- ==========================================

CREATE POLICY "teams_select_member"
  ON teams FOR SELECT
  TO authenticated
  USING (id = get_user_team_id() OR is_platform_admin());

CREATE POLICY "teams_select_by_invite_code"
  ON teams FOR SELECT
  TO authenticated
  USING (invite_code IS NOT NULL);

CREATE POLICY "teams_insert_authenticated"
  ON teams FOR INSERT
  TO authenticated
  WITH CHECK (created_by_user_id = auth.uid());

CREATE POLICY "teams_update_owner"
  ON teams FOR UPDATE
  TO authenticated
  USING (id = get_user_team_id() AND get_user_team_role() = 'OWNER')
  WITH CHECK (id = get_user_team_id() AND get_user_team_role() = 'OWNER');

CREATE POLICY "teams_update_admin"
  ON teams FOR UPDATE
  TO authenticated
  USING (is_platform_admin())
  WITH CHECK (is_platform_admin());

CREATE POLICY "teams_delete_admin"
  ON teams FOR DELETE
  TO authenticated
  USING (is_platform_admin());

-- ==========================================
-- CUSTOMERS POLICIES
-- ==========================================

CREATE POLICY "customers_select"
  ON customers FOR SELECT
  TO authenticated
  USING (team_id = get_user_team_id() AND is_user_active());

CREATE POLICY "customers_insert"
  ON customers FOR INSERT
  TO authenticated
  WITH CHECK (team_id = get_user_team_id() AND is_user_active());

CREATE POLICY "customers_update"
  ON customers FOR UPDATE
  TO authenticated
  USING (team_id = get_user_team_id() AND is_user_active())
  WITH CHECK (team_id = get_user_team_id() AND is_user_active());

CREATE POLICY "customers_delete"
  ON customers FOR DELETE
  TO authenticated
  USING (team_id = get_user_team_id() AND is_user_active());

-- ==========================================
-- JOBS POLICIES
-- ==========================================

CREATE POLICY "jobs_select_team"
  ON jobs FOR SELECT
  TO authenticated
  USING (team_id = get_user_team_id() AND is_user_active());

CREATE POLICY "jobs_select_shared"
  ON jobs FOR SELECT
  TO anon
  USING (share_token IS NOT NULL);

CREATE POLICY "jobs_insert"
  ON jobs FOR INSERT
  TO authenticated
  WITH CHECK (team_id = get_user_team_id() AND is_user_active());

CREATE POLICY "jobs_update"
  ON jobs FOR UPDATE
  TO authenticated
  USING (team_id = get_user_team_id() AND is_user_active())
  WITH CHECK (team_id = get_user_team_id() AND is_user_active());

CREATE POLICY "jobs_delete"
  ON jobs FOR DELETE
  TO authenticated
  USING (team_id = get_user_team_id() AND is_user_active());

-- ==========================================
-- JOB_MESSAGES POLICIES
-- ==========================================

CREATE POLICY "job_messages_select_team"
  ON job_messages FOR SELECT
  TO authenticated
  USING (team_id = get_user_team_id() AND is_user_active());

CREATE POLICY "job_messages_select_shared"
  ON job_messages FOR SELECT
  TO anon
  USING (job_id IN (SELECT id FROM jobs WHERE share_token IS NOT NULL));

CREATE POLICY "job_messages_insert_team"
  ON job_messages FOR INSERT
  TO authenticated
  WITH CHECK (team_id = get_user_team_id() AND is_user_active());

CREATE POLICY "job_messages_insert_guest"
  ON job_messages FOR INSERT
  TO anon
  WITH CHECK (
    job_id IN (SELECT id FROM jobs WHERE share_token IS NOT NULL)
    AND guest_name IS NOT NULL
  );

CREATE POLICY "job_messages_update_own"
  ON job_messages FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "job_messages_delete_own"
  ON job_messages FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- ==========================================
-- TIME_ENTRIES POLICIES
-- ==========================================

CREATE POLICY "time_entries_select"
  ON time_entries FOR SELECT
  TO authenticated
  USING (team_id = get_user_team_id() AND is_user_active());

CREATE POLICY "time_entries_insert"
  ON time_entries FOR INSERT
  TO authenticated
  WITH CHECK (
    team_id = get_user_team_id() 
    AND is_user_active() 
    AND user_id = auth.uid()
  );

CREATE POLICY "time_entries_update_own"
  ON time_entries FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "time_entries_delete_own"
  ON time_entries FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());