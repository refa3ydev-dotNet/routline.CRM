import { CONTACT_FIELD_CONFIG, COMPANY_FIELD_CONFIG, DEAL_FIELD_CONFIG, TICKET_FIELD_CONFIG, ORDER_FIELD_CONFIG, DOCUMENT_FIELD_CONFIG, type FieldConfig } from "@/lib/field-configs"

/** Shape shared by the hand-written seeds and the config-derived ones. */
export interface MockProperty {
  id: string
  object_type: string
  name: string
  label: string
  field_type: string
  group_name: string
  is_archived: boolean
  description?: string
  is_required?: boolean
  created_by?: string
  access_level?: string
  options?: { label: string; value: string; color?: string }[]
  created_at?: string
  updated_at?: string
  /** Anything the settings UI adds later (option_style, display_order, …). */
  [key: string]: unknown
}

/**
 * Fields that are read-only record metadata, never properties: the owner and
 * the timestamps. They stay in the static registry so they cannot be archived
 * from Settings > Properties, but they still render in Details.
 */
const NON_PROPERTY_KEYS = new Set(["owner_id", "created_at", "updated_at"])

/** Static editor type → the field type Settings > Properties understands. */
const EDITOR_TYPE_TO_FIELD_TYPE: Record<string, string> = {
  text: "single_line_text",
  email: "single_line_text",
  phone: "phone_number",
  select: "dropdown_select",
  number: "number",
  date: "date_picker",
  textarea: "multi_line_text",
  richtext: "rich_text",
  toggle: "single_checkbox",
}

