import type { FieldConfig } from "./contacts"
import { applicationText } from "@/lib/application-i18n"

export const TASK_TYPE_OPTIONS = [
  { value: "to_do", label: "To-do", labelAr: "للتنفيذ" },
  { value: "call", label: "Call", labelAr: "مكالمة" },
  { value: "follow_up", label: "Follow up", labelAr: "متابعة" },
  { value: "follow_up_after_meeting", label: "Follow up after meeting", labelAr: "متابعة بعد الاجتماع" },
  { value: "email", label: "Email", labelAr: "بريد إلكتروني" },
  { value: "message", label: "Message", labelAr: "رسالة" },
] as const

export const TASK_PRIORITY_OPTIONS = [
  { value: "none", label: "None", labelAr: "بدون" },
  { value: "low", label: "Low", labelAr: "منخفضة" },
  { value: "medium", label: "Medium", labelAr: "متوسطة" },
  { value: "high", label: "High", labelAr: "عالية" },
] as const

export const TASK_QUEUE_OPTIONS = [
  { value: "none", label: "None", labelAr: "بدون" },
  { value: "general", label: "General", labelAr: "عام" },
  { value: "support", label: "Support", labelAr: "الدعم" },
  { value: "sales", label: "Sales", labelAr: "المبيعات" },
] as const

export const TASK_REMINDER_OPTIONS = [
  { value: "none", label: "No reminder", labelAr: "لا يوجد تذكير" },
  { value: "at_time", label: "At time of event", labelAr: "وقت الموعد" },
  { value: "5_min", label: "5 minutes before", labelAr: "قبل 5 دقائق" },
  { value: "15_min", label: "15 minutes before", labelAr: "قبل 15 دقيقة" },
  { value: "1_hour", label: "1 hour before", labelAr: "قبل ساعة" },
  { value: "1_day", label: "1 day before", labelAr: "قبل يوم" },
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

export function getTaskFieldConfig(language?: string): FieldConfig[] {
  const t = (key: string) => (language ? applicationText(language, key) : key)
  return [
    {
      key: "title",
      label: t("Title"),
      type: "text",
      editable: true,
      showInSidebar: false,
      showInFullPage: true,
    },
    {
      key: "completed",
      label: t("Status"),
      type: "toggle",
      editable: true,
      showInFullPage: false,
    },
    {
      key: "task_type",
      label: t("Type"),
      type: "select",
      editable: true,
      options: localizeOptions(TASK_TYPE_OPTIONS, language),
      showInFullPage: false,
    },
    {
      key: "priority",
      label: t("Priority"),
      type: "select",
      editable: true,
      options: localizeOptions(TASK_PRIORITY_OPTIONS, language),
      showInFullPage: false,
    },
    {
      key: "owner_id",
      label: t("Assigned to"),
      type: "owner",
      editable: true,
      showInFullPage: false,
    },
    {
      key: "queue",
      label: t("Queue"),
      type: "select",
      editable: true,
      options: localizeOptions(TASK_QUEUE_OPTIONS, language),
      showInFullPage: false,
    },
    {
      key: "due_date",
      label: t("Due Date"),
      type: "date",
      editable: true,
      showInFullPage: false,
    },
    {
      key: "repeat",
      label: t("Repeat"),
      type: "toggle",
      editable: true,
      showInFullPage: false,
    },
    {
      key: "reminder",
      label: t("Reminder"),
      type: "select",
      editable: true,
      options: localizeOptions(TASK_REMINDER_OPTIONS, language),
      showInFullPage: false,
    },
    {
      key: "description",
      label: t("Notes"),
      type: "richtext",
      editable: true,
      showInFullPage: false,
    },
    {
      key: "created_at",
      label: t("Created"),
      type: "text",
      editable: false,
      showInFullPage: false,
    },
  ]
}

export const TASK_FIELD_CONFIG: FieldConfig[] = getTaskFieldConfig()
