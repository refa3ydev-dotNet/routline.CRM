// ── as const objects: single source of truth for types + runtime values ──
import type { Order } from './orders'
export * from './orders'

export const LIFECYCLE_STAGES = [
  'subscriber', 'lead', 'marketing_qualified_lead', 'sales_qualified_lead',
  'opportunity', 'customer', 'evangelist', 'other',
] as const
export type LifecycleStage = (typeof LIFECYCLE_STAGES)[number]

export const TICKET_STATUSES = ['open', 'pending', 'resolved', 'closed'] as const
export type TicketStatus = (typeof TICKET_STATUSES)[number]

export const TICKET_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const
export type TicketPriority = (typeof TICKET_PRIORITIES)[number]

export const ACTIVITY_TYPES = ['call', 'email', 'meeting', 'note', 'task', 'system'] as const
export type ActivityType = (typeof ACTIVITY_TYPES)[number]

export const USER_ROLES = ['owner', 'admin', 'member', 'viewer'] as const
export type UserRole = (typeof USER_ROLES)[number]

export const DEAL_TYPES = ['New Business', 'Existing Business', 'Renewal', 'Upsell'] as const
export type DealType = (typeof DEAL_TYPES)[number]

export const DEAL_PRIORITIES = ['High', 'Medium', 'Low'] as const
export type DealPriority = (typeof DEAL_PRIORITIES)[number]

export const LEAD_STATUSES = [
  'new', 'open', 'in_progress', 'open_deal', 'unqualified',
  'attempted_to_contact', 'connected', 'bad_timing',
] as const
export type LeadStatus = (typeof LEAD_STATUSES)[number]

export const SALUTATIONS = ['mr', 'mrs', 'miss', 'ms', 'prof', 'dr'] as const
export type Salutation = (typeof SALUTATIONS)[number]

export const CALL_DIRECTIONS = ['inbound', 'outbound', 'Inbound', 'Outbound'] as const
export type CallDirection = (typeof CALL_DIRECTIONS)[number]

export const CALL_OUTCOMES = [
  'connected',
  'voicemail',
  'resolved',
  'busy',
  'no_answer',
  'wrong_number',
] as const
export type CallOutcome = (typeof CALL_OUTCOMES)[number]

export const ACTIVITY_COMMENT_TARGETS = ['note', 'activity'] as const
export type ActivityCommentTarget = (typeof ACTIVITY_COMMENT_TARGETS)[number]

export const PRODUCT_STATUSES = ['active', 'archived'] as const
export type ProductStatus = (typeof PRODUCT_STATUSES)[number] | 'Active' | 'Archived'

export const QUOTE_STATUSES = ['draft', 'sent', 'accepted', 'declined', 'expired'] as const
export type QuoteStatus = (typeof QUOTE_STATUSES)[number]

export const CART_STATUSES = ['active', 'abandoned', 'converted', 'closed'] as const
export type CartStatus = (typeof CART_STATUSES)[number]

export interface AdvancedFilter {
  property: string
  operator: string
  value: unknown
}

export interface BaseFilters {
  page?: number
  limit?: number
  search?: string
  owner_id?: string
  workspace_id?: string
  sortBy?: string
  sortDir?: 'asc' | 'desc'
  properties?: Record<string, string[]>
  dateRanges?: Record<string, string>
  numbers?: Record<string, { min?: string; max?: string }>
  advancedFilters?: AdvancedFilter[]
}

export interface Profile {
  id: string
  user_id?: string
  clerk_user_id?: string | null
  first_name: string
  last_name: string
  role: UserRole
  avatar_url?: string
  created_at: string
}

export interface Contact {
  id: string
  first_name: string
  last_name: string | null
  email?: string
  phone?: string
  job_title?: string | null
  version?: string
  company_id?: string | null
  owner_id?: string
  lifecycle_stage: string | null
  source?: string
  tags?: string[]
  custom_fields?: Record<string, unknown>
  workspace_id?: string | null
  isFollowing?: boolean
  emailOptOut?: boolean
  created_at: string
  updated_at: string
  
