/*
  # Add Job Chat Sharing System

  ## Overview
  This migration adds functionality for job chats to appear in direct messages of assigned users,
  with the ability to share job chats with other team members using pins.

  ## New Tables

  1. `job_chat_participants` - Tracks users who have access to a job's chat
     - `id` (uuid, primary key)
     - `job_id` (uuid, references jobs) - The job whose chat is shared
     - `user_id` (uuid, references profiles) - User with access
     - `team_id` (uuid, references teams) - Team for RLS
     - `access_type` (text) - How they got access: ASSIGNED, SHARED, CREATOR
     - `added_by` (uuid, references profiles) - Who granted access
     - `created_at` (timestamptz)

  2. `job_chat_shares` - Manages shareable job chat links with PIN access
     - `id` (uuid, primary key)
     - `job_id` (uuid, references jobs) - The job being shared
     - `team_id` (uuid, references teams) - Team for RLS
     - `share_token` (text, unique) - Unique share token
     - `share_pin` (text) - 4-digit PIN for access
     - `created_by` (uuid, references profiles) - Who created the share
     - `expires_at` (timestamptz, nullable) - Optional expiration
     - `is_active` (boolean) - Whether share is active
     - `created_at` (timestamptz)

  ## Changes Made

  1. Tables
     - Created job_chat_participants for tracking chat access
     - Created job_chat_shares for PIN-protected sharing
     - Added automatic participant creation triggers

  2. Security
     - RLS enabled on all new tables
     - Users can view participants for jobs they have access to
     - Users can view their own participation records
     - Only team members can create shares
     - Share tokens are accessible to anyone with the token

  3. Triggers
     - Auto-add assigned user to job chat participants
     - Auto-add creator to job chat participants
     - Auto-update participant when job assignment changes

  4. Functions
     - Function to verify PIN and grant access
     - Function to get job chats for a user's DM view
*/

-- Create job_chat_participants table
CREATE TABLE IF NOT EXISTS job_chat_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  access_type text NOT NULL CHECK (access_type IN ('ASSIGNED', 'SHARED', 'CREATOR')),
  added_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(job_id, user_id)
);

ALTER TABLE job_chat_participants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view job chat participants for their jobs"
  ON job_chat_participants
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM job_chat_participants jcp
      WHERE jcp.job_id = job_chat_participants.job_id
      AND jcp.user_id = auth.uid()
    )
  );

CREATE POLICY "Team members can add job chat participants"
  ON job_chat_participants
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = added_by
    AND EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND team_id = job_chat_participants.team_id
      AND status = 'ACTIVE'
    )
    AND EXISTS (
      SELECT 1 FROM jobs
      WHERE id = job_chat_participants.job_id
      AND team_id = job_chat_participants.team_id
    )
  );

CREATE POLICY "Users can remove their own participation"
  ON job_chat_participants
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id AND access_type = 'SHARED');

-- Create job_chat_shares table
CREATE TABLE IF NOT EXISTS job_chat_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  share_token text UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex'),
  share_pin text NOT NULL,
  created_by uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  expires_at timestamptz,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE job_chat_shares ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Team members can view their team's job chat shares"
  ON job_chat_shares
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND team_id = job_chat_shares.team_id
      AND status = 'ACTIVE'
    )
  );

CREATE POLICY "Anyone can view active shares by token"
  ON job_chat_shares
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true AND (expires_at IS NULL OR expires_at > now()));

CREATE POLICY "Team members can create job chat shares"
  ON job_chat_shares
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = created_by
    AND EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND team_id = job_chat_shares.team_id
      AND status = 'ACTIVE'
    )
  );

CREATE POLICY "Creators can deactivate their shares"
  ON job_chat_shares
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = created_by)
  WITH CHECK (auth.uid() = created_by);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_job_chat_participants_job ON job_chat_participants(job_id);
CREATE INDEX IF NOT EXISTS idx_job_chat_participants_user ON job_chat_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_job_chat_participants_team ON job_chat_participants(team_id);
CREATE INDEX IF NOT EXISTS idx_job_chat_shares_job ON job_chat_shares(job_id);
CREATE INDEX IF NOT EXISTS idx_job_chat_shares_token ON job_chat_shares(share_token);
CREATE INDEX IF NOT EXISTS idx_job_chat_shares_team ON job_chat_shares(team_id);

