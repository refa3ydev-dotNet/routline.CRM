import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

/**
 * L4 part 4 acceptance for the quick-preview rail the contacts and companies lists open. The record
 * is a fixture served by a mocked service, so the assertions are about the rail's own chrome — its
 * header, quick actions, key information, associations and recent history — while the record's name
 * and industry stay exactly as the workspace stored them. The panel is also the component that
 * proves the optional props keep other modules on the English rail they had before.
 */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const company = { id: "company-1" }

vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ workspaceId: "ws-1" }) }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, back: () => {}, replace: () => {} }) }))
vi.mock("@/hooks/use-realtime", () => ({ useRealtime: () => {} }))
vi.mock("@/components/RichTextEditor", () => ({ RichTextEditor: () => null }))
vi.mock("@/app/contacts/[id]/add-ticket-sheet", () => ({ AddTicketSheet: () => null }))

// The factories are hoisted above the module body, so every stub has to be self-contained here.
vi.mock("@/services/companies", () => ({
  companyVersion: (company?: { version?: string } | null) => ({ ifMatch: company?.version ? `"${company.version}"` : undefined }),
  companiesService: {
    getById: async () => ({ data: { id: "company-1", name: "Acme Corp", industry: "Software", domain: "acme.com", phone: "+1 555 0100" } }),
    update: async () => ({ data: null }),
  },
}))
vi.mock("@/services/contacts", () => ({ contactsService: { getById: async () => ({ data: null }) } }))
const dealState = vi.hoisted(() => ({
  getById: vi.fn(async () => ({
    data: {
      id: 'deal-1', title: 'Custom Title', stage: 'new', amount: 1250, currency: 'EUR', priority: 'High',
      created_at: '2026-11-05T12:00:00Z',
      pipeline_stage: { code: 'new', name: 'Custom Stage' },
    },
    error: null as unknown,
  })),
}))
vi.mock("@/services/deals", () => ({ dealsService: { getById: dealState.getById } }))
vi.mock("@/services/tickets", () => ({
  ticketsService: { getAll: async () => ({ data: [], error: null }), getById: async () => ({ data: null }) },
}))
vi.mock("@/services/notes", () => ({
  notesService: { getAll: async () => ({ data: [], error: null }), getById: async () => ({ data: null }) },
}))
vi.mock("@/services/products", () => ({ productsService: { getById: async () => ({ data: null }) } }))
vi.mock("@/services/activities", () => ({
  activitiesService: { getAll: async () => ({ data: [], error: null }), getById: async () => ({ data: null }) },
}))
vi.mock("@/lib/services/orders-service", () => ({ ordersService: { get: async () => ({ data: null }) } }))
vi.mock("@/services/activity-comments", () => ({
  activityCommentsService: { getByTarget: async () => ({ data: [], error: null }) },
}))
vi.mock("@/services/auth", () => ({
  authService: { listProfiles: async () => ({ data: [] }), getCurrentUser: async () => ({ data: null }) },
}))

import { RecordPreviewPanel } from "./RecordPreviewPanel"

let dispose: (() => Promise<void>) | undefined

afterEach(async () => {
  await dispose?.()
  dispose = undefined
})

async function renderPanel(props: { language?: string; dir?: "ltr" | "rtl"; recordType?: 'company' | 'deal' }) {
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => {
    root.render(
      <RecordPreviewPanel
        recordType={props.recordType ?? 'company'}
        recordId={company.id}
        open
        onOpenChange={() => {}}
        language={props.language}
        dir={props.dir}
      />
    )
  })
  // Let the mocked fetches settle so the panel leaves its skeleton behind.
  await act(async () => { await Promise.resolve(); await Promise.resolve() })
  return container
}

