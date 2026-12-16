/**
 * Locale-aware numeric and phone digit normalization for CRM inputs.
 *
 * Converts Arabic-Indic (`٠`–`٩`) and Persian / Extended Arabic-Indic (`۰`–`۹`)
 * digits plus Arabic decimal (`٫`) and thousands (`٬`) separators into canonical
 * ASCII forms before parsing into real JSON numbers or normalized phone strings.
 *
 * Ambiguous inputs (e.g. `1,5` or mixed `1.234,5`) are rejected rather than guessed.
 */

const ARABIC_INDIC_ZERO = 0x0660 // ٠
const PERSIAN_ZERO = 0x06f0 // ۰

const ARABIC_DECIMAL_SEPARATOR = "\u066b" // ٫
const ARABIC_THOUSANDS_SEPARATOR = "\u066c" // ٬

const PLAIN_NUMBER_RE = /^(?:\d+(?:\.\d+)?|\.\d+)$/
const GROUPED_NUMBER_RE = /^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/

function mapDigitChar(ch: string): string {
  const code = ch.charCodeAt(0)
  if (code >= ARABIC_INDIC_ZERO && code <= ARABIC_INDIC_ZERO + 9) {
    return String(code - ARABIC_INDIC_ZERO)
  }
  if (code >= PERSIAN_ZERO && code <= PERSIAN_ZERO + 9) {
    return String(code - PERSIAN_ZERO)
  }
  return ch
}

/**
 * Converts Arabic-Indic and Persian digits to Latin ASCII digits (`0`–`9`),
 * Arabic decimal separator `٫` to `.`, and Arabic thousands separator `٬` to `,`.
 * All other characters are preserved unchanged.
 */
export function toLatinDigits(s: string): string {
  let out = ""
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (ch === ARABIC_DECIMAL_SEPARATOR) {
      out += "."
    } else if (ch === ARABIC_THOUSANDS_SEPARATOR) {
      out += ","
    } else {
      out += mapDigitChar(ch)
    }
  }
  return out
}

/**
 * Normalizes digits inside a phone string to Latin ASCII (`0`–`9`) while preserving
 * `+`, leading zeros, spaces, hyphens, parentheses and all other formatting characters.
 * Never coerces the phone string through `Number(...)`.
 */
export function normalizePhoneDigits(s: string): string {
  let out = ""
  for (let i = 0; i < s.length; i++) {
    out += mapDigitChar(s[i])
  }
  return out
}

export type ParseLocaleNumberResult =
  | { ok: true; value: number }
  | { ok: false }

export interface ParseLocaleNumberOptions {
  /** Allow an optional leading `-`. Defaults to `false`. */
  allowNegative?: boolean
}

/**
 * Parses a localized number string into a finite JavaScript number.
 *
 * Rules:
 * - Trims leading and trailing whitespace.
 * - Converts Arabic-Indic (`٠`–`٩`) and Persian (`۰`–`۹`) digits, `٫` -> `.`, `٬` -> `,`.
 * - Accepts an optional leading `-` only when `options.allowNegative` is `true`.
 * - Accepts `.` or `٫` as the decimal point.
 * - Accepts `,` or `٬` as thousands separators ONLY in valid 3-digit groups (`1,234`, `1,234,567.89`).
 * - Rejects ambiguous inputs (`1,5`, `1.234,5`, `1234,567`, `1,23`), leading `+`, scientific notation,
 *   internal spaces, trailing decimal points, or values that overflow to `Infinity`.
 */
export function parseLocaleNumber(
  s: string,
  options?: ParseLocaleNumberOptions
): ParseLocaleNumberResult {
  const trimmed = s.trim()
  if (!trimmed) return { ok: false }

  const normalized = toLatinDigits(trimmed)
  let negative = false
  let body = normalized

  if (body.startsWith("-")) {
    if (!options?.allowNegative) return { ok: false }
    negative = true
    body = body.slice(1)
  }

  if (!body) return { ok: false }

  const valid = body.includes(",")
    ? GROUPED_NUMBER_RE.test(body)
    : PLAIN_NUMBER_RE.test(body)
  if (!valid) return { ok: false }

  const cleaned = body.replace(/,/g, "")
  const raw = Number(negative ? `-${cleaned}` : cleaned)
  if (!Number.isFinite(raw)) return { ok: false }

  return { ok: true, value: Object.is(raw, -0) ? 0 : raw }
}