  // Address fields
  city?: string | null
  state?: string | null
  country?: string | null
  country_code?: string | null
  state_code?: string | null
  street_address?: string | null
  postal_code?: string | null
  time_zone?: string | null

  // Phone/contact fields
  mobile_phone?: string | null
  whatsapp_phone?: string | null
  fax_number?: string | null
  website_url?: string | null
  linkedin_url?: string | null
  twitter_username?: string | null

  // Sales/CRM fields
  lead_status?: LeadStatus | null
  sales_region?: string | null
  Rootline_score?: number
  contact_unworked?: boolean
  persona?: string | null

  // Demographic/enrichment fields
  industry?: string | null
  annual_revenue?: number | null
  number_of_employees?: number | null
  salutation?: Salutation | null
  preferred_language?: string | null
  employment_role?: string | null
  employment_seniority?: string | null
  employment_sub_role?: string | null

  // Metadata fields
  record_source_detail_1?: string | null
  record_source_detail_2?: string | null
  record_source_detail_3?: string | null
  registered_at?: string | null
  registration_method?: string | null
  member_email?: string | null
  preferred_channels?: string[] | null

  // Email compliance fields
  email_unsubscribed?: boolean
  email_invalid?: boolean
  email_quarantined?: boolean
  email_quarantine_reason?: string | null
  email_hard_bounce_reason?: string | null
  gdpr_legal_basis?: string | null
  marketing_email_confirmation_status?: string | null
  marketing_emails_bounced?: number
  marketing_emails_clicked?: number
  email_opted_out_marketing?: boolean
  first_marketing_email_click_date?: string | null
  first_marketing_email_open_date?: string | null
  last_marketing_email_click_date?: string | null
  last_marketing_email_name?: string | null

  // Computed/Rollup fields
  last_contacted_at?: string | null
  last_activity_at?: string | null
  last_engagement_date?: string | null
  total_revenue?: number | null
  recent_deal_amount?: number | null
  days_to_close?: number | null
  first_deal_created_date?: string | null
  buying_role?: string | null
  first_closed_order_id?: string | null
  first_order_closed_date?: string | null
  recent_closed_order_date?: string | null

  // Relations
  company?: Company
  owner?: Profile
  deals?: Deal[]
  activities?: Activity[]
  notes?: Note[]
  tickets?: Ticket[]
  orders?: Order[]
  analytics?: ContactAnalytics
}

export type { Order }

export interface ContactAnalytics {
  id: string
  contact_id: string
  latest_traffic_source?: string | null
  original_traffic_source?: string | null
  original_traffic_source_drill1?: string | null
  original_traffic_source_drill2?: string | null
  latest_traffic_source_date?: string | null
  latest_traffic_source_drill1?: string | null
  latest_traffic_source_drill2?: string | null
  first_referring_site?: string | null
  last_referring_site?: string | null
  first_page_seen?: string | null
  last_page_seen?: string | null
  first_touch_converting_campaign?: string | null
  last_touch_converting_campaign?: string | null
  number_of_sessions: number
  number_of_pageviews: number
  number_of_event_completions: number
  average_pageviews: number
  event_revenue: number
  time_first_seen?: string | null
  time_last_seen?: string | null
  time_of_first_session?: string | null
  time_of_last_session?: string | null
  updated_at: string
}

export interface Company {
  id: string
  name: string
  domain?: string
  industry?: string
  size?: string
  phone?: string
  address?: string
  city?: string | null
  state?: string | null
  postal_code?: string | null
  country?: string | null
  employee_count?: number | null
  annual_revenue?: number | null
  time_zone?: string | null
  description?: string | null
  linkedin_url?: string | null
  lifecycle_stage?: string | null
  owner_id?: string | null
  workspace_id?: string | null
  custom_fields?: Record<string, unknown>
  created_at: string
  updated_at: string
  /** Opaque concurrency tag of the row as read; sent quoted as If-Match on edit and delete. */
  version?: string
  owner?: Profile
  notes?: Note[]
  activities?: Activity[]
  contacts?: Contact[]
  deals?: Deal[]
  isFollowing?: boolean
  emailOptOut?: boolean
  tickets?: Ticket[]
}

