import type { FieldConfig } from "./contacts"
import { applicationText, formFieldLabel } from "@/lib/application-i18n"

export const TICKET_STATUS_OPTIONS = [
  { value: "open", label: "Open", labelAr: "مفتوحة" },
  { value: "in_progress", label: "In Progress", labelAr: "قيد التنفيذ" },
  { value: "waiting", label: "Waiting on contact", labelAr: "بانتظار العميل" },
  { value: "pending", label: "Pending", labelAr: "معلّقة" },
  { value: "resolved", label: "Resolved", labelAr: "تم الحل" },
  { value: "closed", label: "Closed", labelAr: "مغلقة" },
] as const

export const TICKET_PRIORITY_OPTIONS = [
  { value: "none", label: "None", labelAr: "بدون" },
  { value: "low", label: "Low", labelAr: "منخفضة" },
  { value: "medium", label: "Medium", labelAr: "متوسطة" },
  { value: "high", label: "High", labelAr: "عالية" },
  { value: "urgent", label: "Urgent", labelAr: "عاجلة" },
] as const

export const TICKET_SOURCE_OPTIONS = [
  { value: "email", label: "Email", labelAr: "بريد إلكتروني" },
  { value: "phone", label: "Phone", labelAr: "هاتف" },
  { value: "chat", label: "Chat", labelAr: "محادثة" },
  { value: "web", label: "Web Form", labelAr: "نموذج ويب" },
  { value: "other", label: "Other", labelAr: "أخرى" },
] as const

export const TICKET_CATEGORY_OPTIONS = [
  { value: "Billing", label: "Billing", labelAr: "الفوترة" },
  { value: "Technical", label: "Technical", labelAr: "الدعم الفني" },
  { value: "General Inquiry", label: "General Inquiry", labelAr: "استفسار عام" },
  { value: "Bug Report", label: "Bug Report", labelAr: "بلاغ خطأ" },
  { value: "Feature Request", label: "Feature Request", labelAr: "طلب ميزة" },
  { value: "Other", label: "Other", labelAr: "أخرى" },
] as const

export const TICKET_RESOLUTION_OPTIONS = [
  { value: "Fixed", label: "Fixed", labelAr: "تم الإصلاح" },
  { value: "Won't Fix", label: "Won't Fix", labelAr: "لن يتم الإصلاح" },
  { value: "Duplicate", label: "Duplicate", labelAr: "مكررة" },
  { value: "Workaround", label: "Workaround", labelAr: "حل مؤقت" },
  { value: "Cannot Reproduce", label: "Cannot Reproduce", labelAr: "تعذّر إعادة الإنتاج" },
  { value: "Pending Customer", label: "Pending Customer", labelAr: "بانتظار العميل" },
] as const

export const TICKET_PIPELINE_OPTIONS = [
  { value: "Support Pipeline", label: "Support Pipeline", labelAr: "مسار عمل الدعم" },
] as const

function localizeOptions(
  options: readonly { value: string; label: string; labelAr: string }[],
  language?: string
) {
  return options.map((opt) => ({
    value: opt.value,
    label: language === "ar" ? opt.labelAr : opt.label,
  }))
}