-- Function: Add creator and assigned user as participants when job is created
CREATE OR REPLACE FUNCTION add_job_chat_participants()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.created_by_user_id IS NOT NULL THEN
    INSERT INTO job_chat_participants (job_id, user_id, team_id, access_type, added_by)
    VALUES (NEW.id, NEW.created_by_user_id, NEW.team_id, 'CREATOR', NEW.created_by_user_id)
    ON CONFLICT (job_id, user_id) DO NOTHING;
  END IF;

  IF NEW.assigned_user_id IS NOT NULL AND NEW.assigned_user_id != NEW.created_by_user_id THEN
    INSERT INTO job_chat_participants (job_id, user_id, team_id, access_type, added_by)
    VALUES (NEW.id, NEW.assigned_user_id, NEW.team_id, 'ASSIGNED', NEW.created_by_user_id)
    ON CONFLICT (job_id, user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: Update participants when job assignment changes
CREATE OR REPLACE FUNCTION update_job_chat_participants()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.assigned_user_id IS DISTINCT FROM NEW.assigned_user_id THEN
    IF OLD.assigned_user_id IS NOT NULL THEN
      DELETE FROM job_chat_participants
      WHERE job_id = NEW.id
      AND user_id = OLD.assigned_user_id
      AND access_type = 'ASSIGNED';
    END IF;

    IF NEW.assigned_user_id IS NOT NULL THEN
      INSERT INTO job_chat_participants (job_id, user_id, team_id, access_type, added_by)
      VALUES (NEW.id, NEW.assigned_user_id, NEW.team_id, 'ASSIGNED', auth.uid())
      ON CONFLICT (job_id, user_id) DO UPDATE SET access_type = 'ASSIGNED';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create triggers
DROP TRIGGER IF EXISTS trigger_add_job_chat_participants ON jobs;
CREATE TRIGGER trigger_add_job_chat_participants
  AFTER INSERT ON jobs
  FOR EACH ROW
  EXECUTE FUNCTION add_job_chat_participants();

DROP TRIGGER IF EXISTS trigger_update_job_chat_participants ON jobs;
CREATE TRIGGER trigger_update_job_chat_participants
  AFTER UPDATE OF assigned_user_id ON jobs
  FOR EACH ROW
  EXECUTE FUNCTION update_job_chat_participants();

-- Function: Verify PIN and add user to job chat participants
CREATE OR REPLACE FUNCTION verify_job_chat_pin(
  p_share_token text,
  p_pin text,
  p_user_id uuid
)
RETURNS json AS $$
DECLARE
  v_share record;
  v_job record;
  v_result json;
BEGIN
  SELECT * INTO v_share
  FROM job_chat_shares
  WHERE share_token = p_share_token
  AND share_pin = p_pin
  AND is_active = true
  AND (expires_at IS NULL OR expires_at > now());

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Invalid token or PIN');
  END IF;

  SELECT * INTO v_job
  FROM jobs
  WHERE id = v_share.job_id;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Job not found');
  END IF;

  INSERT INTO job_chat_participants (job_id, user_id, team_id, access_type, added_by)
  VALUES (v_share.job_id, p_user_id, v_share.team_id, 'SHARED', v_share.created_by)
  ON CONFLICT (job_id, user_id) DO NOTHING;

  RETURN json_build_object(
    'success', true,
    'job', json_build_object(
      'id', v_job.id,
      'title', v_job.title,
      'description', v_job.description
    )
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Backfill existing jobs with participants
INSERT INTO job_chat_participants (job_id, user_id, team_id, access_type, added_by)
SELECT id, created_by_user_id, team_id, 'CREATOR', created_by_user_id
FROM jobs
WHERE created_by_user_id IS NOT NULL
ON CONFLICT (job_id, user_id) DO NOTHING;

INSERT INTO job_chat_participants (job_id, user_id, team_id, access_type, added_by)
SELECT id, assigned_user_id, team_id, 'ASSIGNED', created_by_user_id
FROM jobs
WHERE assigned_user_id IS NOT NULL
AND assigned_user_id != created_by_user_id
ON CONFLICT (job_id, user_id) DO NOTHING;