export interface Pipeline {
  id: string
  workspace_id?: string
  name: string
  is_default: boolean
}

export interface PipelineStage {
  id: string
  pipeline_id: string
  code: string
  name: string
  stage_order: number
  category: string
  probability: number
  default_probability?: number
}

export interface Deal {
  id: string
  title: string
  amount: number
  currency?: string
  stage: string | null
  contact_id?: string | null
  company_id?: string | null
  owner_id?: string | null
  close_date?: string | null
  probability: number
  pipeline?: string
  pipeline_id?: string
  stage_id?: string
  deal_type?: DealType | null
  priority?: DealPriority | null
  notes?: string | null
  activities?: Activity[]
  workspace_id?: string | null
  created_at: string
  updated_at: string
  contact?: Contact
  company?: Company
  owner?: Profile
  pipeline_stage?: { id: string; pipeline_id?: string; name: string; stage_order: number; code?: string; category?: string; probability?: number }
  /** Opaque concurrency tag from GET; sent quoted as If-Match / bulk `versions`. */
  version?: string
  line_items?: { product_id: string; quantity: number }[]
}

export interface LineItem {
  id: string
  deal_id: string
  product_id: string
  quantity: number
  unit_price: number
  total_price: number
  product?: Product
}

export interface TicketLinkedRecord {
  id: string
  name: string
  subtitle?: string | null
}

export interface TicketScopeCounts {
  all: number
  my: number
  unassigned: number
  open: number
  waiting: number
  closed: number
  duplicates: number
}

export interface TicketListMeta {
  page: number
  limit: number
  total: number
  view_total: number
  workspace_total: number
  counts: TicketScopeCounts
  workspace_today: string
}

export interface Ticket {
  id: string
  workspace_id?: string | null
  subject: string
  description?: string | null
  status: string | null
  priority: string | null
  pipeline?: string | null
  source?: string | null
  category?: string | null
  resolution?: string | null
  assigned_teams?: string | null
  customer_agent_ticket_status?: string | null
  close_date?: string | null
  last_closed_date?: string | null
  closed_at?: string | null
  owner_id?: string | null
  created_by?: string | null
  created_by_member_id?: string | null
  assignee_id?: string | null
  owner?: Profile | null
  author?: Profile | null
  owner_name?: string | null
  author_name?: string | null
  contact_id?: string | null
  contact?: (Partial<TicketLinkedRecord> & Partial<Contact> & { id: string }) | null
  contact_name?: string | null
  company_id?: string | null
  company?: (Partial<TicketLinkedRecord> & Partial<Company> & { id: string }) | null
  company_name?: string | null
  deal_id?: string | null
  deal?: (Partial<TicketLinkedRecord> & Partial<Deal> & { id: string }) | null
  deal_name?: string | null
  activities?: Activity[]
  custom_fields?: Record<string, unknown>
  created_at: string
  updated_at: string
  version?: string | null
  type?: 'ticket' | string
}

export interface Activity {
  id: string
  type: ActivityType
  title: string
  description?: string
  contact_id?: string | null
  deal_id?: string | null
  ticket_id?: string | null
  company_id?: string | null
  owner_id?: string | null
  due_date?: string | null
  completed: boolean
  workspace_id?: string | null
  created_at: string
  updated_at?: string
  
  // Task specific
  task_type?: string
  task_subtype?: string
  priority?: string
  task_priority?: string
  queue?: string | null
  task_queue?: string | null
  reminder?: string | null
  task_reminder?: string | null
  repeat?: boolean
  task_repeat?: boolean
  due_time?: string | null
  due_at?: string | null
  completed_at?: string | null
  version?: string
  