export function getTicketFieldConfig(language?: string): FieldConfig[] {
  const t = (key: string) => (language ? applicationText(language, key) : key)
  return [
    {
      key: "subject",
      label: t("Ticket name"),
      type: "text",
      editable: true,
      showInSidebar: false,
      showInFullPage: true,
      section: "summary",
    },
    {
      key: "status",
      label: t("Ticket status"),
      type: "select",
      editable: true,
      options: localizeOptions(TICKET_STATUS_OPTIONS, language),
      showInSidebar: true,
      showInFullPage: true,
      section: "summary",
    },
    {
      key: "priority",
      label: t("Priority"),
      type: "select",
      editable: true,
      options: localizeOptions(TICKET_PRIORITY_OPTIONS, language),
      showInSidebar: true,
      showInFullPage: true,
      section: "summary",
    },
    {
      key: "pipeline",
      label: t("Pipeline"),
      type: "select",
      editable: true,
      options: localizeOptions(TICKET_PIPELINE_OPTIONS, language),
      showInSidebar: true,
      showInFullPage: true,
      section: "summary",
    },
    {
      key: "source",
      label: t("Source"),
      type: "select",
      editable: true,
      options: localizeOptions(TICKET_SOURCE_OPTIONS, language),
      showInSidebar: true,
      showInFullPage: true,
      section: "summary",
    },
    {
      key: "category",
      label: t("Category"),
      type: "select",
      editable: true,
      options: localizeOptions(TICKET_CATEGORY_OPTIONS, language),
      showInSidebar: true,
      showInFullPage: true,
      section: "details",
      group: "Ticket information",
    },
    {
      key: "resolution",
      label: t("Resolution"),
      type: "select",
      editable: true,
      options: localizeOptions(TICKET_RESOLUTION_OPTIONS, language),
      showInSidebar: true,
      showInFullPage: true,
      section: "details",
      group: "Ticket information",
    },
    {
      key: "assigned_teams",
      label: t("Assigned Teams"),
      type: "text",
      editable: true,
      showInSidebar: false,
      showInFullPage: true,
      section: "details",
      group: "Ticket information",
    },
    {
      key: "customer_agent_ticket_status",
      label: t("Customer Agent Ticket Status"),
      type: "text",
      editable: true,
      showInSidebar: false,
      showInFullPage: true,
      section: "details",
      group: "Ticket information",
    },
    {
      key: "close_date",
      label: t("Close date"),
      type: "date",
      editable: true,
      showInSidebar: true,
      showInFullPage: true,
      section: "summary",
    },
    {
      key: "last_closed_date",
      label: t("Last Closed Date"),
      type: "date",
      editable: false,
      showInSidebar: false,
      showInFullPage: true,
      section: "details",
      group: "Ticket information",
    },
    {
      key: "closed_at",
      label: t("Closed at"),
      type: "date",
      editable: false,
      showInSidebar: false,
      showInFullPage: true,
      section: "details",
      group: "Ticket information",
    },
    {
      key: "owner_id",
      label: t("Ticket owner"),
      type: "owner",
      editable: true,
      showInSidebar: true,
      showInFullPage: true,
      section: "summary",
    },
    {
      key: "description",
      label: t("Description"),
      type: "textarea",
      editable: true,
      showInSidebar: true,
      showInFullPage: true,
      section: "details",
      group: "Ticket information",
    },
    {
      key: "created_at",
      label: t("Created Date"),
      type: "date",
      editable: false,
      showInSidebar: false,
      showInFullPage: true,
      section: "details",
      group: "Ticket information",
    },
    {
      key: "updated_at",
      label: t("Last Modified Date"),
      type: "date",
      editable: false,
      showInSidebar: false,
      showInFullPage: true,
      section: "details",
      group: "Ticket information",
    },
  ]
}

export const TICKET_DETAIL_GROUP_ORDER = ["Ticket information"]

export const TICKET_BUILT_IN_GROUP_LABELS: Record<string, string> = {
  "Ticket information": "Ticket information",
  "Ticket activity": "Ticket activity",
  Record: "Record",
}

export const TICKET_FIELD_CONFIG: FieldConfig[] = getTicketFieldConfig("en")

/**
 * Localizes untouched built-in ticket labels, groups, and select options;
 * workspace-renamed labels and custom properties stay verbatim.
 */
export function localizeTicketField<T extends FieldConfig>(field: T, language = "en"): T {
  const enDef = TICKET_FIELD_CONFIG.find((f) => f.key === field.key)
  const localDef = getTicketFieldConfig(language).find((f) => f.key === field.key)
  const builtInGroup = field.group ? TICKET_BUILT_IN_GROUP_LABELS[field.group] : undefined
  const label = enDef ? formFieldLabel(language, field.label, enDef.label) : field.label
  const group = field.group !== undefined
    ? formFieldLabel(language, field.group, builtInGroup)
    : undefined

  let options = field.options
  if (field.options && enDef?.options && localDef?.options) {
    const enOptByValue = new Map(enDef.options.map((o) => [o.value, o.label]))
    const localOptByValue = new Map(localDef.options.map((o) => [o.value, o.label]))
    options = field.options.map((opt) => {
      const enLabel = enOptByValue.get(opt.value)
      const localLabel = localOptByValue.get(opt.value)
      if (!localLabel) return opt
      if (!opt.label || opt.label === opt.value || opt.label === enLabel) {
        return { ...opt, label: localLabel }
      }
      return opt
    })
  }

  return {
    ...field,
    label,
    ...(group !== undefined ? { group } : {}),
    ...(options !== undefined ? { options } : {}),
  }
}
