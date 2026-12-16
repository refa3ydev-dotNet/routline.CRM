import { describe, expect, it } from "vitest"
import {
  coerceLayoutValueForSubmit,
  validateLayoutFieldFormat,
  validateLayoutFields,
} from "./form-layout-utils"
import type { FormLayoutField } from "@/services/form-layouts"

function makeField(overrides: Partial<FormLayoutField>): FormLayoutField {
  return {
    id: "field_1",
    label: "Field 1",
    payload_key: "field_1",
    storage_kind: "system",
    type: "text",
    field_type: "text",
    required: false,
    locked_required: false,
    selected: true,
    supported: true,
    ...overrides,
  }
}

describe("validateLayoutFieldFormat", () => {
  it("validates email fields when present and skips when empty", () => {
    const emailField = makeField({ id: "email", field_type: "email", type: "email" })
    expect(validateLayoutFieldFormat(emailField, "")).toBeNull()
    expect(validateLayoutFieldFormat(emailField, "user@example.com")).toBeNull()
    expect(validateLayoutFieldFormat(emailField, "not-an-email")).toBe("invalid_email")
  })

  it("validates url fields", () => {
    const urlField = makeField({ id: "website", field_type: "url", type: "url" })
    expect(validateLayoutFieldFormat(urlField, "")).toBeNull()
    expect(validateLayoutFieldFormat(urlField, "https://routine.app")).toBeNull()
    expect(validateLayoutFieldFormat(urlField, "example.com")).toBeNull()
    expect(validateLayoutFieldFormat(urlField, "not a url")).toBe("invalid_url")
  })

  it("validates currency, percent, and number fields", () => {
    const amountField = makeField({ id: "amount", field_type: "currency", type: "currency" })
    expect(validateLayoutFieldFormat(amountField, 100)).toBeNull()
    expect(validateLayoutFieldFormat(amountField, -5)).toBe("negative_number")
    expect(validateLayoutFieldFormat(amountField, "abc")).toBe("invalid_number")

    const percentField = makeField({ id: "discount", field_type: "percent", type: "percent" })
    expect(validateLayoutFieldFormat(percentField, 25)).toBeNull()
    expect(validateLayoutFieldFormat(percentField, 120)).toBe("invalid_percent")
    expect(validateLayoutFieldFormat(percentField, -1)).toBe("invalid_percent")
  })

  it("does not check the system currency-code picker as a number", () => {
    const codeField = makeField({ id: "currency", field_type: "currency", type: "currency" })
    expect(validateLayoutFieldFormat(codeField, "USD")).toBeNull()

    const customMoney = makeField({
      id: "currency",
      storage_kind: "custom_field",
      field_type: "currency",
      type: "currency",
    })
    expect(validateLayoutFieldFormat(customMoney, "abc")).toBe("invalid_number")
  })

  it("combines required and format errors without overriding required errors", () => {
    const fields = [
      makeField({ id: "first_name", required: true }),
      makeField({ id: "email", field_type: "email", type: "email", required: false }),
    ]
    const errors = validateLayoutFields(
      fields,
      (f) => (f.id === "email" ? "bad-email" : ""),
      () => "Required",
      (_f, kind) => kind
    )
    expect(errors).toEqual({
      first_name: "Required",
      email: "invalid_email",
    })
  })

  it("parses Arabic-Indic and Persian numbers and rejects ambiguous inputs", () => {
    const employeesField = makeField({ id: "employee_count", field_type: "number", type: "number" })
    const revenueField = makeField({ id: "annual_revenue", field_type: "currency", type: "currency" })

    expect(validateLayoutFieldFormat(employeesField, "١٢٣")).toBeNull()
    expect(validateLayoutFieldFormat(employeesField, "۱۲۳")).toBeNull()
    expect(validateLayoutFieldFormat(revenueField, "١٬٢٣٤٫٥٠")).toBeNull()
    expect(validateLayoutFieldFormat(employeesField, "1,5")).toBe("invalid_number")
    expect(validateLayoutFieldFormat(revenueField, "1.234,5")).toBe("invalid_number")
    expect(validateLayoutFieldFormat(employeesField, "-٥")).toBe("negative_number")
    expect(validateLayoutFieldFormat(revenueField, "-١٠٠")).toBe("negative_number")

    expect(coerceLayoutValueForSubmit(employeesField, "١٢٣")).toBe(123)
    expect(coerceLayoutValueForSubmit(employeesField, "۱۲۳")).toBe(123)
    expect(coerceLayoutValueForSubmit(revenueField, "١٬٢٣٤٫٥٠")).toBe(1234.5)
    expect(coerceLayoutValueForSubmit(employeesField, "1,5")).toBe("1,5")
  })
})
