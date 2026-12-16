import { beforeEach, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock("@/lib/api", () => ({ api: { get: state.get } }))

import { fetchRecordRelations } from "@/components/crm/detail/record-relations"

beforeEach(() => state.get.mockReset())

it("continues beyond the first hundred related documents when the server reports more", async () => {
  state.get.mockImplementation(async (url: string, options: any) => {
    if (url !== "/documents") return { data: { data: [] }, error: null }
    const data =
      options.page === 1
        ? Array.from({ length: 100 }, (_, i) => ({
            id: "doc-" + i,
            name: "Document " + i,
            size: 1,
            created_at: "2026-01-01",
          }))
        : [{ id: "doc-100", name: "Document 100", size: 1, created_at: "2026-01-01" }]
    return { data: { data, meta: { total: 101, limit: 100, page: options.page } }, error: null }
  })
  const rows = await fetchRecordRelations({ companyIds: ["company-a"] })
  expect(rows.documents).toHaveLength(101)
})

it("deduplicates documents by id across page requests", async () => {
  state.get.mockImplementation(async (url: string, options: any) => {
    if (url !== "/documents") return { data: { data: [] }, error: null }
    const data =
      options.page === 1
        ? [
            { id: "doc-1", name: "Doc 1", size: 1, created_at: "2026-01-01" },
            { id: "doc-2", name: "Doc 2", size: 1, created_at: "2026-01-01" },
          ]
        : [{ id: "doc-2", name: "Doc 2", size: 1, created_at: "2026-01-01" }]
    return { data: { data, meta: { total: 2, limit: 100, page: options.page } }, error: null }
  })
  const rows = await fetchRecordRelations({ contactIds: ["contact-a"] })
  expect(rows.documents).toHaveLength(2)
})

it("surfaces a failed document request instead of claiming there are no documents", async () => {
  state.get.mockImplementation(async (url: string) =>
    url === "/documents"
      ? { data: null, error: "Document service unavailable", status: 503 }
      : { data: { data: [] }, error: null }
  )
  await expect(fetchRecordRelations({ companyIds: ["company-a"] })).rejects.toThrow()
})

it("sends record_type for company, deal, ticket, and contact selfIds on /audit-log", async () => {
  state.get.mockResolvedValue({ data: { data: [] }, error: null })

  await fetchRecordRelations({ selfId: "co-1", companyIds: ["co-1"] })
  expect(state.get).toHaveBeenCalledWith("/audit-log", {
    record_id: "co-1",
    record_type: "company",
    limit: 200,
  })

  state.get.mockClear()
  await fetchRecordRelations({
    selfId: "deal-1",
    contactIds: ["ct-1"],
    companyIds: ["co-1"],
    dealIds: ["deal-1"],
  })
  expect(state.get).toHaveBeenCalledWith("/audit-log", {
    record_id: "deal-1",
    record_type: "deal",
    limit: 200,
  })

  state.get.mockClear()
  await fetchRecordRelations({
    selfId: "tk-1",
    ticketIds: ["tk-1"],
    contactIds: ["ct-1"],
  })
  expect(state.get).toHaveBeenCalledWith("/audit-log", {
    record_id: "tk-1",
    record_type: "ticket",
    limit: 200,
  })

  state.get.mockClear()
  await fetchRecordRelations({ selfId: "ct-1", contactIds: ["ct-1"] })
  expect(state.get).toHaveBeenCalledWith("/audit-log", {
    record_id: "ct-1",
    record_type: "contact",
    limit: 200,
  })
})

it("uses explicit recordType when provided and omits record_type when selfId kind is unknown", async () => {
  state.get.mockResolvedValue({ data: { data: [] }, error: null })

  await fetchRecordRelations({ selfId: "prod-1", recordType: "product" })
  expect(state.get).toHaveBeenCalledWith("/audit-log", {
    record_id: "prod-1",
    record_type: "product",
    limit: 200,
  })

  state.get.mockClear()
  await fetchRecordRelations({ selfId: "doc-1", companyIds: ["co-1"] })
  expect(state.get).toHaveBeenCalledWith("/audit-log", {
    record_id: "doc-1",
    limit: 200,
  })
})