  // Call specific
  call_duration?: string
  call_direction?: CallDirection
  call_outcome?: string
  call_recording_url?: string
  call_transcript?: string
  phone_number?: string
  
  // Meeting specific
  meeting_start_time?: string
  meeting_end_time?: string
  meeting_location?: string
  meeting_outcome?: string
  
  // Relations
  owner?: Profile
  contact?: Contact
  company?: Company
  deal?: Deal
  ticket?: Ticket
  custom_fields?: Record<string, unknown>
}

export interface NoteLinkedRecord {
  id: string
  name: string
  subtitle?: string | null
}

export interface NoteScopeCounts {
  all: number
  my: number
  linked: number
  unlinked: number
  duplicates: number
}

export interface NoteListMeta {
  total: number
  view_total?: number
  workspace_total?: number
  page: number
  limit: number
  counts?: NoteScopeCounts
  workspace_today?: string
}

export interface Note {
  id: string
  title?: string
  content: string
  plain_text?: string
  description?: string
  type?: 'note'
  owner_id?: string | null
  assignee_id?: string | null
  created_by_member_id?: string | null
  contact_id?: string | null
  company_id?: string | null
  deal_id?: string | null
  ticket_id?: string | null
  created_by?: string | null
  workspace_id?: string | null
  created_at: string
  updated_at?: string
  version?: string
  owner?: Profile | null
  author?: Profile | null
  contact?: NoteLinkedRecord | null
  company?: NoteLinkedRecord | null
  deal?: NoteLinkedRecord | null
  custom_fields?: Record<string, unknown>
}

export interface ActivityComment {
  id: string
  content: string
  author_id: string
  target_id: string
  target_type: ActivityCommentTarget
  workspace_id?: string | null
  created_at: string
  author?: Profile
}

export interface DocumentLink {
  id: string
  kind: string
  target_id: string
  name?: string | null
}

export interface DocumentFolder {
  id: string
  name: string
  document_count: number
  created_by_member_id?: string
  created_at: string
  updated_at: string
  version?: string
}

export interface DocumentCounts {
  documents: number
  folders: number
  no_type: number
  duplicates: number
  proposal: number
  contract: number
}

export interface DocumentListMeta extends PaginationMeta {
  workspace_total?: number
  counts: DocumentCounts
}

export interface Document {
  id: string
  name: string
  document_type?: string | null
  type?: string
  mime_type?: string
  folder_id?: string | null
  folder_name?: string | null
  version?: string
  links?: DocumentLink[]
  related_type?: string | null
  related_id?: string | null
  size: number
  url: string
  views_count: number
  links_count: number
  owner_id?: string | null
  workspace_id?: string | null
  created_at: string
  updated_at: string
  owner?: Profile
  storage_path?: string | null
  uploaded_by?: string | null
  parent_folder_id?: string | null
}

export interface ProductScopeCounts {
  all: number
  active: number
  archived: number
  no_sku: number
  duplicates: number
}

export interface ProductListMeta extends PaginationMeta {
  workspace_total?: number
  view_total?: number
  counts?: ProductScopeCounts
  workspace_today?: string
}

export interface Product {
  id: string
  name: string
  sku?: string | null
  status: ProductStatus
  unit_price: number
  unit_cost?: number | null
  margin?: number | null
  currency?: string
  product_folder?: string | null
  workspace_id?: string | null
  created_at: string
  updated_at: string
  product_description?: string | null
  product_type?: string | null
  product_image_url?: string | null
  billing_frequency?: string | null
  url?: string | null
  owner_id?: string | null
  owner?: Profile | null
  custom_fields?: Record<string, unknown>
  version?: string
}

export interface TaskLinkedRecord {
  id: string
  name: string
  subtitle?: string | null
}

export interface TaskScopeCounts {
  all: number
  my: number
  overdue: number
  upcoming: number
  completed: number
  unassigned: number
  duplicates: number
}

