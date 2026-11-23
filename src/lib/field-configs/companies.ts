import type { FieldConfig } from "./contacts"
import {
  Briefcase,
  Building2,
  Calendar,
  FileText,
  Globe,
  MapPin,
  Phone,
  Target,
  User,
  Users,
} from "lucide-react"

export const COMPANY_FIELD_CONFIG: FieldConfig[] = [
  /* ── Summary ─────────────────────────────────────────────── */
  {
    key: "domain",
    label: "Domain",
    type: "text",
    editable: true,
    section: "summary",
    group: "Company information",
    icon: Globe,
  },
  {
    key: "phone",
    label: "Phone",
    type: "phone",
    editable: true,
    section: "summary",
    group: "Company information",
    icon: Phone,
  },
  {
    key: "lifecycle_stage",
    label: "Lifecycle Stage",
    type: "lifecycle",
    editable: true,
    lifecycleObjectType: "company",
    showInFullPage: false,
    section: "summary",
    group: "Lifecycle",
    icon: Target,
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

  /* ── Details · Company information ───────────────────────── */
  {
    key: "name",
    label: "Company Name",
    type: "text",
    editable: true,
    group: "Company information",
    icon: Building2,
  },
  {
    key: "industry",
    label: "Industry",
    type: "text",
    editable: true,
    group: "Company information",
    icon: Briefcase,
  },
  {
    key: "size",
    label: "Size",
    type: "text",
    editable: true,
    showInFullPage: false,
    group: "Company information",
    icon: Users,
  },
  {
    key: "description",
    label: "Description",
    type: "textarea",
    editable: true,
    showInSidebar: false,
    group: "Company information",
    icon: FileText,
  },

  /* ── Details · Address ───────────────────────────────────── */
  {
    key: "address",
    label: "Address",
    type: "text",
    editable: true,
    showInFullPage: false,
    group: "Address",
    icon: MapPin,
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

export const COMPANY_DETAIL_GROUP_ORDER = [
  "Company information",
  "Address",
  "Lifecycle",
  "Record",
]
