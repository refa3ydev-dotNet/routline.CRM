import type { FormLayoutField } from "@/services/form-layouts"

const BOOLEAN_TYPES = new Set(["checkbox", "single_checkbox"])
const NUMBER_TYPES = new Set(["number", "currency", "percent", "score"])
const TEXT_LIST_TYPES = new Set(["text_list", "multiple_checkboxes"])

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
      const parsed = Number(trimmed)
      return Number.isFinite(parsed) ? parsed : rawValue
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
