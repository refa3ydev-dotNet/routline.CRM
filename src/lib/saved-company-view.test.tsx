import { describe, expect, it } from "vitest"
import type { GenericCrmFilters } from "@/hooks/use-crm-filters"
import { buildCompanyFilter, companyFilterState } from "@/lib/companies-filter"
import {
  companyDefinitionKey,
  decodeCompanyDefinition,
  defaultCompanyDefinition,
  encodeCompanyDefinition,
} from "@/lib/saved-company-view"

const empty: GenericCrmFilters = { search: "", properties: {}, dateRanges: {}, numbers: {}, advancedFilters: [] }

function encode(filters: GenericCrmFilters, extra: Partial<Parameters<typeof encodeCompanyDefinition>[0]> = {}) {
  return encodeCompanyDefinition({
    filters, baseView: "mine", viewMode: "table", document: buildCompanyFilter(filters).document,
    summary: null, sortBy: "name", sortDir: "asc", columns: ["select", "name", "industry"], frozen: 1, color: "#2563EB",
    ...extra,
  })
}

describe("saved company views (C5)", () => {
  it("reopens every condition the sidebar can send as the same query", () => {
    const filters: GenericCrmFilters = {
      search: "acme",
      properties: { city: ["Cairo"], industry: ["No"], owner: ["u2", "u1"], lifecycle_stage: ["lead"] },
      dateRanges: { createDate: "last_30" },
      numbers: { "number-of-employees": { min: "10", max: "50" }, "annual-revenue": { min: "", max: "900" } },
      advancedFilters: [{ id: "a1", property: "postal-code", operator: "is_known", value: "" }],
    }
    const definition = encode(filters)
    expect(definition.filters.owner_ids).toEqual(["u1", "u2"])
    expect(definition.color).toBe("#2563eb")

    const decoded = decodeCompanyDefinition(definition)
    expect(decoded.unsupported).toBe(false)
    expect(decoded.filters.properties).toMatchObject({ city: ["Cairo"], industry: ["No"], owner: ["u1", "u2"], lifecycle_stage: ["lead"] })
    expect(decoded.filters.numbers).toEqual({ "number-of-employees": { min: "10", max: "50" }, "annual-revenue": { min: "", max: "900" } })
    expect(decoded.filters.dateRanges).toEqual({ createDate: "last_30" })
    expect(decoded.filters.advancedFilters).toMatchObject([{ property: "postal-code", operator: "is_known" }])
    expect(decoded.sorting).toEqual([{ id: "name", desc: false }])

    // Re-encoding what was reopened is the same view: it is not reported as changed.
    expect(companyDefinitionKey(encode(decoded.filters))).toBe(companyDefinitionKey(definition))
  })

  it("keeps Yes and No together and maps the created sort back to its column", () => {
    const definition = encode({ ...empty, properties: { industry: ["Yes", "No"] } }, { sortBy: "created_at", sortDir: "desc" })
    const decoded = decodeCompanyDefinition(definition)
    expect(decoded.filters.properties.industry?.sort()).toEqual(["No", "Yes"])
    expect(decoded.sorting).toEqual([{ id: "createDate", desc: true }])
  })

  it("reports a stored condition the sidebar cannot show instead of dropping it", () => {
    expect(companyFilterState({ op: "and", rules: [{ field: "city", operator: "starts_with", value: "Ca" }] })).toBeNull()
    expect(companyFilterState({ op: "or", rules: [{ field: "city", operator: "contains", value: "Ca" }] })).toBeNull()
    const definition = { ...defaultCompanyDefinition(), filters: { ...defaultCompanyDefinition().filters,
      filter: { op: "and" as const, rules: [{ field: "domain", operator: "ends_with", value: ".eg" }] } } }
    expect(decodeCompanyDefinition(definition).unsupported).toBe(true)
  })

  it("normalizes columns, frozen count and color before they reach the server", () => {
    const definition = encode(empty, { columns: ["industry", "select", "industry"], frozen: 42, color: "red" })
    expect(definition.columns).toEqual(["select", "name", "industry"])
    expect(definition.frozen_columns).toBe(10)
    expect(definition.color).toBeNull()
    expect(definition.filters.filter).toBeNull()
  })

  it("refuses a definition from another schema", () => {
    expect(() => decodeCompanyDefinition({ schema_version: 2 } as never)).toThrow()
  })
})