const BASE_PROPERTIES: MockProperty[] = [
  {
    id: 'prop_1',
    object_type: 'contact',
    name: 'first_name',
    label: 'First name',
    field_type: 'single_line_text',
    group_name: 'Contact information',
    description: 'The contact\'s first name',
    is_required: true,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'prop_2',
    object_type: 'contact',
    name: 'last_name',
    label: 'Last name',
    field_type: 'single_line_text',
    group_name: 'Contact information',
    description: 'The contact\'s last name',
    is_required: true,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'prop_3',
    object_type: 'contact',
    name: 'email',
    label: 'Email',
    field_type: 'single_line_text',
    group_name: 'Contact information',
    description: 'Primary email address',
    is_required: false,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'prop_4',
    object_type: 'contact',
    name: 'phone',
    label: 'Phone number',
    field_type: 'phone_number',
    group_name: 'Contact information',
    description: 'Primary phone number',
    is_required: false,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'prop_5',
    object_type: 'contact',
    name: 'lifecycle_stage',
    label: 'Lifecycle stage',
    field_type: 'dropdown_select',
    group_name: 'Lifecycle',
    description: 'The current lifecycle stage of the contact',
    is_required: false,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [
      { label: 'Subscriber', value: 'subscriber' },
      { label: 'Lead', value: 'lead' },
      { label: 'Marketing Qualified Lead', value: 'marketing_qualified_lead' },
      { label: 'Sales Qualified Lead', value: 'sales_qualified_lead' },
      { label: 'Opportunity', value: 'opportunity' },
      { label: 'Customer', value: 'customer' },
      { label: 'Evangelist', value: 'evangelist' },
      { label: 'Other', value: 'other' }
    ],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'prop_6',
    object_type: 'contact',
    name: 'lead_status',
    label: 'Lead status',
    field_type: 'dropdown_select',
    group_name: 'Lifecycle',
    description: 'The current status of the lead',
    is_required: false,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [
      { label: 'New', value: 'new', color: '#3b82f6' },
      { label: 'Open', value: 'open', color: '#06b6d4' },
      { label: 'In progress', value: 'in_progress', color: '#f59e0b' },
      { label: 'Open deal', value: 'open_deal', color: '#10b981' },
      { label: 'Unqualified', value: 'unqualified', color: '#475569' },
      { label: 'Attempted to contact', value: 'attempted_to_contact', color: '#6366f1' },
      { label: 'Connected', value: 'connected', color: '#22c55e' },
      { label: 'Bad timing', value: 'bad_timing', color: '#f97316' }
    ],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'prop_7',
    object_type: 'contact',
    name: 'source',
    label: 'Contact source',
    field_type: 'dropdown_select',
    group_name: 'Contact information',
    description: 'How the contact found you',
    is_required: false,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [
      { label: 'Website', value: 'website' },
      { label: 'Facebook', value: 'facebook' },
      { label: 'Google', value: 'google' },
      { label: 'LinkedIn', value: 'linkedin' },
      { label: 'Referral', value: 'referral' },
      { label: 'Other', value: 'other' }
    ],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'prop_8',
    object_type: 'contact',
    name: 'notes',
    label: 'Notes',
    field_type: 'multi_line_text',
    group_name: 'Contact information',
    description: 'Additional notes about the contact',
    is_required: false,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'prop_9',
    object_type: 'deal',
    name: 'title',
    label: 'Deal Name',
    field_type: 'single_line_text',
    group_name: 'Deal information',
    description: 'The name of the deal',
    is_required: true,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'prop_10',
    object_type: 'deal',
    name: 'amount',
    label: 'Deal amount',
    field_type: 'currency',
    group_name: 'Deal information',
    description: 'The amount of the deal',
    is_required: false,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'prop_11',
    object_type: 'deal',
    name: 'close_date',
    label: 'Close date',
    field_type: 'date_picker',
    group_name: 'Deal information',
    description: 'Expected close date',
    is_required: false,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'prop_12',
    object_type: 'deal',
    name: 'priority',
    label: 'Priority',
    field_type: 'radio_select',
    group_name: 'Deal information',
    description: 'Deal priority level',
    is_required: false,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [
      { label: 'Low', value: 'low' },
      { label: 'Medium', value: 'medium' },
      { label: 'High', value: 'high' }
    ],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'prop_13',
    object_type: 'company',
    name: 'name',
    label: 'Company Name',
    field_type: 'single_line_text',
    group_name: 'Company information',
    description: 'The name of the company',
    is_required: true,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'prop_14',
    object_type: 'company',
    name: 'industry',
    label: 'Industry',
    field_type: 'dropdown_select',
    group_name: 'Company information',
    description: 'The industry the company operates in',
    is_required: false,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [
      { label: 'Technology', value: 'technology' },
      { label: 'Healthcare', value: 'healthcare' },
      { label: 'Finance', value: 'finance' },
      { label: 'Education', value: 'education' },
      { label: 'Manufacturing', value: 'manufacturing' },
      { label: 'Retail', value: 'retail' },
      { label: 'Other', value: 'other' }
    ],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'prop_15',
    object_type: 'company',
    name: 'number_of_employees',
    label: 'Number of employees',
    field_type: 'number',
    group_name: 'Company information',
    description: 'The number of employees',
    is_required: false,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'prop_16',
    object_type: 'ticket',
    name: 'subject',
    label: 'Subject',
    field_type: 'single_line_text',
    group_name: 'Ticket information',
    description: 'The subject of the ticket',
    is_required: true,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'prop_17',
    object_type: 'ticket',
    name: 'priority',
    label: 'Priority',
    field_type: 'dropdown_select',
    group_name: 'Lifecycle',
    description: 'The priority of the ticket',
    is_required: false,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [
      { label: 'Low', value: 'low' },
      { label: 'Medium', value: 'medium' },
      { label: 'High', value: 'high' },
      { label: 'Urgent', value: 'urgent' }
    ],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'prop_18',
    object_type: 'contact',
    name: 'date_of_birth',
    label: 'Date of birth',
    field_type: 'date_picker',
    group_name: 'Contact information',
    description: 'The contact\'s date of birth',
    is_required: false,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'prop_19',
    object_type: 'contact',
    name: 'newsletter_opt_in',
    label: 'Newsletter opt-in',
    field_type: 'single_checkbox',
    group_name: 'Marketing preferences',
    description: 'Whether the contact opted in to the newsletter',
    is_required: false,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'prop_20',
    object_type: 'contact',
    name: 'tags',
    label: 'Tags',
    field_type: 'multiple_checkboxes',
    group_name: 'Contact information',
    description: 'Tags associated with the contact',
    is_required: false,
    is_archived: false,
    created_by: 'admin@rootline-crm.example.com',
    access_level: 'all',
    options: [
      { label: 'VIP', value: 'vip' },
      { label: 'Newsletter', value: 'newsletter' },
      { label: 'Event Attendee', value: 'event_attendee' },
      { label: 'Customer', value: 'customer' }
    ],
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  }
]

