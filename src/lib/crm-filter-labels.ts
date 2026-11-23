import { applicationText } from '@/lib/application-i18n'

/**
 * Display labels for the filter codes the server defines (fields, groups, operators, presets).
 *
 * Only the label is ever translated. The code itself keeps travelling to the API, so a translated
 * word can never end up in a query. English keeps the humanized code the sidebars already render
 * (`greater_or_equal` → "greater or equal"), which is why an unmapped code is not a regression.
 */

/** The current English rendering: underscores become spaces. */
export function humanizeFilterCode(code: string): string {
  return code.replaceAll('_', ' ').trim()
}

/** `null` when the dictionary has no Arabic entry, so callers can fall back deliberately. */
function lookup(language: string, key: string): string | null {
  if (language !== 'ar') return null
  const translated = applicationText(language, key)
  return translated === key ? null : translated
}

/**
 * Operators are the vocabulary of `ContactQueryEngine`/`CompanyQueryEngine`; an operator added on the
 * server shows its humanized code instead of disappearing from the picker.
 */
export function filterOperatorLabel(language: string, operator: string): string {
  return lookup(language, `filter.operator.${operator}`) ?? humanizeFilterCode(operator)
}

/** Quick date ranges (`DateRangeFilter`): all/today/this_week/this_month/last_30/last_90/custom. */
export function dateRangeLabel(language: string, range: string): string {
  return lookup(language, `date range.${range}`) ?? humanizeFilterCode(range)
}

/**
 * Relative presets sent as the `relative` operator value (`last_30_days`, …).
 *
 * `fallback` lets a picker keep the label it already printed in English ("Last 7 days") instead of
 * the humanized code, so translating the code never changes the English rendering.
 */
export function datePresetLabel(language: string, preset: string, fallback?: string): string {
  return lookup(language, `date preset.${preset}`) ?? fallback ?? humanizeFilterCode(preset)
}

/** Catalog groups come from the server; an unknown group stays readable as sent. */
export function filterGroupLabel(language: string, group: string): string {
  return lookup(language, `filter.group.${group}`) ?? group
}

/**
 * Alternate ids the pages still use for the same system field, taken from the UI→column map in
 * `contact-query-filters.ts`. An alias only redirects the lookup to a known id; it never supplies a
 * name, so translating one cannot reach a field the dictionary does not own.
 */
const FIELD_ALIASES: Record<string, string> = {
  'create-date': 'createDate',
  'last-modified-date': 'updated_at',
  'lifecycle-stage': 'lifecycle_stage',
  lifecycleStage: 'lifecycle_stage',
  // The server catalog names these two fields by their column (`owner_id`, `lead_status`) while the
  // quick-filter chips start from the UI ids; both must reach the same name the table header uses.
  owner_id: 'contactOwner',
  lead_status: 'leadStatus',
  duration_seconds: 'call_duration',
}

/**
 * Why a filter has no data source. The catalog writes the sentence and tags its group with a stable
 * key; only the key is translated, so the Arabic sentence never depends on matching English wording.
 * A key the dictionary does not know yet still answers in Arabic instead of leaking that sentence.
 */
export function filterUnavailableReason(
  language: string,
  reasonKey: string | null | undefined,
  fallback: string
): string {
  if (language !== 'ar') return fallback
  return lookup(language, `filter.reason.${reasonKey ?? 'unknown'}`)
    ?? applicationText('ar', 'filter.reason.unknown')
}

/**
 * Known system fields are translated by id. A user-defined `property:<id>` and any unknown id keep the
 * name the caller already had — the property label belongs to the workspace, not to the UI language,
 * and an unknown id must not be translated just because its name happens to match a known label.
 */
export function filterFieldLabel(language: string, id: string, fallback: string): string {
  if (id.startsWith('property:')) return fallback
  const known = FIELD_ALIASES[id] ?? id
  return lookup(language, `filter.field.${known}`) ?? fallback
}
