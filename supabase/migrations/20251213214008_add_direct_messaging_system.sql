/*
  # Add Direct Messaging System

  ## Changes Made

  1. New Tables
     - `direct_messages` - stores 1-on-1 messages between team members
       - `id` (uuid, primary key)
       - `team_id` (uuid, references teams)
       - `sender_id` (uuid, references profiles)
       - `recipient_id` (uuid, references profiles)
       - `content` (text, message content)
       - `read` (boolean, whether message has been read)
       - `created_at` (timestamptz, when sent)

  2. Security
     - Enable RLS on direct_messages table
     - Users can read messages where they are sender or recipient
     - Users can send messages to team members
     - Users can update read status only on messages they received

  3. Indexes
     - Index on team_id for efficient team message queries
     - Index on sender_id and recipient_id for efficient DM lookups
     - Index on read status for unread message counts
*/

CREATE TABLE IF NOT EXISTS direct_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE direct_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own direct messages"
  ON direct_messages
  FOR SELECT
  TO authenticated
  USING (auth.uid() = sender_id OR auth.uid() = recipient_id);

CREATE POLICY "Users can send direct messages to team members"
  ON direct_messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND EXISTS (
      SELECT 1 FROM profiles
      WHERE id = sender_id
      AND team_id = direct_messages.team_id
      AND status = 'ACTIVE'
    )
    AND EXISTS (
      SELECT 1 FROM profiles
      WHERE id = recipient_id
      AND team_id = direct_messages.team_id
      AND status = 'ACTIVE'
    )
  );

CREATE POLICY "Users can mark their received messages as read"
  ON direct_messages
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = recipient_id)
  WITH CHECK (auth.uid() = recipient_id);

CREATE INDEX IF NOT EXISTS idx_direct_messages_team ON direct_messages(team_id);
CREATE INDEX IF NOT EXISTS idx_direct_messages_sender ON direct_messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_direct_messages_recipient ON direct_messages(recipient_id);
CREATE INDEX IF NOT EXISTS idx_direct_messages_read ON direct_messages(read);
CREATE INDEX IF NOT EXISTS idx_direct_messages_created ON direct_messages(created_at DESC);