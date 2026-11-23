import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Deal, Pipeline, PipelineStage, Profile } from "@/lib/types/crm"

const state = vi.hoisted(() => ({
  language: 'en' as 'en' | 'ar',
  rows: [
    {
      id: "deal-1",
      title: "Big Deal",
      amount: 50000,
      currency: "USD",
      stage: "new",
      stage_id: "stage-1",
      pipeline: "Sales Pipeline",
      pipeline_id: "pipeline-1",
      created_at: "2026-10-30T10:00:00Z",
      close_date: "2026-12-31",
      probability: 20,
    },
  ] as unknown as Deal[],
  owners: [{ id: "member-1", clerk_user_id: "clerk-1", first_name: "Omar", last_name: "Ali" }] as Profile[],
  pipelines: [
    { id: "pipeline-1", name: "Sales Pipeline", is_default: true },
  ] as Pipeline[],
  stages: [
    { id: "stage-1", pipeline_id: "pipeline-1", code: "new", name: "New", stage_order: 1, category: "open", probability: 20 },
    { id: "stage-2", pipeline_id: "pipeline-1", code: "closed_won", name: "Closed Won", stage_order: 2, category: "won", probability: 100 },
  ] as PipelineStage[],
  query: vi.fn(),
  board: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  moveStage: vi.fn(),
}))

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "ws-1", userRole: "owner", user: { id: "user-1", profileId: "member-1" }, loading: false }),
}))
vi.mock("@/hooks/use-permissions", () => ({ usePermissions: () => ({ canCreate: true, canEdit: true }) }))
vi.mock("@/hooks/use-properties", () => ({
  useProperties: () => ({ properties: [] }),
  propertiesToGroups: () => [],
  propertiesToColumnDefs: () => [],
}))
vi.mock("@/hooks/use-panel-cards", () => ({
  usePanelCards: () => ({ tableSettings: { pagination: 25 }, saveTableSettings: vi.fn() }),
}))
vi.mock("@/components/settings/SettingsLanguageProvider", () => ({
  useSettingsLanguage: () => ({
    language: state.language,
    dir: state.language === 'ar' ? 'rtl' : 'ltr',
    setLanguage: vi.fn(),
  }),
}))
vi.mock("@/services/auth", () => ({
  authService: { listProfiles: async () => ({ data: state.owners }) },
}))
vi.mock("@/services/pipelines", () => ({
  pipelinesService: {
    list: async () => ({ data: state.pipelines }),
    stages: async () => ({ data: state.stages }),
  },
}))
vi.mock("@/services/deals", () => ({
  dealsService: {
    getAll: (...args: unknown[]) => state.query(...args),
    board: (...args: unknown[]) => state.board(...args),
    update: (...args: unknown[]) => state.update(...args),
    delete: (...args: unknown[]) => state.delete(...args),
    moveStage: (...args: unknown[]) => state.moveStage(...args),
  },
}))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))
vi.mock("@/lib/audit", () => ({ logAudit: vi.fn() }))

import DealsPage from "./page"

describe("DealsPage localization & server-query flow", () => {
  let container: HTMLDivElement | null = null

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    state.language = 'en'
    state.query.mockReset()
    state.query.mockResolvedValue({
      data: state.rows,
      error: null,
      meta: {
        page: 1,
        limit: 25,
        total: 1,
        workspaceTotal: 1,
        counts: { all: 1, mine: 1, won: 0, lost: 0 },
      },
      summary: {
        count: 1,
        totals_by_currency: [{ currency: "USD", amount: 50000, weighted: 10000 }],
        no_close_date: 0,
        unassigned: 0,
        duplicates: 0,
      },
    })
    // The board fetches its own endpoint; it delegates to the same list mock so the query
    // assertions keep seeing the exact filters the page sent.
    state.board.mockReset().mockImplementation(async (filters: unknown, options: unknown) => {
      const list = await state.query(filters, options)
      const rows = (list?.data ?? []) as Array<{ stage_id?: string; amount?: number }>
      const byStage = new Map<string, typeof rows>()
      for (const row of rows) {
        const key = row.stage_id ?? ""
        const bucket = byStage.get(key)
        if (bucket) bucket.push(row)
        else byStage.set(key, [row])
      }
      return {
        meta: list?.meta,
        columns: [...byStage].map(([stageId, items]) => ({
          stage: { id: stageId },
          count: items.length,
          totals_by_currency: [{ currency: "USD", amount: items.reduce((sum, row) => sum + (row.amount ?? 0), 0), weighted: 0 }],
          items,
          next_page: null,
        })),
        error: list?.error ?? null,
      }
    })
  })

  afterEach(() => {
    if (container) {
      document.body.removeChild(container)
      container = null
    }
  })

  it("renders with English LTR by default and sends baseView=all query", async () => {
    state.language = 'en'
    const root = createRoot(container!)

    await act(async () => {
      root.render(<DealsPage />)
    })

    // Allow effects to settle
    await act(async () => {
      await new Promise(r => setTimeout(r, 50))
    })

    expect(state.query).toHaveBeenCalled()
    const callArgs = state.query.mock.calls[0]
    expect(callArgs[0]).toMatchObject({
      baseView: "all",
    })

    const rootDiv = container!.querySelector("[dir='ltr']")
    expect(rootDiv).not.toBeNull()
    expect(rootDiv?.getAttribute("lang")).toBe("en")

    act(() => { root.unmount() })
  })

  it("renders with Arabic RTL when language is ar and translates UI chrome", async () => {
    state.language = 'ar'
    const root = createRoot(container!)

    await act(async () => {
      root.render(<DealsPage />)
    })

    await act(async () => {
      await new Promise(r => setTimeout(r, 50))
    })

    expect(state.query).toHaveBeenCalled()
    const callArgs = state.query.mock.calls[0]
    // The query itself remains typed API parameter, not translated Arabic words!
    expect(callArgs[0]).toMatchObject({
      baseView: "all",
    })

    const rootDiv = container!.querySelector("[dir='rtl']")
    expect(rootDiv).not.toBeNull()
    expect(rootDiv?.getAttribute("lang")).toBe("ar")

    // The header title should be Arabic
    const pageContent = container!.textContent
    expect(pageContent).toContain("الصفقات")

    act(() => { root.unmount() })
  })
})

vi.mock('@/hooks/use-realtime-records', () => ({ useRealtimeRecords: () => {} }))
