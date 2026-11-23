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