export interface TaskListMeta extends PaginationMeta {
  workspace_total?: number
  view_total?: number
  counts?: TaskScopeCounts
  workspace_today?: string
}

export interface TaskRecord {
  id: string
  workspace_id: string
  type: 'task'
  title: string
  description?: string | null
  task_type: string
  task_subtype?: string
  priority: string
  task_priority?: string
  queue?: string | null
  task_queue?: string | null
  due_date?: string | null
  due_time?: string | null
  due_at?: string | null
  completed: boolean
  completed_at?: string | null
  reminder?: string | null
  task_reminder?: string | null
  repeat: boolean
  task_repeat?: boolean
  owner_id?: string | null
  assignee_id?: string | null
  created_by_member_id?: string
  owner?: Profile | null
  contact_id?: string | null
  contact?: TaskLinkedRecord | null
  company_id?: string | null
  company?: TaskLinkedRecord | null
  deal_id?: string | null
  deal?: TaskLinkedRecord | null
  custom_fields?: Record<string, unknown>
  created_at: string
  updated_at: string
  version?: string
}

export interface CallContactSummary {
  id: string
  name: string
  first_name?: string
  last_name?: string | null
  email?: string | null
  phone?: string | null
  mobile_phone?: string | null
  whatsapp_phone?: string | null
}

export interface CallCompanySummary {
  id: string
  name: string
  domain?: string | null
}

export interface CallLinkedRecordSummary {
  id: string
  name: string
  subtitle?: string | null
}

export interface CallRecord {
  id: string
  workspace_id: string
  type: 'call'
  title: string
  description?: string | null
  call_direction: CallDirection
  call_outcome?: CallOutcome | string | null
  duration_seconds?: number | null
  call_duration?: string | null
  phone_number?: string | null
  recording_url?: string | null
  call_recording_url?: string | null
  transcript?: string | null
  call_at: string
  due_date?: string | null
  completed: boolean
  owner_id?: string | null
  created_by_member_id?: string
  updated_by_member_id?: string | null
  created_by?: string | null
  assignee_id?: string | null
  owner?: Profile | null
  author?: Profile | null
  contact_id?: string | null
  contact?: CallContactSummary | null
  company_id?: string | null
  company?: CallCompanySummary | null
  deal_id?: string | null
  deal?: CallLinkedRecordSummary | null
  ticket_id?: string | null
  ticket?: CallLinkedRecordSummary | null
  custom_fields?: Record<string, unknown>
  created_at: string
  updated_at: string
  version: string
}

export interface CallListSummary {
  all: number
  total?: number
  my: number
  recorded: number
  inbound: number
  outbound: number
  outgoing?: number
  unassigned: number
  duplicates: number
}

export interface CallListMeta extends PaginationMeta {
  workspace_total?: number
  view_total?: number
  counts?: CallListSummary
  summary?: CallListSummary
  workspace_today?: string
}

export interface CallQueryParams {
  page?: number
  limit?: number
  q?: string
  search?: string
  sort_by?: string
  sort_dir?: 'asc' | 'desc'
  base_view?: 'all' | 'my' | 'mine' | 'recorded' | 'inbound' | 'outbound' | string
  summary?: 'all' | 'total' | 'outbound' | 'outgoing' | 'inbound' | 'recorded' | 'unassigned' | 'duplicates' | string | null
  call_direction?: string[]
  call_outcome?: string[]
  owner_ids?: string[]
  owner_unassigned?: boolean
  has_recording?: boolean | null
  phone_number?: string
  date_from?: string
  date_to?: string
  contact_id?: string
  company_id?: string
  deal_id?: string
  ticket_id?: string
  filters?: string
  workspace_id?: string
}