describe("record preview panel localization", () => {
  it('localizes deal fields while preserving the custom stage and deal currency', async () => {
    const container = await renderPanel({ language: 'ar', recordType: 'deal' })
    expect(container.textContent).toContain('Custom Title')
    expect(container.textContent).toContain('Custom Stage')
    expect(container.textContent).toContain('عالية')
    expect(container.textContent).toContain('نوفمبر')
    expect(container.textContent).toContain('€')
    expect(container.textContent).not.toContain('$')

    const onOpenChange = vi.fn()
    const previewHost = document.createElement("div")
    document.body.append(previewHost)
    const previewRoot = createRoot(previewHost)
    await act(async () => {
      previewRoot.render(<RecordPreviewPanel recordType="deal" recordId="deal-1" open onOpenChange={onOpenChange} language="ar" refreshSignal={1} />)
    })
    await act(async () => { await Promise.resolve(); await Promise.resolve() })
    expect(previewHost.textContent).toContain('Custom Title')

    dealState.getById.mockResolvedValueOnce({
      data: {
        id: 'deal-1', title: 'Refreshed Deal Title', stage: 'new', amount: 2500, currency: 'EUR', priority: 'High',
        created_at: '2026-11-05T12:00:00Z', pipeline_stage: { code: 'new', name: 'Custom Stage' },
      },
      error: null,
    })
    await act(async () => {
      previewRoot.render(<RecordPreviewPanel recordType="deal" recordId="deal-1" open onOpenChange={onOpenChange} language="ar" refreshSignal={2} />)
    })
    await act(async () => { await Promise.resolve(); await Promise.resolve() })
    expect(previewHost.textContent).toContain('Refreshed Deal Title')

    dealState.getById.mockResolvedValueOnce({ data: null as unknown as never, error: { message: 'Not found', status: 404 } })
    await act(async () => {
      previewRoot.render(<RecordPreviewPanel recordType="deal" recordId="deal-1" open onOpenChange={onOpenChange} language="ar" refreshSignal={3} />)
    })
    await act(async () => { await Promise.resolve(); await Promise.resolve() })
    expect(onOpenChange).toHaveBeenCalledWith(false)
    await act(async () => previewRoot.unmount())
    previewHost.remove()
  })
  it("renders the rail in Arabic and keeps the record's own data untouched", async () => {
    const container = await renderPanel({ language: "ar" })
    expect(container.querySelector("[dir]")?.getAttribute("dir")).toBe("rtl")
    expect(container.textContent).toContain("معاينة")
    expect(container.textContent).toContain("عرض السجل")
    expect(container.textContent).toContain("المعلومات الأساسية")
    expect(container.textContent).toContain("السجل الأخير")
    expect(container.textContent).toContain("ملاحظة")
    expect(container.textContent).toContain("تذكرة")
    expect(container.textContent).toContain("مهمة")
    // The association card and its empty state are rail chrome, not record data.
    expect(container.textContent).toContain("جهات الاتصال")
    expect(container.textContent).toContain("لا توجد جهات اتصال")
    expect(container.textContent).not.toContain("View record")
    // Workspace data is printed exactly as stored.
    expect(container.textContent).toContain("Acme Corp")
    expect(container.textContent).toContain("Software")
  })

  it("keeps the English rail for English", async () => {
    const container = await renderPanel({ language: "en" })
    expect(container.querySelector("[dir]")?.getAttribute("dir")).toBe("ltr")
    expect(container.textContent).toContain("Preview")
    expect(container.textContent).toContain("View record")
    expect(container.textContent).toContain("Key information")
    expect(container.textContent).toContain("Recent history")
    expect(container.textContent).toContain("No contacts")
    expect(container.textContent).toContain("Acme Corp")
    expect(container.textContent).not.toMatch(/[\u0600-\u06FF]/)
  })

  it("stays exactly as it was for the lists that pass no language", async () => {
    // Deals, tickets, tasks and orders mount the same panel without the optional props.
    const container = await renderPanel({})
    expect(container.querySelector("[dir]")?.getAttribute("dir")).toBe("ltr")
    expect(container.textContent).toContain("Preview")
    expect(container.textContent).toContain("View record")
    expect(container.textContent).not.toMatch(/[\u0600-\u06FF]/)
  })
})
