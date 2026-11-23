import type { LucideIcon } from "lucide-react"
import {
  AtSign,
  Bell,
  Briefcase,
  Building2,
  Calendar,
  Flag,
  Languages,
  Link2,
  Mail,
  MapPin,
  MessageCircle,
  Palette,
  Phone,
  Target,
  User,
  Users,
  Wallet,
  Globe,
} from "lucide-react"
import { LEAD_STATUS_OPTIONS } from "@/lib/crm-constants"

export interface FieldConfig {
  key: string
  label: string
  type: "text" | "email" | "phone" | "select" | "number" | "date" | "textarea" | "owner" | "lifecycle" | "toggle" | "richtext"
  editable: boolean
  options?: { label: string; value: string; color?: string }[]
  showInSidebar?: boolean
  showInFullPage?: boolean
  lifecycleObjectType?: "contact" | "company" | "deal" | "ticket"
  /** Default rail section. Record-layout settings can override this. */
  section?: "summary" | "details"
  /** Sub-heading rendered inside the Details section. */
  group?: string
  /** Icon shown next to the value when the field lands in Summary. */
  icon?: LucideIcon
  /** Read-only presentation, e.g. bytes → "1.2 MB". */
  format?: (value: string | number | null, language?: string) => string
}

const SALUTATION_OPTIONS = [
  { label: "Mr.", value: "mr" },
  { label: "Mrs.", value: "mrs" },
  { label: "Ms.", value: "ms" },
  { label: "Dr.", value: "dr" },
]

/**
 * Every contact property the record page can render.
 *
 * `section` drives the default Summary / Details split and `group` puts the
 * field under a heading inside Details. Settings > Properties overrides the
 * label and group of any field that also exists there, and can add new ones.
 *
 * New fields keep `showInSidebar: false` so the hover preview panel and the
 * property-history tracker stay focused on the core properties.
 */
