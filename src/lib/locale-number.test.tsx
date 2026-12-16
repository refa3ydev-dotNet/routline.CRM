import { describe, expect, it } from "vitest"
import {
  normalizePhoneDigits,
  parseLocaleNumber,
  toLatinDigits,
} from "./locale-number"

describe("toLatinDigits", () => {
  it("converts Arabic-Indic and Persian digits plus Arabic decimal/thousands separators", () => {
    expect(toLatinDigits("٠١٢٣٤٥٦٧٨٩")).toBe("0123456789")
    expect(toLatinDigits("۰۱۲۳۴۵۶۷۸۹")).toBe("0123456789")
    expect(toLatinDigits("١٬٢٣٤٫٥٦")).toBe("1,234.56")
    expect(toLatinDigits("۱۲٬۳۴۵٫۶۷")).toBe("12,345.67")
    expect(toLatinDigits("mix 1٢۳ + a٫b٬c")).toBe("mix 123 + a.b,c")
  })
})

describe("normalizePhoneDigits", () => {
  it("converts digits only while preserving +, leading zeros, and formatting", () => {
    expect(normalizePhoneDigits("+٢٠١٠٠٠٠٠٠٠٠٠")).toBe("+201000000000")
    expect(normalizePhoneDigits("+۲۰۱۰۰۰۰۰۰۰۰۰")).toBe("+201000000000")
    expect(normalizePhoneDigits("٠٠٢٠ ١٠٠-١٢٣ (٤٥٦٧)")).toBe("0020 100-123 (4567)")
    expect(normalizePhoneDigits("0044 20 7946 0958")).toBe("0044 20 7946 0958")
    // Does not rewrite Arabic decimal/thousands marks in phone strings
    expect(normalizePhoneDigits("٠١٠٫٥")).toBe("010٫5")
  })
})

describe("parseLocaleNumber", () => {
  it("parses Latin, Arabic-Indic, and Persian integers and decimals", () => {
    expect(parseLocaleNumber("123")).toEqual({ ok: true, value: 123 })
    expect(parseLocaleNumber("١٢٣")).toEqual({ ok: true, value: 123 })
    expect(parseLocaleNumber("۱۲۳")).toEqual({ ok: true, value: 123 })
    expect(parseLocaleNumber("  ٠  ")).toEqual({ ok: true, value: 0 })
    expect(parseLocaleNumber("123.45")).toEqual({ ok: true, value: 123.45 })
    expect(parseLocaleNumber("١٢٣٫٤٥")).toEqual({ ok: true, value: 123.45 })
    expect(parseLocaleNumber("۱۲۳٫۴۵")).toEqual({ ok: true, value: 123.45 })
    expect(parseLocaleNumber(".5")).toEqual({ ok: true, value: 0.5 })
    expect(parseLocaleNumber("٫٥")).toEqual({ ok: true, value: 0.5 })
  })

  it("accepts valid 3-digit thousands groups with , or ٬", () => {
    expect(parseLocaleNumber("1,000")).toEqual({ ok: true, value: 1000 })
    expect(parseLocaleNumber("1,234,567.89")).toEqual({ ok: true, value: 1234567.89 })
    expect(parseLocaleNumber("١٬٠٠٠")).toEqual({ ok: true, value: 1000 })
    expect(parseLocaleNumber("١٬٢٣٤٬٥٦٧٫٨٩")).toEqual({ ok: true, value: 1234567.89 })
    expect(parseLocaleNumber("۱۲٬۳۴۵.۶")).toEqual({ ok: true, value: 12345.6 })
  })

  it("handles leading minus only when allowNegative is true", () => {
    expect(parseLocaleNumber("-123")).toEqual({ ok: false })
    expect(parseLocaleNumber("-١٢٣")).toEqual({ ok: false })
    expect(parseLocaleNumber("-123", { allowNegative: true })).toEqual({ ok: true, value: -123 })
    expect(parseLocaleNumber("-١٢٣٫٥", { allowNegative: true })).toEqual({ ok: true, value: -123.5 })
    expect(parseLocaleNumber("-١٬٢٣٤", { allowNegative: true })).toEqual({ ok: true, value: -1234 })
    expect(parseLocaleNumber("-0", { allowNegative: true })).toEqual({ ok: true, value: 0 })
  })

  it("rejects ambiguous, mixed, and non-numeric inputs", () => {
    const rejected = [
      "",
      "   ",
      "1,5",
      "١٬٥",
      "1,23",
      "1,2345",
      "1234,567",
      "1.234,5",
      "١٫٢٣٤٬٥",
      "1,234,56",
      ",123",
      "123,",
      "1,,000",
      "1.2.3",
      "123.",
      ".",
      "-",
      "+123",
      "1e5",
      "1 000",
      "abc",
      "١٢٣abc",
      "Infinity",
      "NaN",
      "9".repeat(400),
    ]
    for (const sample of rejected) {
      expect(parseLocaleNumber(sample, { allowNegative: true }), `sample: ${JSON.stringify(sample)}`).toEqual({
        ok: false,
      })
    }
  })
})
