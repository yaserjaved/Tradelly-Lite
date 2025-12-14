export type Role = 'PLATFORM_ADMIN' | 'USER'; // Platform Admin = Super User, User = Team User
export type TeamRole = 'OWNER' | 'MEMBER';
export type UserStatus = 'ACTIVE' | 'PENDING' | 'REJECTED';

export type JobStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type JobPriority = 'LOW' | 'MED' | 'HIGH';
export type MessageType = 'TEXT' | 'NOTE' | 'PHOTO' | 'FILE';

export interface Team {
  id: string;
  name: string;
  invite_code: string;
  created_by_user_id: string;
  industry: string;
  size: string;
  created_at: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role; // System level role
  
  // Team Context
  team_id?: string | null;
  team_role?: TeamRole;
  status: UserStatus;

  avatar?: string;
  phone?: string;
  bio?: string;
  password?: string;
  skills?: string[]; 
  joined_at?: string;
  
  // Verification
  is_verified?: boolean;
}

export interface Customer {
  id: string;
  team_id: string; // Private to team
  name: string;
  phone: string;
  email: string;
  address: string;
  notes?: string;
  attachments?: string[];
  created_at: string;
}

export interface Job {
  id: string;
  team_id: string; // Private to team
  title: string;
  description: string;
  status: JobStatus;
  priority: JobPriority;
  due_date?: string;
  customer_id: string;
  assigned_user_id: string | null;
  created_by_user_id: string;
  tags: string[];
  created_at: string;
  updated_at: string;
  
  archived: boolean;
  archived_at?: string;
  share_token?: string;
  share_pin?: string;
  pinned?: boolean;
  deleted?: boolean;
  deleted_at?: string;
  deleted_by_user_id?: string;
}

export interface DirectMessage {
  id: string;
  team_id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  read: boolean;
  created_at: string;
  file_url?: string;
  file_name?: string;
  is_pinned?: boolean;
  is_edited?: boolean;
  reply_to_id?: string;
  reactions?: Record<string, string[]>;
  deleted_at?: string;
}

export interface JobMessage {
  id: string;
  job_id: string | null; // Can be null if it's a general team chat message
  team_id?: string; // Add this for Team Chat filtering
  user_id: string | null;
  guest_name?: string;
  type: MessageType;
  text?: string;
  file_url?: string;
  file_name?: string;
  created_at: string;
  reply_to_id?: string;
  is_pinned?: boolean;
  is_edited?: boolean;
}

export interface TimeEntry {
  id: string;
  job_id: string;
  team_id: string;
  user_id: string;
  start_time: string;
  end_time?: string;
  duration_minutes?: number;
  note?: string;
  created_at: string;
}

export interface AppData {
  teams: Team[];
  users: User[];
  customers: Customer[];
  jobs: Job[];
  messages: JobMessage[];
  timeEntries: TimeEntry[];
}

export interface AccountingSettings {
  id: string;
  team_id: string;
  business_name: string;
  business_address: string;
  business_phone: string;
  business_email: string;
  business_website: string;
  logo_url: string;
  default_currency: string;
  tax_number: string;
  invoice_prefix: string;
  quote_prefix: string;
  so_prefix: string;
  invoice_template: string;
  invoice_notes: string;
  bank_details: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface TaxRate {
  id: string;
  team_id: string;
  name: string;
  rate: number;
  is_default: boolean;
  created_at: string;
}

export interface Quotation {
  id: string;
  team_id: string;
  customer_id: string;
  quote_number: string;
  quote_date: string;
  valid_until?: string;
  status: 'DRAFT' | 'SENT' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED';
  subtotal: number;
  tax_total: number;
  total: number;
  notes: string;
  terms: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface QuotationItem {
  id: string;
  quotation_id: string;
  description: string;
  quantity: number;
  unit_price: number;
  tax_rate_id?: string;
  tax_rate: number;
  line_total: number;
  sort_order: number;
}

export interface SalesOrder {
  id: string;
  team_id: string;
  customer_id: string;
  quotation_id?: string;
  so_number: string;
  so_date: string;
  delivery_date?: string;
  status: 'DRAFT' | 'CONFIRMED' | 'IN_PROGRESS' | 'DELIVERED' | 'CANCELLED';
  subtotal: number;
  tax_total: number;
  total: number;
  notes: string;
  terms: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface SalesOrderItem {
  id: string;
  sales_order_id: string;
  description: string;
  quantity: number;
  unit_price: number;
  tax_rate_id?: string;
  tax_rate: number;
  line_total: number;
  sort_order: number;
}

export interface Invoice {
  id: string;
  team_id: string;
  customer_id: string;
  sales_order_id?: string;
  quotation_id?: string;
  invoice_number: string;
  invoice_date: string;
  due_date: string;
  status: 'DRAFT' | 'SENT' | 'PAID' | 'OVERDUE' | 'CANCELLED';
  payment_date?: string;
  subtotal: number;
  tax_total: number;
  total: number;
  amount_paid: number;
  balance_due: number;
  notes: string;
  terms: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface InvoiceItem {
  id: string;
  invoice_id: string;
  description: string;
  quantity: number;
  unit_price: number;
  tax_rate_id?: string;
  tax_rate: number;
  line_total: number;
  sort_order: number;
}

export type RepeatRule = 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
export type ReminderPriority = 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH';
export type NotificationType = 'EVENT_ALERT' | 'REMINDER_ALERT';

export interface CalendarEvent {
  id: string;
  team_id: string;
  user_id: string;
  title: string;
  description: string;
  start_time: string;
  end_time: string;
  all_day: boolean;
  location: string;
  color: string;
  repeat_rule: RepeatRule;
  repeat_end_date?: string;
  alert_minutes_before: number[];
  attendees: string[];
  is_cancelled: boolean;
  created_at: string;
  updated_at: string;
}

export interface CalendarReminder {
  id: string;
  team_id: string;
  user_id: string;
  title: string;
  notes: string;
  due_date?: string;
  priority: ReminderPriority;
  is_completed: boolean;
  completed_at?: string;
  list_name: string;
  repeat_rule: RepeatRule;
  alert_time?: string;
  is_flagged: boolean;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface CalendarNotification {
  id: string;
  team_id: string;
  user_id: string;
  type: NotificationType;
  reference_id: string;
  title: string;
  message: string;
  scheduled_time: string;
  is_read: boolean;
  is_dismissed: boolean;
  created_at: string;
}