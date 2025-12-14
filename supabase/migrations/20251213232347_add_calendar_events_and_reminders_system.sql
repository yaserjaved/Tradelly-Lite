/*
  # Apple Calendar-Style Events and Reminders System

  1. New Tables
    - calendar_events: Calendar events with full Apple Calendar features
    - calendar_reminders: Reminders with Apple Reminders features
    - calendar_notifications: Notification queue for alerts

  2. Security
    - RLS enabled on all tables
    - Users can only access items in their team
    - Users can only modify their own items
*/

-- Calendar Events Table
CREATE TABLE IF NOT EXISTS calendar_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid REFERENCES teams(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  description text DEFAULT '',
  start_time timestamptz NOT NULL,
  end_time timestamptz NOT NULL,
  all_day boolean DEFAULT false,
  location text DEFAULT '',
  color text DEFAULT '#3b82f6',
  repeat_rule text DEFAULT 'NONE',
  repeat_end_date timestamptz,
  alert_minutes_before integer[] DEFAULT ARRAY[]::integer[],
  attendees text[] DEFAULT ARRAY[]::text[],
  is_cancelled boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Calendar Reminders Table
CREATE TABLE IF NOT EXISTS calendar_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid REFERENCES teams(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  notes text DEFAULT '',
  due_date timestamptz,
  priority text DEFAULT 'NONE',
  is_completed boolean DEFAULT false,
  completed_at timestamptz,
  list_name text DEFAULT 'Personal',
  repeat_rule text DEFAULT 'NONE',
  alert_time timestamptz,
  is_flagged boolean DEFAULT false,
  tags text[] DEFAULT ARRAY[]::text[],
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Calendar Notifications Table
CREATE TABLE IF NOT EXISTS calendar_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid REFERENCES teams(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  type text NOT NULL,
  reference_id uuid NOT NULL,
  title text NOT NULL,
  message text DEFAULT '',
  scheduled_time timestamptz NOT NULL,
  is_read boolean DEFAULT false,
  is_dismissed boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE calendar_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE calendar_notifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies for calendar_events
CREATE POLICY "Users can view events in their team"
  ON calendar_events FOR SELECT
  TO authenticated
  USING (
    team_id IN (
      SELECT team_id FROM profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can create events in their team"
  ON calendar_events FOR INSERT
  TO authenticated
  WITH CHECK (
    team_id IN (
      SELECT team_id FROM profiles WHERE id = auth.uid()
    )
    AND user_id = auth.uid()
  );

CREATE POLICY "Users can update their own events"
  ON calendar_events FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete their own events"
  ON calendar_events FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- RLS Policies for calendar_reminders
CREATE POLICY "Users can view reminders in their team"
  ON calendar_reminders FOR SELECT
  TO authenticated
  USING (
    team_id IN (
      SELECT team_id FROM profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can create reminders in their team"
  ON calendar_reminders FOR INSERT
  TO authenticated
  WITH CHECK (
    team_id IN (
      SELECT team_id FROM profiles WHERE id = auth.uid()
    )
    AND user_id = auth.uid()
  );

CREATE POLICY "Users can update their own reminders"
  ON calendar_reminders FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete their own reminders"
  ON calendar_reminders FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- RLS Policies for calendar_notifications
CREATE POLICY "Users can view their own notifications"
  ON calendar_notifications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can create notifications for their team"
  ON calendar_notifications FOR INSERT
  TO authenticated
  WITH CHECK (
    team_id IN (
      SELECT team_id FROM profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can update their own notifications"
  ON calendar_notifications FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete their own notifications"
  ON calendar_notifications FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_calendar_events_team_id ON calendar_events(team_id);
CREATE INDEX IF NOT EXISTS idx_calendar_events_user_id ON calendar_events(user_id);
CREATE INDEX IF NOT EXISTS idx_calendar_events_start_time ON calendar_events(start_time);
CREATE INDEX IF NOT EXISTS idx_calendar_reminders_team_id ON calendar_reminders(team_id);
CREATE INDEX IF NOT EXISTS idx_calendar_reminders_user_id ON calendar_reminders(user_id);
CREATE INDEX IF NOT EXISTS idx_calendar_reminders_due_date ON calendar_reminders(due_date);
CREATE INDEX IF NOT EXISTS idx_calendar_notifications_user_id ON calendar_notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_calendar_notifications_scheduled_time ON calendar_notifications(scheduled_time);