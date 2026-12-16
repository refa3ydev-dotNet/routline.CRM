import { describe, expect, it } from "vitest"
import {
  contactDefinitionKey,
  decodeContactDefinition,
  defaultContactDefinition,
  encodeContactDefinition,
  type SavedContactDefinition,
} from "./saved-contact-view"

describe("saved-contact-view", () => {
  it("round-trips filters, advanced where AST, summary, view mode, sort, and columns", () => {
    const encoded = encodeContactDefinition({
      filters: {
        search: "cairo",
        properties: {
          contactOwner: ["owner-1"],
          lifecycle_stage: ["lead", "customer"],
          leadStatus: ["open"],
        },
        dateRanges: { created_at: "last_30_days" },
        numbers: {},
        advancedFilters: [],
      },
      baseView: "my",
      viewMode: "board",
      summary: "duplicates",
      where: {
        op: "and",
        rules: [{ field: "job_title", operator: "contains", value: "VP" }],
      },
      sortBy: "created_at",
      sortDir: "asc",
      columns: ["email", "select", "full_name", "email", "job_title"],
    })

    expect(encoded.columns).toEqual(["select", "email", "full_name", "job_title"])
    expect(encoded.filters.owner_ids).toEqual(["owner-1"])
    expect(encoded.filters.lifecycle_stages).toEqual(["lead", "customer"])
    expect(encoded.filters.lead_statuses).toEqual(["open"])
    expect(encoded.filters.create_date).toBe("last_30_days")
    expect(encoded.filters.summary).toBe("duplicates")

    const decoded = decodeContactDefinition(encoded)
    expect(decoded.filters.search).toBe("cairo")
    expect(decoded.filters.properties).toEqual({
      contactOwner: ["owner-1"],
      lifecycle_stage: ["lead", "customer"],
      leadStatus: ["open"],
    })
    expect(decoded.filters.dateRanges).toEqual({ created_at: "last_30_days" })
    expect(decoded.sorting).toEqual([{ id: "createDate", desc: false }])
    expect(decoded.summary).toBe("duplicates")
    expect(decoded.where).toEqual(encoded.filters.where)

    // Key identity is stable across semantically identical definitions.
    const key1 = contactDefinitionKey(encoded)
    const key2 = contactDefinitionKey({
      ...encoded,
      filters: { ...encoded.filters },
    })
    expect(key1).toBe(key2)
  })

  it("ensures select and a name/email column are always present", () => {
    const encoded = encodeContactDefinition({
      filters: { search: "", properties: {}, dateRanges: {}, numbers: {}, advancedFilters: [] },
      baseView: "all",
      viewMode: "table",
      summary: null,
      where: null,
      sortBy: "created_at",
      sortDir: "desc",
      columns: ["phone"],
    })
    expect(encoded.columns[0]).toBe("select")
    expect(encoded.columns).toContain("full_name")
  })

  it("rejects unsupported schema versions", () => {
    const invalid = { ...defaultContactDefinition(), schema_version: 2 } as unknown as SavedContactDefinition
    expect(() => decodeContactDefinition(invalid)).toThrow()
  })
})
