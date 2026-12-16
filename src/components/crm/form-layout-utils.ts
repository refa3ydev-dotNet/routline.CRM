import type { FormLayoutField } from "@/services/form-layouts"
import { parseLocaleNumber } from "@/lib/locale-number"

const BOOLEAN_TYPES = new Set(["checkbox", "single_checkbox"])
const NUMBER_TYPES = new Set(["number", "currency", "percent", "score"])
const TEXT_LIST_TYPES = new Set(["text_list", "multiple_checkboxes"])
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export type LayoutFieldFormatErrorKind =
  | "invalid_email"
  | "invalid_url"
  | "invalid_number"
  | "negative_number"
  | "invalid_percent"

function isValidUrlValue(raw: string): boolean {
  const trimmed = raw.trim()
  if (!trimmed || /\s/.test(trimmed)) return false
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const parsed = new URL(candidate)
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false
    return parsed.hostname.includes(".") && !parsed.hostname.startsWith(".") && !parsed.hostname.endsWith(".")
  } catch {
    return false
  }
}

export function validateLayoutFieldFormat(
  field: FormLayoutField,
  value: unknown
): LayoutFieldFormatErrorKind | null {
  if (field.supported === false) return null
  const type = field.field_type || field.type || "text"
  if (!isFormFieldValuePresent(value, type)) return null

  if (type === "email" || field.id === "email") {
    if (typeof value !== "string" || !EMAIL_REGEX.test(value.trim())) {
      return "invalid_email"
    }
    return null
  }

  if (type === "url") {
    if (typeof value !== "string" || !isValidUrlValue(value)) {
      return "invalid_url"
    }
    return null
  }

  // The system "currency" field (Deals, Orders, Products) is the ISO currency-code
  // picker ("USD"). The catalog gives it the "currency" field type, which elsewhere
  // means a money amount, so it must not be checked as a number.
  if (field.id === "currency" && field.storage_kind === "system") {
    return null
  }

  if (NUMBER_TYPES.has(type)) {
    let num: number
    if (typeof value === "number") {
      num = value
    } else if (typeof value === "string") {
      const parsed = parseLocaleNumber(value, { allowNegative: true })
      if (!parsed.ok) {
        return "invalid_number"
      }
      num = parsed.value
    } else {
      return "invalid_number"
    }
    if (!Number.isFinite(num)) {
      return "invalid_number"
    }
    if (type === "percent" && (num < 0 || num > 100)) {
      return "invalid_percent"
    }
    if (
      (type === "currency" ||
        field.id === "amount" ||
        field.id === "price" ||
        field.id === "unit_price" ||
        field.id === "employee_count" ||
        field.id === "annual_revenue") &&
      num < 0
    ) {
      return "negative_number"
    }
  }

  return null
}

export function validateLayoutFields(
  fields: FormLayoutField[],
  getValue: (field: FormLayoutField) => unknown,
  formatRequiredError: (field: FormLayoutField) => string,
  formatFormatError: (field: FormLayoutField, kind: LayoutFieldFormatErrorKind) => string
): Record<string, string> {
  const errors = validateRequiredLayoutFields(fields, getValue, formatRequiredError)
  for (const field of fields) {
    if (errors[field.id]) continue
    const kind = validateLayoutFieldFormat(field, getValue(field))
    if (kind) {
      errors[field.id] = formatFormatError(field, kind)
    }
  }
  return errors
}

export function isFormFieldValuePresent(value: unknown, fieldType?: string): boolean {
  if (value === undefined || value === null) return false
  if (typeof value === "boolean") {
    return BOOLEAN_TYPES.has(fieldType ?? "") ? true : value
  }
  if (typeof value === "number") {
    return Number.isFinite(value)
  }
  if (typeof value === "string") {
    return value.trim().length > 0
  }
  if (Array.isArray(value)) {
    return value.length > 0
  }
  if (typeof value === "object") {
    return Object.keys(value).length > 0
  }
  return true
}

export function coerceLayoutValueForSubmit(field: FormLayoutField, rawValue: unknown): unknown {
  const type = field.field_type || field.type || "text"
  if (rawValue === undefined || rawValue === null) return undefined

  if (BOOLEAN_TYPES.has(type)) {
    if (typeof rawValue === "boolean") return rawValue
    if (rawValue === "true") return true
    if (rawValue === "false") return false
    return undefined
  }

  if (NUMBER_TYPES.has(type)) {
    if (typeof rawValue === "number") return Number.isFinite(rawValue) ? rawValue : undefined
    if (typeof rawValue === "string") {
      const trimmed = rawValue.trim()
      if (!trimmed) return undefined
      const parsed = parseLocaleNumber(trimmed, { allowNegative: true })
      return parsed.ok ? parsed.value : rawValue
    }
    return undefined
  }

  if (TEXT_LIST_TYPES.has(type)) {
    if (Array.isArray(rawValue)) return rawValue.length > 0 ? rawValue : undefined
    if (typeof rawValue === "string") {
      const items = rawValue
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
      return items.length > 0 ? items : undefined
    }
    return undefined
  }

  if (typeof rawValue === "string") {
    const trimmed = rawValue.trim()
    return trimmed.length > 0 ? trimmed : undefined
  }

  return rawValue
}

export function validateRequiredLayoutFields(
  fields: FormLayoutField[],
  getValue: (field: FormLayoutField) => unknown,
  formatRequiredError: (field: FormLayoutField) => string
): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const field of fields) {
    if (field.supported === false) continue
    if (!field.required && !field.locked_required) continue
    const val = getValue(field)
    if (!isFormFieldValuePresent(val, field.field_type || field.type)) {
      errors[field.id] = formatRequiredError(field)
    }
  }
  return errors
}

export function buildLayoutCreatePayload(
  fields: FormLayoutField[],
  getValue: (field: FormLayoutField) => unknown,
  extraSystem?: Record<string, unknown>
): Record<string, unknown> {
  const payload: Record<string, unknown> = {}
  const customFields: Record<string, unknown> = {}

  for (const field of fields) {
    if (field.supported === false) continue
    const coerced = coerceLayoutValueForSubmit(field, getValue(field))
    if (coerced === undefined) continue

    if (field.storage_kind === "custom_field") {
      customFields[field.payload_key] = coerced
    } else {
      payload[field.payload_key] = coerced
    }
  }

  if (extraSystem) {
    for (const [key, val] of Object.entries(extraSystem)) {
      if (val !== undefined) {
        payload[key] = val
      }
    }
  }

  if (Object.keys(customFields).length > 0) {
    payload.custom_fields = customFields
  }

  return payload
}

export function normalizeFormLayoutSubmitError(err: unknown, fallback: string): {
  message: string
  status?: number
  code?: string
} {
  if (typeof err === "object" && err !== null) {
    const e = err as { message?: unknown; status?: unknown; code?: unknown }
    return {
      message: typeof e.message === "string" && e.message ? e.message : fallback,
      status: typeof e.status === "number" ? e.status : undefined,
      code: typeof e.code === "string" ? e.code : undefined,
    }
  }
  if (typeof err === "string" && err) {
    return { message: err }
  }
  return { message: fallback }
}