/**
 * Materialises every static field the record page can render as a real
 * property so Settings > Properties stays the single source of truth: the
 * Details section reads the property list, a property created there shows up
 * immediately, and archiving one removes it from the record.
 *
 * Generated ids are derived from the field key so they stay stable across
 * reloads — archived / renamed overrides live in localStorage keyed by id.
 */
function seedFromConfig(objectType: string, config: FieldConfig[]): MockProperty[] {
  const existing = new Set(
    BASE_PROPERTIES.filter((p) => p.object_type === objectType).map((p) => p.name)
  )

  return config
    .filter((f) => !NON_PROPERTY_KEYS.has(f.key) && !existing.has(f.key))
    .map((f) => ({
      id: `prop_${objectType}_${f.key}`,
      object_type: objectType,
      name: f.key,
      label: f.label,
      field_type: EDITOR_TYPE_TO_FIELD_TYPE[f.type] ?? "single_line_text",
      group_name: f.group ?? "Other",
      description: `Part of the ${objectType} field catalogue`,
      is_required: false,
      is_archived: false,
      created_by: "admin@rootline-crm.example.com",
      access_level: "all",
      options: (f.options ?? []).map((o) => ({ label: o.label, value: o.value, color: o.color })),
      created_at: "2024-01-01T00:00:00Z",
      updated_at: "2024-01-01T00:00:00Z",
    }))
}

export const mockProperties: MockProperty[] = [
  ...BASE_PROPERTIES,
  ...seedFromConfig("contact", CONTACT_FIELD_CONFIG),
  ...seedFromConfig("company", COMPANY_FIELD_CONFIG),
  ...seedFromConfig("deal", DEAL_FIELD_CONFIG),
  ...seedFromConfig("ticket", TICKET_FIELD_CONFIG),
  ...seedFromConfig("order", ORDER_FIELD_CONFIG),
  ...seedFromConfig("document", DOCUMENT_FIELD_CONFIG),
]

export const mockPropertyGroups = [
  { id: 'pg_1', object_type: 'contact', name: 'Contact information', display_order: 1, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  { id: 'pg_2', object_type: 'contact', name: 'Lifecycle', display_order: 2, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  { id: 'pg_3', object_type: 'contact', name: 'Marketing preferences', display_order: 3, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  { id: 'pg_7', object_type: 'contact', name: 'Address', display_order: 4, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  { id: 'pg_8', object_type: 'contact', name: 'Social', display_order: 5, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  { id: 'pg_9', object_type: 'contact', name: 'Employment', display_order: 6, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  { id: 'pg_10', object_type: 'contact', name: 'Preferences', display_order: 7, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  { id: 'pg_4', object_type: 'deal', name: 'Deal information', display_order: 1, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  { id: 'pg_4b', object_type: 'deal', name: 'Forecasting', display_order: 2, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  { id: 'pg_4c', object_type: 'deal', name: 'Lifecycle', display_order: 3, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  { id: 'pg_5', object_type: 'company', name: 'Company information', display_order: 1, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  { id: 'pg_5a', object_type: 'company', name: 'Address', display_order: 2, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  { id: 'pg_5b', object_type: 'company', name: 'Lifecycle', display_order: 3, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  { id: 'pg_6', object_type: 'ticket', name: 'Ticket information', display_order: 1, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  { id: 'pg_6a', object_type: 'ticket', name: 'Lifecycle', display_order: 2, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  { id: 'pg_20', object_type: 'order', name: 'Order information', display_order: 1, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  { id: 'pg_20a', object_type: 'order', name: 'Lifecycle', display_order: 2, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  { id: 'pg_30', object_type: 'document', name: 'File information', display_order: 1, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  { id: 'pg_30a', object_type: 'document', name: 'Lifecycle', display_order: 2, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' }
]
