import { DEAL_STAGE_OPTIONS } from "@/lib/crm-constants"
import type { FieldConfig } from "./contacts"
import { Calendar, DollarSign, Flag, GitBranch, Layers, Percent, Tag, Target, User } from "lucide-react"

const DEAL_TYPE_OPTIONS = [
  { value: "New Business", label: "New Business" },
  { value: "Existing Business", label: "Existing Business" },
  { value: "Renewal", label: "Renewal" },
  { value: "Upsell", label: "Upsell" },
]

const PRIORITY_OPTIONS = [
  { value: "High", label: "High" },
  { value: "Medium", label: "Medium" },
  { value: "Low", label: "Low" },
]

export const DEAL_FIELD_CONFIG: FieldConfig[] = [
  /* ── Summary ─────────────────────────────────────────────── */
  {
    key: "amount",
    label: "Amount",
    type: "number",
    editable: true,
    section: "summary",
    group: "Forecasting",
    icon: DollarSign,
  },
  {
    key: "stage",
    label: "Stage",
    type: "select",
    editable: true,
    options: DEAL_STAGE_OPTIONS.map((o) => ({ label: o.label, value: o.value })),
    section: "summary",
    group: "Forecasting",
    icon: Target,
  },
  {
    key: "close_date",
    label: "Close Date",
    type: "date",
    editable: true,
    section: "summary",
    group: "Forecasting",
    icon: Calendar,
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

  /* ── Details · Deal information ──────────────────────────── */
  {
    key: "title",
    label: "Deal Name",
    type: "text",
    editable: true,
    group: "Deal information",
    icon: Tag,
  },
  {
    key: "priority",
    label: "Priority",
    type: "select",
    editable: true,
    options: PRIORITY_OPTIONS,
    showInFullPage: false,
    group: "Deal information",
    icon: Flag,
  },
  {
    key: "deal_type",
    label: "Type",
    type: "select",
    editable: true,
    options: DEAL_TYPE_OPTIONS,
    showInFullPage: false,
    group: "Deal information",
    icon: Layers,
  },
  {
    key: "pipeline",
    label: "Pipeline",
    type: "text",
    editable: true,
    showInSidebar: false,
    group: "Deal information",
    icon: GitBranch,
  },

  /* ── Details · Forecasting ───────────────────────────────── */
  {
    key: "probability",
    label: "Probability",
    type: "number",
    editable: true,
    showInSidebar: false,
    group: "Forecasting",
    icon: Percent,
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
  },
]

export const DEAL_DETAIL_GROUP_ORDER = [
  "Deal information",
  "Forecasting",
  "Lifecycle",
  "Record",
]
