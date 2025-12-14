import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true
  },
  realtime: {
    params: {
      eventsPerSecond: 10
    }
  }
});

export type Tables = {
  profiles: {
    id: string;
    name: string;
    email: string;
    role: 'PLATFORM_ADMIN' | 'USER';
    team_id: string | null;
    team_role: 'OWNER' | 'MEMBER' | null;
    status: 'ACTIVE' | 'PENDING' | 'REJECTED';
    avatar: string | null;
    phone: string | null;
    bio: string | null;
    skills: string[];
    joined_at: string;
  };
  teams: {
    id: string;
    name: string;
    invite_code: string;
    created_by_user_id: string;
    industry: string;
    size: string;
    created_at: string;
  };
  customers: {
    id: string;
    team_id: string;
    name: string;
    phone: string;
    email: string;
    address: string;
    notes: string | null;
    created_at: string;
  };
  jobs: {
    id: string;
    team_id: string;
    title: string;
    description: string;
    status: 'TODO' | 'IN_PROGRESS' | 'DONE';
    priority: 'LOW' | 'MED' | 'HIGH';
    due_date: string | null;
    customer_id: string | null;
    assigned_user_id: string | null;
    created_by_user_id: string | null;
    tags: string[];
    archived: boolean;
    archived_at: string | null;
    share_token: string | null;
    share_pin: string | null;
    pinned: boolean;
    created_at: string;
    updated_at: string;
  };
  job_messages: {
    id: string;
    job_id: string | null;
    team_id: string | null;
    user_id: string | null;
    guest_name: string | null;
    type: 'TEXT' | 'NOTE' | 'PHOTO' | 'FILE';
    text: string | null;
    file_url: string | null;
    file_name: string | null;
    reply_to_id: string | null;
    is_pinned: boolean;
    is_edited: boolean;
    created_at: string;
  };
  time_entries: {
    id: string;
    job_id: string;
    team_id: string;
    user_id: string;
    start_time: string;
    end_time: string | null;
    duration_minutes: number | null;
    note: string | null;
    created_at: string;
  };
};
