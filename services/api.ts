import { supabase, Tables } from './supabase';
import { User, Team, Customer, Job, JobMessage, TimeEntry, JobStatus, CalendarEvent, CalendarReminder, CalendarNotification } from '../types';

const mapProfile = (p: Tables['profiles']): User => ({
  id: p.id,
  name: p.name,
  email: p.email,
  role: p.role,
  team_id: p.team_id,
  team_role: p.team_role || undefined,
  status: p.status,
  avatar: p.avatar || undefined,
  phone: p.phone || undefined,
  bio: p.bio || undefined,
  skills: p.skills || [],
  joined_at: p.joined_at
});

const mapTeam = (t: Tables['teams']): Team => ({
  id: t.id,
  name: t.name,
  invite_code: t.invite_code,
  created_by_user_id: t.created_by_user_id,
  industry: t.industry,
  size: t.size,
  created_at: t.created_at
});

const mapCustomer = (c: Tables['customers']): Customer => ({
  id: c.id,
  team_id: c.team_id,
  name: c.name,
  phone: c.phone,
  email: c.email,
  address: c.address,
  notes: c.notes || undefined,
  created_at: c.created_at
});

const mapJob = (j: Tables['jobs']): Job => ({
  id: j.id,
  team_id: j.team_id,
  title: j.title,
  description: j.description,
  status: j.status,
  priority: j.priority,
  due_date: j.due_date || undefined,
  customer_id: j.customer_id || '',
  assigned_user_id: j.assigned_user_id,
  created_by_user_id: j.created_by_user_id || '',
  tags: j.tags || [],
  archived: j.archived,
  archived_at: j.archived_at || undefined,
  share_token: j.share_token || undefined,
  share_pin: j.share_pin || undefined,
  pinned: j.pinned,
  created_at: j.created_at,
  updated_at: j.updated_at
});

const mapMessage = (m: Tables['job_messages']): JobMessage => ({
  id: m.id,
  job_id: m.job_id,
  team_id: m.team_id || undefined,
  user_id: m.user_id,
  guest_name: m.guest_name || undefined,
  type: m.type,
  text: m.text || undefined,
  file_url: m.file_url || undefined,
  file_name: m.file_name || undefined,
  reply_to_id: m.reply_to_id || undefined,
  is_pinned: m.is_pinned,
  is_edited: m.is_edited,
  created_at: m.created_at
});

const mapTimeEntry = (t: Tables['time_entries']): TimeEntry => ({
  id: t.id,
  job_id: t.job_id,
  team_id: t.team_id,
  user_id: t.user_id,
  start_time: t.start_time,
  end_time: t.end_time || undefined,
  duration_minutes: t.duration_minutes || undefined,
  note: t.note || undefined,
  created_at: t.created_at
});

const mapCalendarEvent = (e: Tables['calendar_events']): CalendarEvent => ({
  id: e.id,
  team_id: e.team_id,
  user_id: e.user_id,
  title: e.title,
  description: e.description,
  start_time: e.start_time,
  end_time: e.end_time,
  all_day: e.all_day,
  location: e.location,
  color: e.color,
  repeat_rule: e.repeat_rule as any,
  repeat_end_date: e.repeat_end_date || undefined,
  alert_minutes_before: e.alert_minutes_before || [],
  attendees: e.attendees || [],
  is_cancelled: e.is_cancelled,
  created_at: e.created_at,
  updated_at: e.updated_at
});

const mapCalendarReminder = (r: Tables['calendar_reminders']): CalendarReminder => ({
  id: r.id,
  team_id: r.team_id,
  user_id: r.user_id,
  title: r.title,
  notes: r.notes,
  due_date: r.due_date || undefined,
  priority: r.priority as any,
  is_completed: r.is_completed,
  completed_at: r.completed_at || undefined,
  list_name: r.list_name,
  repeat_rule: r.repeat_rule as any,
  alert_time: r.alert_time || undefined,
  is_flagged: r.is_flagged,
  tags: r.tags || [],
  created_at: r.created_at,
  updated_at: r.updated_at
});

