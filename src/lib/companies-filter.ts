import type { GenericCrmFilters } from "@/hooks/use-crm-filters"

/**
 * The company filter document the list endpoint accepts: a group of `and`/`or` children, where a
 * leaf rule names a catalog field, an operator and a value. Nothing here is SQL: the server resolves
 * names against its own catalog and rejects anything it does not support, so the page must only send
 * conditions it can prove a field for.
 */
export type CompanyFilterRule = {
  field: string
  operator: string
  value?: string | number
  values?: (string | number)[]
}

export type CompanyFilterGroup = {
  op: "and" | "or"
  rules: (CompanyFilterRule | CompanyFilterGroup)[]
}

export type CompanyFilterNode = CompanyFilterRule | CompanyFilterGroup

/** The summary chips; `all` is the absence of a selection and is never sent. */
export type CompanySummaryKey = "all" | "no_industry" | "unassigned" | "duplicates"

export interface CompanySummary {
  duplicates: number
  unassigned: number
  no_industry: number
}

/** One catalog entry from `/companies/filter-fields`; `available` false means no data source yet. */
export interface CompanyFilterField {
  key: string
  label: string
  group: string
  type: string
  operators: string[]
  available: boolean
  reason: string | null
}

export interface CompanyFilterUnavailableGroup {
  key: string
  label: string
  reason: string
}

export interface CompanyFilterMetadata {
  fields: CompanyFilterField[]
  unavailable_groups: CompanyFilterUnavailableGroup[]
  date_presets: string[]
}

/** UI text filters and the stored column each one means. Only unambiguous ids belong here. */
const TEXT_FIELDS: Record<string, string> = {
  "company-name": "name",
  "company-domain-name": "domain",
  "phone-number": "phone",
  "employee-range": "size",
  description: "description",
  city: "city",
  "state-region": "state",
  "postal-code": "postal_code",
  "country-region": "country",
  "time-zone": "time_zone",
  "linkedin-handle": "linkedin_url",
  "linkedin-company-page": "linkedin_url",
}

/** Number editors (`numbers[id] = {min,max}`) and their stored JSON numbers or aggregates. */
const NUMBER_FIELDS: Record<string, string> = {
  "number-of-employees": "employee_count",
  "annual-revenue": "annual_revenue",
  "number-of-times-contacted": "call_count",
  "number-of-associated-deals": "deal_count",
  "number-of-open-deals": "open_deal_count",
  "number-of-associated-contacts": "contact_count",
}

/**
 * Check filters ask whether a value is set, not which value it is: `Industry` renders Yes/No, so it
 * becomes is_not_empty/is_empty on the same column the summary's "no industry" aggregate counts.
 */
const CHECK_FIELDS: Record<string, string> = {
  industry: "industry",
}

/**
 * Filters the list endpoint applies through its own query parameter rather than the document, the
 * same way the owner does. The catalog field is still needed: it is what lets the sidebar prove the
 * server answers for the control, and a custom condition on it is still translated.
 */
const PARAMETER_FIELDS: Record<string, string> = {
  lifecycle_stage: "lifecycle_stage",
}

/** Date filters and the column or aggregate they narrow. `last-modified-date` is not an activity date. */
const DATE_FIELDS: Record<string, string> = {
  createDate: "created_at",
  "create-date": "created_at",
  "last-modified-date": "updated_at",
  "last-engagement-date": "last_activity_at",
  "last-contacted": "last_call_at",
  "last-logged-call-date": "last_call_at",
  "next-activity-date": "next_task_due_at",
  "last-open-task-date": "last_open_task_due_at",
  "first-deal-created-date": "first_deal_created_at",
  "recent-deal-close-date": "last_won_deal_closed_at",
}

/**
 * The quick date presets expressed as the server's calendar presets. Custom ranges carry explicit
 * ISO calendar bounds (`customDateRanges[id]`) and compile to `between`/`after`/`before`.
 */
const DATE_PRESETS: Record<string, string> = {
  today: "today",
  this_week: "this_week",
  this_month: "this_month",
  last_30: "last_30_days",
  last_90: "last_90_days",
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

/** Validates a plain `YYYY-MM-DD` calendar date without using the browser's local timezone. */
function parseCalendarDate(raw?: string): { year: number; month: number; day: number; iso: string } | null {
  if (!raw) return null
  const trimmed = raw.trim()
  const match = ISO_DATE_RE.exec(trimmed)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const check = new Date(Date.UTC(year, month - 1, day))
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null
  }
  return { year, month, day, iso: trimmed }
}

