import type { FieldConfig } from "./contacts"
import { applicationText, formFieldLabel } from "@/lib/application-i18n"
import { Calendar, CheckCircle2, Clock, FileText, Link2, Phone, PhoneOutgoing, User } from "lucide-react"

export const CALL_DIRECTION_OPTIONS = [
  { value: "outbound", label: "Outbound", labelAr: "صادرة" },
  { value: "inbound", label: "Inbound", labelAr: "واردة" },
] as const

export const CALL_OUTCOME_OPTIONS = [
  { value: "connected", label: "Connected", labelAr: "تم الاتصال" },
  { value: "voicemail", label: "Voicemail", labelAr: "بريد صوتي" },
  { value: "resolved", label: "Resolved", labelAr: "تم الحل" },
  { value: "busy", label: "Busy", labelAr: "مشغول" },
  { value: "no_answer", label: "No Answer", labelAr: "لا يوجد رد" },
  { value: "wrong_number", label: "Wrong Number", labelAr: "رقم خاطئ" },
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

export function getCallFieldConfig(language?: string): FieldConfig[] {
  const lang = language ?? "en"
  const lbl = (en: string) => formFieldLabel(lang, en, en)
  const text = (key: string) => applicationText(lang, key)

  return [
    {
      key: "title",
      label: lbl("Title"),
      type: "text",
      icon: FileText,
      editable: true,
      showInSidebar: false,
    },
    {
      key: "call_direction",
      label: lbl("Direction"),
      type: "select",
      icon: PhoneOutgoing,
      editable: true,
      options: localizeOptions(CALL_DIRECTION_OPTIONS, lang),
    },
    {
      key: "call_duration",
      label: lbl("Duration"),
      type: "text",
      icon: Clock,
      editable: true,
    },
    {
      key: "call_outcome",
      label: lbl("Outcome"),
      type: "select",
      icon: CheckCircle2,
      editable: true,
      options: localizeOptions(CALL_OUTCOME_OPTIONS, lang),
    },
    {
      key: "phone_number",
      label: lbl("Phone number"),
      type: "phone",
      icon: Phone,
      editable: true,
    },
    {
      key: "recording_url",
      label: lbl("Recording URL"),
      type: "text",
      icon: Link2,
      editable: true,
    },
    {
      key: "owner_id",
      label: text("Owner"),
      type: "owner",
      icon: User,
      editable: true,
    },
    {
      key: "created_at",
      label: text("Created"),
      type: "text",
      icon: Calendar,
      editable: false,
    },
  ]
}

export function formatLocalCallDateTime(input?: Date | string | null): string {
  const date = input instanceof Date ? input : input ? new Date(input) : new Date()
  if (Number.isNaN(date.getTime())) return ""
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  const h = date.getHours()
  const ap = h >= 12 ? "PM" : "AM"
  const h12 = String(h % 12 || 12).padStart(2, "0")
  const min = String(date.getMinutes()).padStart(2, "0")
  return `${y}-${m}-${d} ${h12}:${min} ${ap}`
}

export function pickerCallDateTimeToIso(value?: string | null): string | undefined {
  const trimmed = value?.trim()
  if (!trimmed) return undefined
  if (/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) {
    const parsed = new Date(trimmed)
    return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString()
  }
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{1,2}):(\d{2})\s*(AM|PM)?)?$/i)
  if (match) {
    const year = Number(match[1])
    const month = Number(match[2])
    const day = Number(match[3])
    let hours = match[4] !== undefined ? Number(match[4]) : 0
    const minutes = match[5] !== undefined ? Number(match[5]) : 0
    const meridiem = match[6]?.toUpperCase()
    if (meridiem === "AM" && hours === 12) hours = 0
    else if (meridiem === "PM" && hours < 12) hours += 12
    const localDate = new Date(year, month - 1, day, hours, minutes, 0, 0)
    return Number.isNaN(localDate.getTime()) ? undefined : localDate.toISOString()
  }
  const fallback = new Date(trimmed)
  return Number.isNaN(fallback.getTime()) ? undefined : fallback.toISOString()
}

export const CALL_FIELD_CONFIG: FieldConfig[] = getCallFieldConfig()