const mapCalendarNotification = (n: Tables['calendar_notifications']): CalendarNotification => ({
  id: n.id,
  team_id: n.team_id,
  user_id: n.user_id,
  type: n.type as any,
  reference_id: n.reference_id,
  title: n.title,
  message: n.message,
  scheduled_time: n.scheduled_time,
  is_read: n.is_read,
  is_dismissed: n.is_dismissed,
  created_at: n.created_at
});

export const api = {
  async getCurrentUser(): Promise<User | null> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (error || !data) return null;
    return mapProfile(data);
  },

  async login(email: string, password: string): Promise<User | null> {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) return null;

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .maybeSingle();

    return profile ? mapProfile(profile) : null;
  },

  async register(name: string, email: string, password: string): Promise<{ success: boolean; error?: string; user?: User }> {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { name }
      }
    });

    if (error) return { success: false, error: error.message };
    if (!data.user) return { success: false, error: 'Registration failed' };

    await new Promise(resolve => setTimeout(resolve, 500));

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .maybeSingle();

    return { success: true, user: profile ? mapProfile(profile) : undefined };
  },

  async logout(): Promise<void> {
    await supabase.auth.signOut();
  },

  async createTeam(userId: string, data: { name: string; industry: string; size: string }): Promise<{ success: boolean; team?: Team; user?: User; error?: string }> {
    const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();

    const { data: team, error: teamError } = await supabase
      .from('teams')
      .insert({
        name: data.name,
        industry: data.industry,
        size: data.size,
        invite_code: inviteCode,
        created_by_user_id: userId
      })
      .select()
      .single();

    if (teamError || !team) return { success: false, error: teamError?.message };

    const { error: profileError } = await supabase
      .from('profiles')
      .update({
        team_id: team.id,
        team_role: 'OWNER',
        status: 'ACTIVE'
      })
      .eq('id', userId);

    if (profileError) return { success: false, error: profileError.message };

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    return { success: true, team: mapTeam(team), user: profile ? mapProfile(profile) : undefined };
  },

  async joinTeam(userId: string, inviteCode: string): Promise<{ success: boolean; team?: Team; user?: User; error?: string }> {
    const { data: team, error: teamError } = await supabase
      .from('teams')
      .select('*')
      .eq('invite_code', inviteCode)
      .maybeSingle();

    if (teamError || !team) return { success: false, error: 'Invalid invite code' };

    const { error: profileError } = await supabase
      .from('profiles')
      .update({
        team_id: team.id,
        team_role: 'MEMBER',
        status: 'PENDING'
      })
      .eq('id', userId);

    if (profileError) return { success: false, error: profileError.message };

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    return { success: true, team: mapTeam(team), user: profile ? mapProfile(profile) : undefined };
  },

  async getTeamMembers(teamId: string): Promise<User[]> {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('team_id', teamId);

    if (error || !data) return [];
    return data.map(mapProfile);
  },

  async approveMember(memberId: string, approve: boolean): Promise<{ success: boolean; error?: string }> {
    const { error } = await supabase
      .from('profiles')
      .update({
        status: approve ? 'ACTIVE' : 'REJECTED',
        team_id: approve ? undefined : null
      })
      .eq('id', memberId);

    if (error) return { success: false, error: error.message };
    return { success: true };
  },

  async getUsers(teamId?: string): Promise<User[]> {
    let query = supabase.from('profiles').select('*');
    if (teamId) {
      query = query.eq('team_id', teamId).eq('status', 'ACTIVE');
    }
    const { data, error } = await query;
    if (error || !data) return [];
    return data.map(mapProfile);
  },

  async getAllTeams(): Promise<Team[]> {
    const { data, error } = await supabase.from('teams').select('*');
    if (error || !data) return [];
    return data.map(mapTeam);
  },

  async getAllUsers(): Promise<User[]> {
    const { data, error } = await supabase.from('profiles').select('*');
    if (error || !data) return [];
    return data.map(mapProfile);
  },

  async deleteUser(id: string): Promise<boolean> {
    const { error } = await supabase.from('profiles').delete().eq('id', id);
    return !error;
  },

  async deleteTeam(id: string): Promise<boolean> {
    const { error } = await supabase.from('teams').delete().eq('id', id);
    return !error;
  },

  async adminUpdateUser(id: string, updates: Partial<User>): Promise<boolean> {
    const { error } = await supabase
      .from('profiles')
      .update(updates as any)
      .eq('id', id);
    return !error;
  },

  async updateUser(user: User): Promise<User> {
    const { error } = await supabase
      .from('profiles')
      .update({
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        phone: user.phone,
        bio: user.bio,
        skills: user.skills
      })
      .eq('id', user.id);

    return user;
  },

  async getCustomers(teamId: string): Promise<Customer[]> {
    const { data, error } = await supabase
      .from('customers')
      .select('*')
      .eq('team_id', teamId)
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data.map(mapCustomer);
  },

  async createCustomer(customer: Omit<Customer, 'id' | 'created_at'>): Promise<Customer | null> {
    const { data, error } = await supabase
      .from('customers')
      .insert(customer)
      .select()
      .single();

    if (error || !data) return null;
    return mapCustomer(data);
  },

  async updateCustomer(customer: Customer): Promise<Customer> {
    const { error } = await supabase
      .from('customers')
      .update({
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        address: customer.address,
        notes: customer.notes
      })
      .eq('id', customer.id);

    return customer;
  },

  async deleteCustomer(id: string): Promise<void> {
    await supabase.from('customers').delete().eq('id', id);
  },

  async getJobs(teamId: string, includeArchived = false): Promise<Job[]> {
    let query = supabase
      .from('jobs')
      .select('*')
      .eq('team_id', teamId)
      .eq('deleted', false)
      .order('created_at', { ascending: false });

    if (!includeArchived) {
      query = query.eq('archived', false);
    }

    const { data, error } = await query;
    if (error || !data) return [];
    return data.map(mapJob);
  },

  async getDeletedJobs(teamId: string): Promise<Job[]> {
    const { data, error } = await supabase
      .from('jobs')
      .select('*')
      .eq('team_id', teamId)
      .eq('deleted', true)
      .order('deleted_at', { ascending: false });

    if (error || !data) return [];
    return data.map(mapJob);
  },

  async getJob(id: string): Promise<Job | null> {
    const { data, error } = await supabase
      .from('jobs')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error || !data) return null;
    return mapJob(data);
  },

  async createJob(job: Omit<Job, 'id' | 'created_at' | 'updated_at'>): Promise<Job | null> {
    const { data, error } = await supabase
      .from('jobs')
      .insert(job)
      .select()
      .single();

    if (error || !data) return null;
    return mapJob(data);
  },

  async updateJob(job: Job): Promise<void> {
    await supabase
      .from('jobs')
      .update({
        title: job.title,
        description: job.description,
        status: job.status,
        priority: job.priority,
        due_date: job.due_date,
        customer_id: job.customer_id || null,
        assigned_user_id: job.assigned_user_id,
        tags: job.tags,
        pinned: job.pinned,
        archived: job.archived,
        archived_at: job.archived_at,
        share_token: job.share_token,
        share_pin: job.share_pin
      })
      .eq('id', job.id);
  },

  async updateJobStatus(jobId: string, status: JobStatus): Promise<void> {
    await supabase.from('jobs').update({ status }).eq('id', jobId);
  },

  async archiveJob(jobId: string): Promise<void> {
    await supabase
      .from('jobs')
      .update({ archived: true, archived_at: new Date().toISOString() })
      .eq('id', jobId);
  },

  async restoreJob(jobId: string): Promise<void> {
    await supabase
      .from('jobs')
      .update({
        archived: false,
        archived_at: null,
        deleted: false,
        deleted_at: null,
        deleted_by_user_id: null
      })
      .eq('id', jobId);
  },

  async softDeleteJob(jobId: string, userId: string): Promise<void> {
    await supabase
      .from('jobs')
      .update({
        deleted: true,
        deleted_at: new Date().toISOString(),
        deleted_by_user_id: userId
      })
      .eq('id', jobId);
  },

  async deleteJob(jobId: string): Promise<void> {
    await supabase.from('jobs').delete().eq('id', jobId);
  },

  async generateShareLink(jobId: string): Promise<{ token: string; pin: string } | null> {
    const token = Math.random().toString(36).substring(2, 12);
    const pin = Math.floor(1000 + Math.random() * 9000).toString();

    const { error } = await supabase
      .from('jobs')
      .update({ share_token: token, share_pin: pin })
      .eq('id', jobId);

    if (error) return null;
    return { token, pin };
  },

  async getJobByToken(token: string, pin: string): Promise<Job | null> {
    const { data, error } = await supabase
      .from('jobs')
      .select('*')
      .eq('share_token', token)
      .eq('share_pin', pin)
      .maybeSingle();

    if (error || !data) return null;
    return mapJob(data);
  },

  async getMessages(jobId: string): Promise<JobMessage[]> {
    const { data, error } = await supabase
      .from('job_messages')
      .select('*')
      .eq('job_id', jobId)
      .order('created_at', { ascending: true });

    if (error || !data) return [];
    return data.map(mapMessage);
  },

  async getTeamMessages(teamId: string): Promise<JobMessage[]> {
    const { data, error } = await supabase
      .from('job_messages')
      .select('*')
      .eq('team_id', teamId)
      .is('job_id', null)
      .order('created_at', { ascending: true });

    if (error || !data) return [];
    return data.map(mapMessage);
  },

  async addMessage(msg: Omit<JobMessage, 'id' | 'created_at'>): Promise<JobMessage | null> {
    const { data, error } = await supabase
      .from('job_messages')
      .insert({
        job_id: msg.job_id,
        team_id: msg.team_id,
        user_id: msg.user_id,
        guest_name: msg.guest_name,
        type: msg.type,
        text: msg.text,
        file_url: msg.file_url,
        file_name: msg.file_name,
        reply_to_id: msg.reply_to_id,
        is_pinned: msg.is_pinned || false,
        is_edited: msg.is_edited || false
      })
      .select()
      .single();

    if (error || !data) return null;
    return mapMessage(data);
  },

  async updateMessage(msg: JobMessage): Promise<JobMessage> {
    await supabase
      .from('job_messages')
      .update({
        text: msg.text,
        is_pinned: msg.is_pinned,
        is_edited: msg.is_edited
      })
      .eq('id', msg.id);

    return msg;
  },

  async deleteMessage(id: string): Promise<void> {
    await supabase.from('job_messages').delete().eq('id', id);
  },

  async getTimeEntries(teamId: string, jobId?: string): Promise<TimeEntry[]> {
    let query = supabase
      .from('time_entries')
      .select('*')
      .eq('team_id', teamId)
      .order('created_at', { ascending: false });

    if (jobId) {
      query = query.eq('job_id', jobId);
    }

    const { data, error } = await query;
    if (error || !data) return [];
    return data.map(mapTimeEntry);
  },

  async startTime(teamId: string, jobId: string, userId: string): Promise<TimeEntry | null> {
    const { data, error } = await supabase
      .from('time_entries')
      .insert({
        team_id: teamId,
        job_id: jobId,
        user_id: userId,
        start_time: new Date().toISOString()
      })
      .select()
      .single();

    if (error || !data) return null;
    return mapTimeEntry(data);
  },

  async stopTime(entryId: string): Promise<TimeEntry | null> {
    const { data: entry } = await supabase
      .from('time_entries')
      .select('*')
      .eq('id', entryId)
      .maybeSingle();

    if (!entry) return null;

    const endTime = new Date();
    const startTime = new Date(entry.start_time);
    const durationMinutes = Math.round((endTime.getTime() - startTime.getTime()) / 60000) || 1;

    const { data, error } = await supabase
      .from('time_entries')
      .update({
        end_time: endTime.toISOString(),
        duration_minutes: durationMinutes
      })
      .eq('id', entryId)
      .select()
      .single();

    if (error || !data) return null;
    return mapTimeEntry(data);
  },

  async createTimeEntry(entry: {
    team_id: string;
    user_id: string;
    start_time: string;
    job_id?: string | null;
    note?: string;
  }): Promise<TimeEntry> {
    const { data, error } = await supabase
      .from('time_entries')
      .insert({
        team_id: entry.team_id,
        user_id: entry.user_id,
        start_time: entry.start_time,
        job_id: entry.job_id || null,
        note: entry.note
      })
      .select()
      .single();

    if (error || !data) throw error;
    return mapTimeEntry(data);
  },

  async updateTimeEntry(entryId: string, updates: {
    end_time?: string;
    duration_minutes?: number;
    note?: string;
  }): Promise<TimeEntry> {
    const { data, error } = await supabase
      .from('time_entries')
      .update(updates)
      .eq('id', entryId)
      .select()
      .single();

    if (error || !data) throw error;
    return mapTimeEntry(data);
  },

  subscribeToJobs(teamId: string, callback: (jobs: Job[]) => void) {
    return supabase
      .channel(`jobs-${teamId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'jobs', filter: `team_id=eq.${teamId}` },
        async () => {
          const jobs = await this.getJobs(teamId);
          callback(jobs);
        }
      )
      .subscribe();
  },

  subscribeToMessages(jobId: string, callback: (messages: JobMessage[]) => void) {
    return supabase
      .channel(`messages-${jobId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'job_messages', filter: `job_id=eq.${jobId}` },
        async () => {
          const messages = await this.getMessages(jobId);
          callback(messages);
        }
      )
      .subscribe();
  },

  async getDirectMessages(userId: string, otherUserId: string): Promise<DirectMessage[]> {
    const { data, error } = await supabase
      .from('direct_messages')
      .select('*')
      .or(`and(sender_id.eq.${userId},recipient_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},recipient_id.eq.${userId})`)
      .order('created_at', { ascending: true });

    if (error || !data) return [];
    return data as DirectMessage[];
  },

  async sendDirectMessage(
    teamId: string,
    senderId: string,
    recipientId: string,
    content: string,
    options?: { file_url?: string; file_name?: string; reply_to_id?: string }
  ): Promise<DirectMessage | null> {
    const { data, error } = await supabase
      .from('direct_messages')
      .insert({
        team_id: teamId,
        sender_id: senderId,
        recipient_id: recipientId,
        content,
        file_url: options?.file_url,
        file_name: options?.file_name,
        reply_to_id: options?.reply_to_id
      })
      .select()
      .single();

    if (error || !data) return null;
    return data as DirectMessage;
  },

  async updateDirectMessage(messageId: string, updates: Partial<DirectMessage>): Promise<DirectMessage | null> {
    const { data, error } = await supabase
      .from('direct_messages')
      .update(updates)
      .eq('id', messageId)
      .select()
      .single();

    if (error || !data) return null;
    return data as DirectMessage;
  },

  async deleteDirectMessage(messageId: string): Promise<boolean> {
    const { error } = await supabase
      .from('direct_messages')
      .update({ deleted_at: new Date().toISOString(), content: 'This message was deleted' })
      .eq('id', messageId);

    return !error;
  },

  async toggleMessagePin(messageId: string, isPinned: boolean): Promise<boolean> {
    const { error } = await supabase
      .from('direct_messages')
      .update({ is_pinned: isPinned })
      .eq('id', messageId);

    return !error;
  },

  async addReaction(messageId: string, emoji: string, userId: string): Promise<boolean> {
    const { data: message } = await supabase
      .from('direct_messages')
      .select('reactions')
      .eq('id', messageId)
      .single();

    if (!message) return false;

    const reactions = message.reactions || {};
    if (!reactions[emoji]) {
      reactions[emoji] = [];
    }

    if (!reactions[emoji].includes(userId)) {
      reactions[emoji].push(userId);
    } else {
      reactions[emoji] = reactions[emoji].filter((id: string) => id !== userId);
      if (reactions[emoji].length === 0) {
        delete reactions[emoji];
      }
    }

    const { error } = await supabase
      .from('direct_messages')
      .update({ reactions })
      .eq('id', messageId);

    return !error;
  },

  async markDirectMessagesAsRead(userId: string, otherUserId: string): Promise<void> {
    await supabase
      .from('direct_messages')
      .update({ read: true })
      .eq('sender_id', otherUserId)
      .eq('recipient_id', userId)
      .eq('read', false);
  },

  async getUnreadMessageCount(userId: string): Promise<number> {
    const { data, error } = await supabase
      .from('direct_messages')
      .select('id', { count: 'exact', head: true })
      .eq('recipient_id', userId)
      .eq('read', false);

    if (error) return 0;
    return data?.length || 0;
  },

  async getUnreadMessageCountByUser(currentUserId: string, otherUserId: string): Promise<number> {
    const { data, error } = await supabase
      .from('direct_messages')
      .select('id', { count: 'exact', head: true })
      .eq('sender_id', otherUserId)
      .eq('recipient_id', currentUserId)
      .eq('read', false);

    if (error) return 0;
    return data?.length || 0;
  },

  subscribeToTeamMessages(teamId: string, callback: (messages: JobMessage[]) => void) {
    return supabase
      .channel(`team-messages-${teamId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'job_messages', filter: `team_id=eq.${teamId}` },
        async () => {
          const messages = await this.getTeamMessages(teamId);
          callback(messages);
        }
      )
      .subscribe();
  },

  subscribeToDirectMessages(userId: string, otherUserId: string, callback: (messages: DirectMessage[]) => void) {
    return supabase
      .channel(`direct-messages-${userId}-${otherUserId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'direct_messages' },
        async () => {
          const messages = await this.getDirectMessages(userId, otherUserId);
          callback(messages);
        }
      )
      .subscribe();
  },

  subscribeToTeamMembers(teamId: string, callback: (members: User[]) => void) {
    return supabase
      .channel(`team-members-${teamId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles', filter: `team_id=eq.${teamId}` },
        async () => {
          const members = await this.getTeamMembers(teamId);
          callback(members);
        }
      )
      .subscribe();
  },

  subscribeToCustomers(teamId: string, callback: (customers: Customer[]) => void) {
    return supabase
      .channel(`customers-${teamId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'customers', filter: `team_id=eq.${teamId}` },
        async () => {
          const customers = await this.getCustomers(teamId);
          callback(customers);
        }
      )
      .subscribe();
  },

  subscribeToTimeEntries(teamId: string, callback: (entries: TimeEntry[]) => void) {
    return supabase
      .channel(`time-entries-${teamId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'time_entries', filter: `team_id=eq.${teamId}` },
        async () => {
          const entries = await this.getTimeEntries(teamId);
          callback(entries);
        }
      )
      .subscribe();
  },

  subscribeToArchivedJobs(teamId: string, callback: (jobs: Job[]) => void) {
    return supabase
      .channel(`archived-jobs-${teamId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'jobs', filter: `team_id=eq.${teamId}` },
        async () => {
          const jobs = await this.getJobs(teamId, true);
          callback(jobs.filter(j => j.archived));
        }
      )
      .subscribe();
  },

  unsubscribe(channel: ReturnType<typeof supabase.channel>) {
    supabase.removeChannel(channel);
  },

  async getCustomer(customerId: string): Promise<any> {
    const { data } = await supabase
      .from('customers')
      .select('*')
      .eq('id', customerId)
      .single();
    return data;
  },

  async getCustomerNotes(customerId: string): Promise<any[]> {
    const { data, error } = await supabase
      .from('customer_notes')
      .select('*')
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false });
    if (error || !data) return [];
    return data;
  },

  async addCustomerNote(customerId: string, teamId: string, userId: string, title: string, content: string): Promise<void> {
    await supabase
      .from('customer_notes')
      .insert({
        customer_id: customerId,
        team_id: teamId,
        created_by: userId,
        title,
        content
      });
  },

  async deleteCustomerNote(noteId: string): Promise<void> {
    await supabase
      .from('customer_notes')
      .delete()
      .eq('id', noteId);
  },

  async getCustomerInvoices(customerId: string): Promise<any[]> {
    const { data, error } = await supabase
      .from('customer_invoices')
      .select('*')
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false });
    if (error || !data) return [];
    return data;
  },

  async addCustomerInvoice(customerId: string, teamId: string, invoice: any): Promise<void> {
    await supabase
      .from('customer_invoices')
      .insert({
        customer_id: customerId,
        team_id: teamId,
        ...invoice
      });
  },

  async deleteCustomerInvoice(invoiceId: string): Promise<void> {
    await supabase
      .from('customer_invoices')
      .delete()
      .eq('id', invoiceId);
  },

  async getCustomerFiles(customerId: string): Promise<any[]> {
    const { data, error } = await supabase
      .from('customer_files')
      .select('*')
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false });
    if (error || !data) return [];
    return data;
  },

  async getUserJobChats(userId: string): Promise<any[]> {
    const { data, error } = await supabase
      .from('job_chat_participants')
      .select(`
        *,
        job:jobs(
          id,
          title,
          description,
          status,
          customer_id,
          assigned_user_id,
          created_by_user_id,
          created_at
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data;
  },

  async createJobChatShare(jobId: string, teamId: string, createdBy: string, pin: string): Promise<{ token: string; pin: string } | null> {
    const { data, error } = await supabase
      .from('job_chat_shares')
      .insert({
        job_id: jobId,
        team_id: teamId,
        created_by: createdBy,
        share_pin: pin
      })
      .select()
      .single();

    if (error || !data) return null;
    return { token: data.share_token, pin: data.share_pin };
  },

  async verifyJobChatPin(shareToken: string, pin: string, userId: string): Promise<{ success: boolean; job?: any; error?: string }> {
    const { data, error } = await supabase.rpc('verify_job_chat_pin', {
      p_share_token: shareToken,
      p_pin: pin,
      p_user_id: userId
    });

    if (error) return { success: false, error: error.message };
    return data;
  },

  async removeJobChatParticipant(jobId: string, userId: string): Promise<boolean> {
    const { error } = await supabase
      .from('job_chat_participants')
      .delete()
      .eq('job_id', jobId)
      .eq('user_id', userId)
      .eq('access_type', 'SHARED');

    return !error;
  },

  async getJobChatParticipants(jobId: string): Promise<any[]> {
    const { data, error } = await supabase
      .from('job_chat_participants')
      .select(`
        *,
        user:profiles(id, name, email, avatar)
      `)
      .eq('job_id', jobId)
      .order('created_at', { ascending: true });

    if (error || !data) return [];
    return data;
  },

  async addJobChatParticipant(jobId: string, userId: string, teamId: string, addedBy: string): Promise<boolean> {
    const { error } = await supabase
      .from('job_chat_participants')
      .insert({
        job_id: jobId,
        user_id: userId,
        team_id: teamId,
        access_type: 'SHARED',
        added_by: addedBy
      });

    return !error;
  },

  async getCalendarEvents(teamId: string, startDate?: string, endDate?: string): Promise<CalendarEvent[]> {
    let query = supabase
      .from('calendar_events')
      .select('*')
      .eq('team_id', teamId)
      .eq('is_cancelled', false)
      .order('start_time', { ascending: true });

    if (startDate && endDate) {
      query = query.gte('start_time', startDate).lte('start_time', endDate);
    }

    const { data, error } = await query;
    if (error || !data) return [];
    return data.map(mapCalendarEvent);
  },

  async createCalendarEvent(event: Omit<CalendarEvent, 'id' | 'created_at' | 'updated_at'>): Promise<CalendarEvent | null> {
    const { data, error } = await supabase
      .from('calendar_events')
      .insert(event)
      .select()
      .single();

    if (error || !data) return null;
    return mapCalendarEvent(data);
  },

  async updateCalendarEvent(eventId: string, updates: Partial<CalendarEvent>): Promise<CalendarEvent | null> {
    const { data, error } = await supabase
      .from('calendar_events')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', eventId)
      .select()
      .single();

    if (error || !data) return null;
    return mapCalendarEvent(data);
  },

  async deleteCalendarEvent(eventId: string): Promise<boolean> {
    const { error } = await supabase
      .from('calendar_events')
      .delete()
      .eq('id', eventId);

    return !error;
  },

  async getCalendarReminders(teamId: string, includeCompleted = false): Promise<CalendarReminder[]> {
    let query = supabase
      .from('calendar_reminders')
      .select('*')
      .eq('team_id', teamId)
      .order('due_date', { ascending: true, nullsFirst: false });

    if (!includeCompleted) {
      query = query.eq('is_completed', false);
    }

    const { data, error } = await query;
    if (error || !data) return [];
    return data.map(mapCalendarReminder);
  },

  async createCalendarReminder(reminder: Omit<CalendarReminder, 'id' | 'created_at' | 'updated_at'>): Promise<CalendarReminder | null> {
    const { data, error } = await supabase
      .from('calendar_reminders')
      .insert(reminder)
      .select()
      .single();

    if (error || !data) return null;
    return mapCalendarReminder(data);
  },

  async updateCalendarReminder(reminderId: string, updates: Partial<CalendarReminder>): Promise<CalendarReminder | null> {
    const { data, error } = await supabase
      .from('calendar_reminders')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', reminderId)
      .select()
      .single();

    if (error || !data) return null;
    return mapCalendarReminder(data);
  },

  async deleteCalendarReminder(reminderId: string): Promise<boolean> {
    const { error } = await supabase
      .from('calendar_reminders')
      .delete()
      .eq('id', reminderId);

    return !error;
  },

  async completeReminder(reminderId: string): Promise<CalendarReminder | null> {
    return this.updateCalendarReminder(reminderId, {
      is_completed: true,
      completed_at: new Date().toISOString()
    });
  },

  async getCalendarNotifications(userId: string): Promise<CalendarNotification[]> {
    const { data, error } = await supabase
      .from('calendar_notifications')
      .select('*')
      .eq('user_id', userId)
      .eq('is_dismissed', false)
      .lte('scheduled_time', new Date().toISOString())
      .order('scheduled_time', { ascending: false });

    if (error || !data) return [];
    return data.map(mapCalendarNotification);
  },

  async createCalendarNotification(notification: Omit<CalendarNotification, 'id' | 'created_at'>): Promise<CalendarNotification | null> {
    const { data, error } = await supabase
      .from('calendar_notifications')
      .insert(notification)
      .select()
      .single();

    if (error || !data) return null;
    return mapCalendarNotification(data);
  },

  async markNotificationAsRead(notificationId: string): Promise<boolean> {
    const { error } = await supabase
      .from('calendar_notifications')
      .update({ is_read: true })
      .eq('id', notificationId);

    return !error;
  },

  async dismissNotification(notificationId: string): Promise<boolean> {
    const { error } = await supabase
      .from('calendar_notifications')
      .update({ is_dismissed: true })
      .eq('id', notificationId);

    return !error;
  },

  subscribeToCalendarEvents(teamId: string, callback: (events: CalendarEvent[]) => void) {
    return supabase
      .channel(`calendar-events-${teamId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'calendar_events', filter: `team_id=eq.${teamId}` },
        async () => {
          const events = await this.getCalendarEvents(teamId);
          callback(events);
        }
      )
      .subscribe();
  },

  subscribeToCalendarReminders(teamId: string, callback: (reminders: CalendarReminder[]) => void) {
    return supabase
      .channel(`calendar-reminders-${teamId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'calendar_reminders', filter: `team_id=eq.${teamId}` },
        async () => {
          const reminders = await this.getCalendarReminders(teamId);
          callback(reminders);
        }
      )
      .subscribe();
  },

  subscribeToCalendarNotifications(userId: string, callback: (notifications: CalendarNotification[]) => void) {
    return supabase
      .channel(`calendar-notifications-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'calendar_notifications', filter: `user_id=eq.${userId}` },
        async () => {
          const notifications = await this.getCalendarNotifications(userId);
          callback(notifications);
        }
      )
      .subscribe();
  },

  supabase
};