/** Shifts a plain `YYYY-MM-DD` calendar date by whole days in UTC so DST never skips or repeats a day. */
function shiftCalendarDay(iso: string, deltaDays: number): string | null {
  const parsed = parseCalendarDate(iso)
  if (!parsed) return null
  const shifted = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + deltaDays))
  const year = String(shifted.getUTCFullYear()).padStart(4, "0")
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0")
  const day = String(shifted.getUTCDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export interface CompanyFilterBuild {
  document: CompanyFilterGroup | null
  /** The active UI filter ids that are part of `document`; everything else is not applied. */
  applied: string[]
}

const text = (value: string): string | null => {
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

const number = (value: string): number | null => {
  const trimmed = value.trim()
  if (!trimmed) return null
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

/**
 * The one UI-id → column mapping, shared by the document builder and the sidebar's capability list so
 * the two can never disagree about which control means which field. It covers parameter-backed
 * fields as well, because the control still has to prove the server answers for it.
 */
export function companyFilterField(id: string): string | null {
  return TEXT_FIELDS[id] ?? CHECK_FIELDS[id] ?? NUMBER_FIELDS[id] ?? DATE_FIELDS[id] ?? PARAMETER_FIELDS[id] ?? null
}

export interface CompanyFilterCapability {
  id: string
  field: string | null
  /** `null` while the catalog is still loading: the control stays usable and the server still validates. */
  available: boolean | null
  reason: string | null
  /**
   * The catalog's own key for that reason (`activity`, `deals`, …), or `no_source`/`field` when the
   * catalog named none. It is what the screen translates; `reason` stays the server's wording.
   */
  reasonKey: string | null
}

const NO_SOURCE = "This field has no query data source yet."

/** Stable localization keys for per-actor permission refusals on cross-module catalog fields. */
const FIELD_PERMISSION_REASON_KEY: Record<string, string> = {
  last_activity_at: "permission_activities",
  last_call_at: "permission_calls",
  call_count: "permission_calls",
  next_task_due_at: "permission_tasks",
  last_open_task_due_at: "permission_tasks",
  deal_count: "permission_deals",
  open_deal_count: "permission_deals",
  first_deal_created_at: "permission_deals",
  last_won_deal_closed_at: "permission_deals",
  contact_count: "permission_contacts",
}

/** The server's per-actor reason is a sentence; the screen translates only by this key. */
function fieldReasonKey(field: string): string {
  return FIELD_PERMISSION_REASON_KEY[field] ?? "field"
}

/**
 * Whether the sidebar may offer a filter, and why not when it may not. The API catalog decides for
 * mapped fields: when a mapped field exists in the catalog with `available: false` and its own
 * reason (such as a per-actor permission check), that field reason takes precedence over any
 * unavailable-group reason. Group reasons apply to unmapped items and to fields absent from the
 * catalog.
 *
 * The reason travels twice: `reason` is the sentence the catalog wrote, and `reasonKey` is the stable
 * key used for localization, so English keeps the server's exact wording while Arabic translates by
 * key.
 */
export function companyFilterCapability(
  id: string,
  metadata: CompanyFilterMetadata | null,
  group?: string
): CompanyFilterCapability {
  const field = companyFilterField(id)
  const groupEntry = group && metadata
    ? metadata.unavailable_groups.find(entry => entry.label === group)
    : undefined
  if (!field) {
    return { id, field: null, available: false, reason: groupEntry?.reason ?? NO_SOURCE, reasonKey: groupEntry?.key ?? 'no_source' }
  }
  if (!metadata) return { id, field, available: null, reason: null, reasonKey: null }
  const entry = metadata.fields.find(candidate => candidate.key === field)
  if (entry?.available) return { id, field, available: true, reason: null, reasonKey: null }
  if (entry?.reason) {
    return {
      id,
      field,
      available: false,
      reason: entry.reason,
      reasonKey: fieldReasonKey(field),
    }
  }
  return {
    id, field, available: false,
    reason: groupEntry?.reason ?? NO_SOURCE,
    reasonKey: groupEntry?.key ?? 'no_source',
  }
}

/**
 * Turns the page's filter state into one document. A condition is included only when its UI id maps
 * to a catalog field that the server reports as available; the caller shows the remaining active
 * conditions by name, so no filter can be active on screen and silently ignored by the query.
 *
 * `isAvailable(field)` is omitted while the catalog is still loading: the server validates the
 * document either way, and the catalog only narrows what the client is willing to send.
 */
export function buildCompanyFilter(
  filters: GenericCrmFilters,
  isAvailable?: (field: string) => boolean
): CompanyFilterBuild {
  const rules: CompanyFilterNode[] = []
  const applied: string[] = []
  const allowed = (field: string) => !isAvailable || isAvailable(field)

  for (const [id, field] of Object.entries(TEXT_FIELDS)) {
    if (!allowed(field)) continue
    const values = (filters.properties[id] ?? []).map(text).filter((value): value is string => value !== null)
    if (values.length === 0) continue
    rules.push({ field, operator: "contains", value: values[0] })
    applied.push(id)
  }

  for (const [id, field] of Object.entries(CHECK_FIELDS)) {
    if (!allowed(field)) continue
    const selected = filters.properties[id] ?? []
    const checks = selected.flatMap(value =>
      value === "Yes" ? ["is_not_empty"] : value === "No" ? ["is_empty"] : [])
    if (checks.length === 0) continue
    // Yes and No together mean "any row", which is an OR inside the otherwise AND-ed document.
    rules.push(checks.length === 1
      ? { field, operator: checks[0] }
      : { op: "or", rules: checks.map(operator => ({ field, operator })) })
    applied.push(id)
  }

  for (const [id, field] of Object.entries(NUMBER_FIELDS)) {
    if (!allowed(field)) continue
    const bounds = filters.numbers[id]
    if (!bounds) continue
    const min = number(bounds.min)
    const max = number(bounds.max)
    if (min === null && max === null) continue
    if (min !== null && max !== null) rules.push({ field, operator: "between", values: [min, max] })
    else if (min !== null) rules.push({ field, operator: "greater_or_equal", value: min })
    else rules.push({ field, operator: "less_or_equal", value: max! })
    applied.push(id)
  }

  for (const [id, field] of Object.entries(DATE_FIELDS)) {
    if (!allowed(field)) continue
    const selected = filters.dateRanges[id]
    if (selected === "custom") {
      const bounds = filters.customDateRanges?.[id]
      const from = parseCalendarDate(bounds?.from)?.iso ?? null
      const to = parseCalendarDate(bounds?.to)?.iso ?? null
      if (!from && !to) continue
      // Backend date windows are half-open [from, to) in the workspace timezone:
      // `after` is >= start of `from`, `before` is < start of nextDay(`to`), and `between` is [from, nextDay(to)).
      if (from && to) {
        if (from > to) continue
        const toExclusive = shiftCalendarDay(to, 1)
        if (!toExclusive) continue
        rules.push({ field, operator: "between", values: [from, toExclusive] })
        applied.push(id)
      } else if (from) {
        rules.push({ field, operator: "after", value: from })
        applied.push(id)
      } else if (to) {
        const toExclusive = shiftCalendarDay(to, 1)
        if (!toExclusive) continue
        rules.push({ field, operator: "before", value: toExclusive })
        applied.push(id)
      }
      continue
    }
    const preset = selected ? DATE_PRESETS[selected] : undefined
    if (!preset) continue
    rules.push({ field, operator: "relative", value: preset })
    applied.push(id)
  }

  for (const filter of filters.advancedFilters) {
    const field = companyFilterField(filter.property)
    // The sidebar creates a custom filter as "is known" with no value; a different operator would
    // mean something this mapping cannot prove, so it stays reported instead of being rewritten.
    if (!field || !allowed(field) || filter.operator !== "is_known" || filter.value.trim()) continue
    rules.push({ field, operator: "is_not_empty" })
    applied.push(filter.property)
  }

  return {
    document: rules.length === 0 ? null : { op: "and", rules },
    applied: [...new Set(applied)],
  }
}

/** The first UI id that means `field` in `map`. */
const idFor = (map: Record<string, string>, field: string): string | undefined =>
  Object.entries(map).find(([, mapped]) => mapped === field)?.[0]

const PRESET_IDS: Record<string, string> = Object.fromEntries(
  Object.entries(DATE_PRESETS).map(([id, preset]) => [preset, id]))

/**
 * The sidebar state a filter document came from: the inverse of `buildCompanyFilter`, used to reopen
 * a saved view (C5). It answers `null` when the document holds anything that builder never writes,
 * so a view saved elsewhere is reported as not shown rather than half-applied.
 */
export function companyFilterState(document: CompanyFilterGroup | null):
  Pick<GenericCrmFilters, "properties" | "numbers" | "dateRanges" | "customDateRanges" | "advancedFilters"> | null {
  const customDateRanges: NonNullable<GenericCrmFilters["customDateRanges"]> = {}
  const state: Pick<GenericCrmFilters, "properties" | "numbers" | "dateRanges" | "customDateRanges" | "advancedFilters"> =
    { properties: {}, numbers: {}, dateRanges: {}, customDateRanges, advancedFilters: [] }
  if (!document) return state
  if (document.op !== "and" || !Array.isArray(document.rules)) return null
  for (const node of document.rules) {
    if ("op" in node) {
      // Yes and No together: an OR of the two emptiness checks on one check field.
      const fields = new Set(node.rules.map(rule => ("field" in rule ? rule.field : "")))
      const operators = node.rules.map(rule => ("operator" in rule ? rule.operator : "")).sort().join(",")
      const id = fields.size === 1 ? idFor(CHECK_FIELDS, [...fields][0]) : undefined
      if (node.op !== "or" || !id || operators !== "is_empty,is_not_empty") return null
      state.properties[id] = ["Yes", "No"]
      continue
    }
    const { field, operator, value, values } = node
    const text = idFor(TEXT_FIELDS, field), check = idFor(CHECK_FIELDS, field)
    const numeric = idFor(NUMBER_FIELDS, field), date = idFor(DATE_FIELDS, field)
    if (check && (operator === "is_not_empty" || operator === "is_empty")) {
      state.properties[check] = [operator === "is_not_empty" ? "Yes" : "No"]
    } else if (text && operator === "contains" && typeof value === "string") {
      state.properties[text] = [value]
    } else if (numeric && operator === "between" && Array.isArray(values) && values.length === 2) {
      state.numbers[numeric] = { min: String(values[0]), max: String(values[1]) }
    } else if (numeric && operator === "greater_or_equal" && value !== undefined && value !== null) {
      state.numbers[numeric] = { min: String(value), max: "" }
    } else if (numeric && operator === "less_or_equal" && value !== undefined && value !== null) {
      state.numbers[numeric] = { min: "", max: String(value) }
    } else if (date && operator === "relative" && typeof value === "string" && PRESET_IDS[value]) {
      if (state.dateRanges[date]) return null
      state.dateRanges[date] = PRESET_IDS[value] as GenericCrmFilters["dateRanges"][string]
    } else if (date && operator === "between") {
      if (state.dateRanges[date]) return null
      const obj = value && typeof value === "object" ? value as { from?: unknown; to?: unknown } : null
      const rawFrom = Array.isArray(values) && values.length === 2 && typeof values[0] === "string"
        ? values[0] : typeof obj?.from === "string" ? obj.from : undefined
      const rawToExclusive = Array.isArray(values) && values.length === 2 && typeof values[1] === "string"
        ? values[1] : typeof obj?.to === "string" ? obj.to : undefined
      const from = parseCalendarDate(rawFrom)?.iso
      const toExclusive = parseCalendarDate(rawToExclusive)?.iso
      const to = toExclusive ? shiftCalendarDay(toExclusive, -1) : null
      if (!from || !to || from > to) return null
      state.dateRanges[date] = "custom"
      customDateRanges[date] = { from, to }
    } else if (date && operator === "after" && typeof value === "string") {
      if (state.dateRanges[date]) return null
      const from = parseCalendarDate(value)?.iso
      if (!from) return null
      state.dateRanges[date] = "custom"
      customDateRanges[date] = { from, to: "" }
    } else if (date && operator === "before" && typeof value === "string") {
      if (state.dateRanges[date]) return null
      const toExclusive = parseCalendarDate(value)?.iso
      const to = toExclusive ? shiftCalendarDay(toExclusive, -1) : null
      if (!to) return null
      state.dateRanges[date] = "custom"
      customDateRanges[date] = { from: "", to }
    } else if (operator === "is_not_empty") {
      // A custom "is known" condition the sidebar added for a field without its own control.
      const id = companyFilterIdFor(field)
      if (!id) return null
      state.advancedFilters.push({ id: `view-${state.advancedFilters.length}`, property: id, operator: "is_known", value: "" })
    } else {
      return null
    }
  }
  return state
}

function companyFilterIdFor(field: string): string | undefined {
  return idFor(TEXT_FIELDS, field) ?? idFor(NUMBER_FIELDS, field) ?? idFor(DATE_FIELDS, field) ?? idFor(PARAMETER_FIELDS, field)
}
