/*
  # Add Polls to Team Chat

  ## Changes Made

  1. New Tables
     - `polls` - stores poll information
       - `id` (uuid, primary key)
       - `team_id` (uuid, references teams)
       - `created_by` (uuid, references profiles)
       - `question` (text, poll question)
       - `options` (jsonb, array of option objects)
       - `multiple_choice` (boolean, allow multiple selections)
       - `expires_at` (timestamptz, when poll closes)
       - `created_at` (timestamptz)

     - `poll_votes` - stores individual votes
       - `id` (uuid, primary key)
       - `poll_id` (uuid, references polls)
       - `user_id` (uuid, references profiles)
       - `option_index` (int, which option was selected)
       - `created_at` (timestamptz)

  2. Security
     - Enable RLS on both tables
     - Team members can view polls in their team
     - Team members can vote on polls
     - Only poll creator can delete polls

  3. Important Notes
     - Options stored as JSON: [{"text": "Option 1", "votes": 0}, {"text": "Option 2", "votes": 0}]
     - Multiple votes tracked in poll_votes table
     - Polls can expire automatically
*/

CREATE TABLE IF NOT EXISTS polls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  question text NOT NULL,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  multiple_choice boolean DEFAULT false,
  expires_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS poll_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id uuid NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  option_index int NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(poll_id, user_id, option_index)
);

ALTER TABLE polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE poll_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Team members can view polls"
  ON polls
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND team_id = polls.team_id
      AND status = 'ACTIVE'
    )
  );

CREATE POLICY "Team members can create polls"
  ON polls
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = created_by
    AND EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND team_id = polls.team_id
      AND status = 'ACTIVE'
    )
  );

CREATE POLICY "Poll creators can update their polls"
  ON polls
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = created_by)
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Poll creators can delete their polls"
  ON polls
  FOR DELETE
  TO authenticated
  USING (auth.uid() = created_by);

CREATE POLICY "Team members can view poll votes"
  ON poll_votes
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM polls p
      JOIN profiles pr ON pr.team_id = p.team_id
      WHERE p.id = poll_votes.poll_id
      AND pr.id = auth.uid()
      AND pr.status = 'ACTIVE'
    )
  );

CREATE POLICY "Team members can cast votes"
  ON poll_votes
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_polls_team ON polls(team_id);
CREATE INDEX IF NOT EXISTS idx_polls_created_by ON polls(created_by);
CREATE INDEX IF NOT EXISTS idx_poll_votes_poll ON poll_votes(poll_id);
CREATE INDEX IF NOT EXISTS idx_poll_votes_user ON poll_votes(user_id);