export const CONTACT_FIELD_CONFIG: FieldConfig[] = [
  /* ── Summary ─────────────────────────────────────────────── */
  {
    key: "email",
    label: "Email",
    type: "email",
    editable: true,
    section: "summary",
    group: "Contact information",
    icon: Mail,
  },
  {
    key: "phone",
    label: "Phone",
    type: "phone",
    editable: true,
    section: "summary",
    group: "Contact information",
    icon: Phone,
  },
  {
    key: "lifecycle_stage",
    label: "Lifecycle Stage",
    type: "lifecycle",
    editable: true,
    lifecycleObjectType: "contact",
    section: "summary",
    group: "Lifecycle",
    icon: Target,
  },
  {
    key: "lead_status",
    label: "Lead Status",
    type: "select",
    editable: true,
    options: LEAD_STATUS_OPTIONS.map((o) => ({ label: o.label, value: o.value, color: o.color })),
    section: "summary",
    group: "Lifecycle",
    icon: Flag,
  },
  {
    key: "owner_id",
    label: "Owner",
    type: "owner",
    editable: true,
    section: "summary",
    group: "Lifecycle",
    icon: User,
  },

  /* ── Details · Contact information ───────────────────────── */
  {
    key: "first_name",
    label: "First name",
    type: "text",
    editable: true,
    group: "Contact information",
    icon: User,
    showInSidebar: false,
  },
  {
    key: "last_name",
    label: "Last name",
    type: "text",
    editable: true,
    group: "Contact information",
    icon: User,
    showInSidebar: false,
  },
  {
    key: "salutation",
    label: "Salutation",
    type: "select",
    editable: true,
    options: SALUTATION_OPTIONS,
    group: "Contact information",
    icon: User,
    showInSidebar: false,
  },
  {
    key: "job_title",
    label: "Job title",
    type: "text",
    editable: true,
    group: "Contact information",
    icon: Briefcase,
    showInSidebar: false,
  },
  {
    key: "mobile_phone",
    label: "Mobile phone",
    type: "phone",
    editable: true,
    group: "Contact information",
    icon: Phone,
    showInSidebar: false,
  },
  {
    key: "whatsapp_phone",
    label: "WhatsApp",
    type: "phone",
    editable: true,
    group: "Contact information",
    icon: MessageCircle,
    showInSidebar: false,
  },
  {
    key: "fax_number",
    label: "Fax",
    type: "phone",
    editable: true,
    group: "Contact information",
    icon: Phone,
    showInSidebar: false,
  },
  {
    key: "source",
    label: "Source",
    type: "text",
    editable: true,
    group: "Contact information",
    icon: Link2,
  },
  {
    key: "date_of_birth",
    label: "Date of birth",
    type: "date",
    editable: true,
    group: "Contact information",
    icon: Calendar,
    showInSidebar: false,
  },
  {
    key: "tags",
    label: "Tags",
    type: "text",
    editable: true,
    group: "Contact information",
    icon: Link2,
    showInSidebar: false,
  },

  /* ── Details · Address ───────────────────────────────────── */
  {
    key: "street_address",
    label: "Street address",
    type: "text",
    editable: true,
    group: "Address",
    icon: MapPin,
    showInSidebar: false,
  },
  {
    key: "city",
    label: "City",
    type: "text",
    editable: true,
    group: "Address",
    icon: MapPin,
    showInSidebar: false,
  },
  {
    key: "state",
    label: "State / Region",
    type: "text",
    editable: true,
    group: "Address",
    icon: MapPin,
    showInSidebar: false,
  },
  {
    key: "country",
    label: "Country",
    type: "text",
    editable: true,
    group: "Address",
    icon: Building2,
    showInSidebar: false,
  },
  {
    key: "postal_code",
    label: "Postal code",
    type: "text",
    editable: true,
    group: "Address",
    icon: MapPin,
    showInSidebar: false,
  },
  {
    key: "time_zone",
    label: "Time zone",
    type: "text",
    editable: true,
    group: "Address",
    icon: Globe,
    showInSidebar: false,
  },

  /* ── Details · Social ────────────────────────────────────── */
  {
    key: "website_url",
    label: "Website",
    type: "text",
    editable: true,
    group: "Social",
    icon: Globe,
    showInSidebar: false,
  },
  {
    key: "linkedin_url",
    label: "LinkedIn",
    type: "text",
    editable: true,
    group: "Social",
    icon: Link2,
    showInSidebar: false,
  },
  {
    key: "twitter_username",
    label: "X / Twitter",
    type: "text",
    editable: true,
    group: "Social",
    icon: AtSign,
    showInSidebar: false,
  },

  /* ── Details · Employment ────────────────────────────────── */
  {
    key: "persona",
    label: "Persona",
    type: "text",
    editable: true,
    group: "Employment",
    icon: Palette,
    showInSidebar: false,
  },
  {
    key: "industry",
    label: "Industry",
    type: "text",
    editable: true,
    group: "Employment",
    icon: Briefcase,
    showInSidebar: false,
  },
  {
    key: "annual_revenue",
    label: "Annual revenue",
    type: "number",
    editable: true,
    group: "Employment",
    icon: Wallet,
    showInSidebar: false,
  },
  {
    key: "number_of_employees",
    label: "Employees",
    type: "number",
    editable: true,
    group: "Employment",
    icon: Users,
    showInSidebar: false,
  },
  {
    key: "sales_region",
    label: "Sales region",
    type: "text",
    editable: true,
    group: "Employment",
    icon: MapPin,
    showInSidebar: false,
  },

  /* ── Details · Preferences ───────────────────────────────── */
  {
    key: "emailOptOut",
    label: "Opted out of email",
    type: "toggle",
    editable: true,
    group: "Preferences",
    icon: Bell,
    showInSidebar: false,
  },
  {
    key: "preferred_language",
    label: "Preferred language",
    type: "text",
    editable: true,
    group: "Preferences",
    icon: Languages,
    showInSidebar: false,
  },
  {
    key: "newsletter_opt_in",
    label: "Newsletter opt-in",
    type: "toggle",
    editable: true,
    group: "Preferences",
    icon: Bell,
    showInSidebar: false,
  },

  /* ── Details · Record ────────────────────────────────────── */
  {
    key: "created_at",
    label: "Created",
    type: "text",
    editable: false,
    group: "Record",
    icon: Calendar,
  },
  {
    key: "updated_at",
    label: "Last updated",
    type: "text",
    editable: false,
    group: "Record",
    icon: Calendar,
    showInSidebar: false,
  },
]

/**
 * Detail groups in the order they should render. Fields whose group is not
 * listed (e.g. a brand-new property created in Settings) are appended last.
 */
export const CONTACT_DETAIL_GROUP_ORDER = [
  "Contact information",
  "Address",
  "Social",
  "Employment",
  "Preferences",
  "Record",
]
