import type { FieldConfig } from "./contacts"
import { codeLabel, formFieldLabel } from "@/lib/application-i18n"
import { Calendar, Eye, File, FileText, Hash, Link2, User } from "lucide-react"

export const DOCUMENT_TYPES = ["Proposal", "Contract", "Invoice", "General"] as const

export type DocumentSizeUnit = "B" | "KB" | "MB" | "GB" | "TB"

const ARABIC_SIZE_UNITS: Record<DocumentSizeUnit, string> = {
  B: "بايت",
  KB: "ك.ب",
  MB: "م.ب",
  GB: "ج.ب",
  TB: "ت.ب",
}

export function documentSizeUnit(unit: DocumentSizeUnit, language = "en"): string {
  return language === "ar" ? ARABIC_SIZE_UNITS[unit] : unit
}

/** Bytes → "1.2 MB" / "1.2 م.ب"; the raw column stays numeric. */
export function formatDocumentSize(bytes: number, language = "en"): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "--"
  if (bytes < 1024) return `${bytes} ${documentSizeUnit("B", language)}`
  const units: DocumentSizeUnit[] = ["KB", "MB", "GB", "TB"]
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  const rounded = value >= 10 ? Math.round(value) : Math.round(value * 10) / 10
  return `${rounded} ${documentSizeUnit(units[unit], language)}`
}

/** Translated display label for a canonical document type code (`Proposal`, ...). */
export function documentTypeLabel(language: string, type: string): string {
  return codeLabel(language, `doc type.${type}`, type)
}

export const DOCUMENT_BUILT_IN_FIELD_LABELS: Record<string, string> = {
  type: "File type",
  size: "Size",
  views_count: "Views",
  links_count: "Links",
  name: "File name",
  url: "URL",
  owner_id: "Owner",
  created_at: "Created",
  updated_at: "Last updated",
}

export const DOCUMENT_BUILT_IN_GROUP_LABELS: Record<string, string> = {
  "File information": "File information",
  Lifecycle: "Lifecycle",
  Record: "Record",
}

/**
 * Localizes only untouched built-in document labels, groups, and type options;
 * workspace-renamed labels and custom properties stay verbatim.
 */
export function localizeDocumentField<T extends FieldConfig>(field: T, language = "en"): T {
  const builtInLabel = DOCUMENT_BUILT_IN_FIELD_LABELS[field.key]
  const builtInGroup = field.group ? DOCUMENT_BUILT_IN_GROUP_LABELS[field.group] : undefined
  const label = formFieldLabel(language, field.label, builtInLabel)
  const group = field.group !== undefined
    ? formFieldLabel(language, field.group, builtInGroup)
    : undefined
  const options =
    field.key === "type" && field.options
      ? field.options.map((opt) => ({
          ...opt,
          label: opt.label === opt.value ? documentTypeLabel(language, opt.value) : opt.label,
        }))
      : field.options

  return {
    ...field,
    label,
    ...(group !== undefined ? { group } : {}),
    ...(options !== undefined ? { options } : {}),
  }
}

export const DOCUMENT_FIELD_CONFIG: FieldConfig[] = [
  /* ── Summary ─────────────────────────────────────────────── */
  {
    key: "type",
    label: "File type",
    type: "select",
    editable: true,
    options: DOCUMENT_TYPES.map((value) => ({ label: value, value })),
    section: "summary",
    group: "File information",
    icon: File,
  },
  {
    key: "size",
    label: "Size",
    type: "number",
    editable: false,
    section: "summary",
    group: "File information",
    icon: Hash,
    format: (value, language = "en") =>
      typeof value === "number" ? formatDocumentSize(value, language) : "--",
  },
  {
    key: "views_count",
    label: "Views",
    type: "number",
    editable: false,
    section: "summary",
    group: "File information",
    icon: Eye,
  },
  {
    key: "links_count",
    label: "Links",
    type: "number",
    editable: false,
    section: "summary",
    group: "File information",
    icon: Link2,
  },

  /* ── Details · File information ──────────────────────────── */
  {
    key: "name",
    label: "File name",
    type: "text",
    editable: true,
    group: "File information",
    icon: FileText,
  },
  {
    key: "url",
    label: "URL",
    type: "text",
    editable: false,
    group: "File information",
    icon: Link2,
  },

  /* ── Details · Lifecycle ─────────────────────────────────── */
  {
    key: "owner_id",
    label: "Owner",
    type: "owner",
    editable: true,
    group: "Lifecycle",
    icon: User,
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

export const DOCUMENT_DETAIL_GROUP_ORDER = [
  "File information",
  "Lifecycle",
  "Record",
]
