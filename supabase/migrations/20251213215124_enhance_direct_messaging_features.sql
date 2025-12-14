/*
  # Enhance Direct Messaging with WhatsApp-like Features

  ## Changes Made

  1. Schema Updates
     - Add `file_url` text field to direct_messages for attachments
     - Add `file_name` text field for original filename
     - Add `is_pinned` boolean for pinned messages
     - Add `is_edited` boolean to track edited messages
     - Add `reply_to_id` uuid field to reference parent message
     - Add `reactions` jsonb field for emoji reactions
     - Add `deleted_at` timestamptz for soft deletes

  2. Security
     - Users can update their sent messages (edit, pin, delete)
     - Users can add reactions to messages they can read

  3. Important Notes
     - Backward compatible with existing messages
     - Reactions stored as JSON: {"👍": ["user_id1", "user_id2"], "❤️": ["user_id3"]}
     - Soft delete preserves message history
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'direct_messages' AND column_name = 'file_url'
  ) THEN
    ALTER TABLE direct_messages ADD COLUMN file_url text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'direct_messages' AND column_name = 'file_name'
  ) THEN
    ALTER TABLE direct_messages ADD COLUMN file_name text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'direct_messages' AND column_name = 'is_pinned'
  ) THEN
    ALTER TABLE direct_messages ADD COLUMN is_pinned boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'direct_messages' AND column_name = 'is_edited'
  ) THEN
    ALTER TABLE direct_messages ADD COLUMN is_edited boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'direct_messages' AND column_name = 'reply_to_id'
  ) THEN
    ALTER TABLE direct_messages ADD COLUMN reply_to_id uuid REFERENCES direct_messages(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'direct_messages' AND column_name = 'reactions'
  ) THEN
    ALTER TABLE direct_messages ADD COLUMN reactions jsonb DEFAULT '{}'::jsonb;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'direct_messages' AND column_name = 'deleted_at'
  ) THEN
    ALTER TABLE direct_messages ADD COLUMN deleted_at timestamptz;
  END IF;
END $$;

CREATE POLICY "Users can update their sent direct messages"
  ON direct_messages
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = sender_id OR auth.uid() = recipient_id)
  WITH CHECK (auth.uid() = sender_id OR auth.uid() = recipient_id);

CREATE INDEX IF NOT EXISTS idx_direct_messages_reply_to ON direct_messages(reply_to_id);
CREATE INDEX IF NOT EXISTS idx_direct_messages_pinned ON direct_messages(is_pinned) WHERE is_pinned = true;