export interface CreateCallInput {
  title?: string
  description?: string | null
  call_direction?: CallDirection | string
  call_outcome?: CallOutcome | string | null
  duration_seconds?: number | string | null
  call_duration?: string | null
  phone_number?: string | null
  recording_url?: string | null
  call_recording_url?: string | null
  transcript?: string | null
  call_at?: string
  due_date?: string | null
  completed?: boolean
  owner_id?: string | null
  contact_id?: string | null
  company_id?: string | null
  deal_id?: string | null
  ticket_id?: string | null
  custom_fields?: Record<string, unknown>
}

export type UpdateCallInput = Partial<CreateCallInput>

export interface BulkCallActionInput {
  action: 'update' | 'delete' | 'assign'
  ids: string[]
  versions?: Record<string, string>
  fields?: Record<string, unknown>
  owner_id?: string | null
}

export interface CallBulkActionResult {
  succeeded: number
  failed: number
  results: Array<{ id: string; ok: boolean; code: string | null }>
}

export interface CallExportInput {
  scope: 'all' | 'filtered' | 'selected'
  columns: string[]
  ids?: string[]
  query?: CallQueryParams
  sortBy?: string
  sortDir?: string
}

export interface CallExportResult {
  file_name: string
  csv: string
  count: number
}

declare module "@tanstack/react-table" {
  interface TableMeta<TData extends import("@tanstack/react-table").RowData> {
    onRowClick?: (item: TData) => void
    onUpdateCell?: (row: TData, columnId: string, value: string | number | boolean | null) => Promise<void>
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends import("@tanstack/react-table").RowData, TValue> {
    editable?: boolean
    options?: (string | { value: string; label: string; color?: string; badgeColor?: string })[]
  }
}

export interface Snippet {
  id: string
  name: string
  internal_name?: string
  content?: string
  shortcut?: string
  owner_id?: string
  workspace_id?: string | null
  created_at: string
  updated_at: string
  owner?: Profile
}

export interface Template {
  id: string
  name: string
  subject?: string
  content?: string
  folder_id?: string | null
  is_folder: boolean
  owner_id?: string
  workspace_id?: string | null
  created_at: string
  updated_at: string
  owner?: Profile
}

export interface Quote {
  id: string
  workspace_id?: string | null
  contact_id?: string | null
  company_id?: string | null
  deal_id?: string | null
  status: QuoteStatus
  title: string
  subtotal: number
  discount: number
  tax: number
  total: number
  valid_until?: string | null
  notes?: string | null
  created_by?: string
  created_at: string
  updated_at?: string
  // Relations
  contact?: Contact
  company?: Company
  deal?: Deal
}

export interface Cart {
  id: string
  workspace_id?: string | null
  contact_id?: string | null
  company_id?: string | null
  status: CartStatus
  subtotal: number
  discount: number
  tax: number
  total: number
  notes?: string | null
  created_by?: string
  created_at: string
  updated_at?: string
  // Relations
  contact?: Contact
  company?: Company
}

export interface PaginationMeta {
  page: number
  limit: number
  total: number
}

/**
 * A failed request. `message` is the readable sentence the API sent; `status` and `code` are what the
 * screen keys its translated sentence on, so no language ever has to match English wording.
 */
export interface ServiceError {
  message: string
  /** The HTTP status when the API answered; absent when the transport never got a response. */
  status?: number
  /** The machine code from the problem body (`invalid_filter`, `version_conflict`, …). */
  code?: string
  /** Facts the server attached to the failure, such as the Property rule a value broke. */
  details?: ServiceErrorDetails
}

/** A broken Property rule: `rule` names it (`min_chars`, `unique`, `required`, …) for the property `label`. */
export interface ServiceErrorDetails {
  rule?: string
  property?: string
  label?: string
  limit?: number
  /** The property's own invalid-value message, as its administrator wrote it. */
  message?: string
}

export interface ServiceResponse<T> {
  data: T | null
  error: ServiceError | null
}

export interface ServiceListResponse<T> {
  data: T[]
  error: ServiceError | null
  meta: PaginationMeta
}
