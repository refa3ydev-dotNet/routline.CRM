import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type {
  DashboardChartResult,
  DashboardOverview,
  DashboardTasksResult,
} from "@/services/dashboard"

const state = vi.hoisted(() => ({
  workspaceId: "ws-1" as string | null,
  language: "en" as "en" | "ar",
  canCreateContacts: true,
  canCreateDeals: true,
  canCreateTasks: true,
  overview: vi.fn(),
  chart: vi.fn(),
  tasks: vi.fn(),
  complete: vi.fn(),
  update: vi.fn(),
  listProfiles: vi.fn(),
  realtimeResources: [] as string[],
  realtimeOnChange: null as (() => void) | null,
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}))

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({
    workspaceId: state.workspaceId,
    user: { id: "user-1", firstName: "Omar", lastName: "Ali" },
    loading: false,
  }),
}))

vi.mock("@/hooks/use-effective-permissions", () => ({
  useEffectivePermissions: () => ({
    loaded: true,
    error: null,
    scopeOf: (resource: string, action: string) => {
      if (action === "create") {
        if (resource === "contacts") return state.canCreateContacts ? "all" : "none"
        if (resource === "deals") return state.canCreateDeals ? "all" : "none"
        if (resource === "tasks") return state.canCreateTasks ? "all" : "none"
      }
      return "all"
    },
  }),
}))

vi.mock("@/hooks/use-realtime-records", () => ({
  useRealtimeRecords: (opts: { resources: string[]; enabled?: boolean; onChange: () => void }) => {
    state.realtimeResources = opts.enabled ? opts.resources : []
    state.realtimeOnChange = opts.enabled ? opts.onChange : null
  },
}))

vi.mock("@/services/personal-profile", () => ({
  personalProfileService: { get: async () => ({ language: state.language }) },
}))

vi.mock("@/services/dashboard", async () => {
  const actual = await vi.importActual<typeof import("@/services/dashboard")>("@/services/dashboard")
  return {
    ...actual,
    dashboardService: {
      getOverview: state.overview,
      getChart: state.chart,
      getTasks: state.tasks,
      getRecentActivity: vi.fn(),
    },
  }
})

vi.mock("@/services/activities", () => ({
  activitiesService: {
    complete: state.complete,
    update: state.update,
  },
}))

vi.mock("@/services/auth", () => ({
  authService: { listProfiles: state.listProfiles },
}))

vi.mock("sonner", () => ({
  toast: {
    error: state.toastError,
    success: state.toastSuccess,
  },
}))

vi.mock("@/app/contacts/create-contact-sheet", () => ({ CreateContactSheet: () => null }))
vi.mock("@/app/deals/create-deal-sheet", () => ({ CreateDealSheet: () => null }))
vi.mock("@/components/activities/TaskEditorSheet", () => ({ TaskEditorSheet: () => null }))

vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  BarChart: ({ children }: { children: React.ReactNode }) => <div data-testid="bar-chart">{children}</div>,
  Bar: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Cell: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
  Legend: () => null,
  PieChart: ({ children }: { children: React.ReactNode }) => <div data-testid="pie-chart">{children}</div>,
  Pie: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

import { SettingsLanguageProvider } from "@/components/settings/SettingsLanguageProvider"
import { DashboardView } from "./DashboardView"
import { clearDashboardOverviewCache } from "./useDashboardData"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function makeOverview(overrides: Partial<DashboardOverview> = {}): DashboardOverview {
  return {
    meta: {
      generated_at: "2026-11-16T10:00:00Z",
      time_zone: "Africa/Cairo",
      range: {
        preset: "all_time",
        from_date: null,
        to_date: null,
        previous_from_date: null,
        previous_to_date: null,
      },
      authorization_revision: 7,
      subscribed_resources: ["contacts", "companies", "deals", "tasks", "tickets", "calls"],
    },
    cards: {
      contacts: {
        state: "ready",
        total: 120,
        duplicated_numbers: 4,
        new_in_period: 120,
        trend: { current: 12, previous: 0, percent: null, direction: "new" },
      },
      companies: { state: "ready", total: 35 },
      deals: {
        state: "ready",
        total: 42,
        trend: null,
        stages: [
          {
            stage_id: "st-1",
            pipeline_id: "pl-1",
            pipeline_name: "Sales",
            code: "new",
            name: "New",
            category: "open",
            order: 1,
            count: 15,
          },
          {
            stage_id: "st-2",
            pipeline_id: "pl-1",
            pipeline_name: "Sales",
            code: "closed_won",
            name: "Closed Won",
            category: "won",
            order: 2,
            count: 27,
          },
        ],
      },
      tasks: {
        state: "ready",
        total_open: 10,
        overdue: 3,
        due_today: 2,
        upcoming: 5,
        completed: 8,
        trend: null,
      },
      tickets: {
        state: "ready",
        total: 18,
        trend: null,
        statuses: [
          { key: "open", count: 10 },
          { key: "closed", count: 8 },
        ],
      },
      calls: {
        state: "ready",
        total: 25,
        trend: null,
        directions: [
          { key: "inbound", count: 10 },
          { key: "outbound", count: 15 },
        ],
        outcomes: [
          { key: "connected", count: 12 },
          { key: "voicemail", count: 7 },
          { key: "busy", count: 6 },
        ],
      },
    },
    charts: {
      pipeline: {
        state: "ready",
        range: {
          preset: "all_time",
          from_date: null,
          to_date: null,
          previous_from_date: null,
          previous_to_date: null,
        },
        active_total: 15,
        active_stages: [
          {
            stage_id: "st-1",
            pipeline_id: "pl-1",
            pipeline_name: "Sales",
            code: "new",
            name: "New",
            category: "open",
            order: 1,
            count: 15,
          },
        ],
        closed_won_stages: [],
        closed_lost_stages: [],
        closed_won_total: 27,
        closed_lost_total: 0,
      },
      task_types: {
        state: "ready",
        range: {
          preset: "all_time",
          from_date: null,
          to_date: null,
          previous_from_date: null,
          previous_to_date: null,
        },
        total: 10,
        slices: [
          { key: "to_do", count: 6 },
          { key: "call", count: 4 },
        ],
      },
      ticket_statuses: {
        state: "ready",
        range: {
          preset: "all_time",
          from_date: null,
          to_date: null,
          previous_from_date: null,
          previous_to_date: null,
        },
        total: 18,
        slices: [
          { key: "open", count: 10 },
          { key: "closed", count: 8 },
        ],
      },
    },
    overdue: {
      state: "ready",
      total: 11,
      page: 1,
      limit: 8,
      chips: [
        { key: "__all__", count: 11 },
        { key: "call", count: 4 },
      ],
      items: [
        {
          id: "task-ov-1",
          version: "v1",
          title: "Call VIP Lead",
          task_type: "call",
          priority: "high",
          due_date: "2026-11-10",
          due_at: "2026-11-10T10:00:00Z",
          days_overdue: 6,
          owner_id: "m-1",
          can_edit: true,
          contact: { id: "c-1", name: "Sara Ali", phone: "+201001112222" },
          stage: { code: "new", name: "New", source: "deal_stage" },
        },
      ],
    },
    recent_tasks: {
      state: "ready",
      total: 10,
      page: 1,
      limit: 8,
      counts: { all: 18, open: 10, completed: 8 },
      items: [
        {
          id: "task-rec-1",
          version: "v2",
          title: "Follow up proposal",
          task_type: "follow_up",
          priority: "medium",
          due_date: null,
          due_at: null,
          completed: false,
          bucket: "upcoming",
          days_overdue: 0,
          owner_id: "m-1",
          can_edit: false,
          contact: null,
        },
      ],
    },
    ...overrides,
  }
}

let container: HTMLDivElement
let root: ReturnType<typeof createRoot> | null = null

async function renderDashboard() {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root!.render(
      <SettingsLanguageProvider scoped={false}>
        <DashboardView />
      </SettingsLanguageProvider>
    )
  })
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

describe("DashboardView integration & localization", () => {
  beforeEach(() => {
    Object.defineProperty(window, "ResizeObserver", {
      configurable: true,
      value: class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    })
    Element.prototype.scrollIntoView = () => {}
    Element.prototype.hasPointerCapture = () => false
    Element.prototype.releasePointerCapture = () => {}
    state.workspaceId = "ws-1"
    clearDashboardOverviewCache()
    state.language = "en"
    state.canCreateContacts = true
    state.canCreateDeals = true
    state.canCreateTasks = true
    state.realtimeResources = []
    state.realtimeOnChange = null
    state.overview.mockReset()
    state.chart.mockReset()
    state.tasks.mockReset()
    state.complete.mockReset()
    state.update.mockReset()
    state.listProfiles.mockReset()
    state.toastError.mockReset()
    state.toastSuccess.mockReset()
  })

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root!.unmount()
      })
      root = null
    }
    container?.remove()
  })

  it("renders server aggregates, subscribes to allowed realtime resources, and supports server chip filtering", async () => {
    state.overview.mockResolvedValue({ data: makeOverview(), error: null })
    const filteredOverdue: DashboardTasksResult = {
      kind: "overdue",
      generated_at: "2026-11-16T10:01:00Z",
      time_zone: "Africa/Cairo",
      authorization_revision: 7,
      overdue: {
        state: "ready",
        total: 4,
        page: 1,
        limit: 8,
        chips: [
          { key: "__all__", count: 11 },
          { key: "call", count: 4 },
        ],
        items: [],
      },
      recent_tasks: null,
    }
    state.tasks.mockResolvedValue({ data: filteredOverdue, error: null })

    await renderDashboard()

    expect(container.textContent).toContain("Contacts & Companies")
    expect(container.textContent).toContain("155") // 120 + 35
    expect(container.textContent).toContain("Voicemail")
    expect(container.textContent).toContain("Sara Ali")
    expect(container.querySelector('[aria-label="Select Call VIP Lead"]')).toBeTruthy()
    expect(container.textContent).toContain("Page 1 of 2")
    expect(state.realtimeResources).toEqual(["contacts", "companies", "deals", "tasks", "tickets", "calls"])

    // Clicking the "Call" overdue chip triggers server /dashboard/tasks?kind=overdue&task_type=call
    const callChip = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Call") && b.textContent?.includes("4")
    )
    expect(callChip).toBeTruthy()
    await act(async () => {
      callChip!.click()
    })
    expect(state.tasks).toHaveBeenCalledWith(
      "ws-1",
      expect.objectContaining({ kind: "overdue", task_type: "call", page: 1, limit: 8 })
    )

    // Realtime notification triggers refetch
    expect(state.overview).toHaveBeenCalledTimes(1)
    await act(async () => {
      state.realtimeOnChange?.()
    })
    expect(state.overview).toHaveBeenCalledTimes(2)
  })

  it("never renders zeroes on initial server failure and allows retry", async () => {
    state.overview
      .mockResolvedValueOnce({ data: null, error: { message: "Server unavailable", status: 500 } })
      .mockResolvedValueOnce({ data: makeOverview(), error: null })

    await renderDashboard()

    expect(container.textContent).toContain("Dashboard Error")
    expect(container.textContent).toContain("Server unavailable")
    expect(container.textContent).not.toContain("Contacts & Companies")

    const retryBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Try again")
    )
    expect(retryBtn).toBeTruthy()
    await act(async () => {
      retryBtn!.click()
    })

    expect(container.textContent).toContain("Contacts & Companies")
    expect(container.textContent).toContain("155")
  })

  it("hides forbidden sections without revealing zeroes and hides disallowed quick actions", async () => {
    state.canCreateContacts = false
    state.canCreateDeals = false
    state.canCreateTasks = false

    const partial = makeOverview()
    partial.meta.subscribed_resources = ["companies"]
    partial.cards.contacts = { state: "forbidden", total: null, duplicated_numbers: null, new_in_period: null, trend: null }
    partial.cards.deals = { state: "forbidden", total: null, trend: null, stages: [] }
    partial.charts.pipeline = {
      state: "forbidden",
      range: partial.meta.range,
      active_total: null,
      active_stages: [],
      closed_won_stages: [],
      closed_lost_stages: [],
      closed_won_total: null,
      closed_lost_total: null,
    }
    state.overview.mockResolvedValue({ data: partial, error: null })

    await renderDashboard()

    expect(container.textContent).toContain("Restricted access")
    expect(container.textContent).toContain("35") // companies total still visible
    expect(container.textContent).not.toContain("Add Contact")
    expect(container.textContent).not.toContain("New Deal")
    expect(container.textContent).not.toContain("New Task")
    expect(state.realtimeResources).toEqual(["companies"])
  })

  it("passes task.version on completion and refreshes on 409 conflict", async () => {
    state.overview.mockResolvedValue({ data: makeOverview(), error: null })
    state.complete.mockResolvedValue({
      data: null,
      error: { message: "Task modified elsewhere", status: 409, code: "version_conflict" },
    })

    await renderDashboard()

    const actionTrigger = container.querySelector('button[aria-label="Task actions"]') as HTMLButtonElement | null
    expect(actionTrigger).toBeTruthy()
    await act(async () => {
      actionTrigger!.click()
    })

    const completeBtn = Array.from(document.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Mark Complete")
    )
    expect(completeBtn).toBeTruthy()
    await act(async () => {
      completeBtn!.click()
    })

    expect(state.complete).toHaveBeenCalledWith("task-ov-1", "ws-1", "v1")
    expect(state.toastError).toHaveBeenCalled()
    expect(state.overview).toHaveBeenCalledTimes(2)
  })

  it("clears previous workspace data immediately on workspace switch and ignores stale responses", async () => {
    let resolveWs1!: (v: { data: DashboardOverview; error: null }) => void
    const ws1Promise = new Promise<{ data: DashboardOverview; error: null }>((r) => {
      resolveWs1 = r
    })
    const ws2Overview = makeOverview()
    ws2Overview.cards.contacts = {
      state: "ready",
      total: 7,
      duplicated_numbers: 0,
      new_in_period: 7,
      trend: null,
    }
    ws2Overview.cards.companies = { state: "ready", total: 3 }

    state.overview
      .mockImplementationOnce(() => ws1Promise)
      .mockResolvedValueOnce({ data: ws2Overview, error: null })

    await renderDashboard()

    // Switch workspace before ws-1 resolves -> ws-2 loads and renders 10
    state.workspaceId = "ws-2"
    await act(async () => {
      root!.render(
        <SettingsLanguageProvider scoped={false}>
          <DashboardView />
        </SettingsLanguageProvider>
      )
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(container.textContent).toContain("10") // 7 + 3 from ws-2
    expect(container.textContent).not.toContain("155")

    // Stale ws-1 response resolves later -> must NOT overwrite ws-2
    await act(async () => {
      resolveWs1({ data: makeOverview(), error: null })
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(container.textContent).toContain("10")
    expect(container.textContent).not.toContain("155")

    // Switching to ws-3 while ws-3 is pending clears ws-2's "10" immediately
    state.workspaceId = "ws-3"
    state.overview.mockImplementationOnce(() => new Promise(() => {}))
    await act(async () => {
      root!.render(
        <SettingsLanguageProvider scoped={false}>
          <DashboardView />
        </SettingsLanguageProvider>
      )
    })
    expect(container.textContent).not.toContain("10")
  })

  it("renders full Arabic RTL layout with Latin digits and localized widgets", async () => {
    state.language = "ar"
    state.overview.mockResolvedValue({ data: makeOverview(), error: null })

    await renderDashboard()

    const rootEl = container.querySelector('[lang="ar"][dir="rtl"]')
    expect(rootEl).toBeTruthy()
    expect(container.textContent).toContain("مرحبًا، Omar")
    expect(container.textContent).toContain("جهات الاتصال والشركات")
    expect(container.textContent).toContain("مسار الصفقات")
    expect(container.textContent).toContain("المهام المفتوحة")
    expect(container.textContent).toContain("نتائج المكالمات")
    expect(container.textContent).toContain("المهام المتأخرة")
    expect(container.textContent).toContain("المهام الأخيرة والقادمة")
    expect(container.textContent).toContain("بدون موعد")
    expect(container.textContent).toContain("جديد")
    expect(container.textContent).toContain("155") // Latin digits preserved
  })

  it("clears loaded dashboard data, overrides, and realtime subscription when access is revoked on refetch", async () => {
    const filteredOverdue: DashboardTasksResult = {
      kind: "overdue",
      generated_at: "2026-11-16T10:01:00Z",
      time_zone: "Africa/Cairo",
      authorization_revision: 7,
      overdue: {
        state: "ready",
        total: 1,
        page: 1,
        limit: 8,
        chips: [
          { key: "__all__", count: 11 },
          { key: "call", count: 1 },
        ],
        items: [
          {
            id: "task-ov-filtered",
            version: "v1",
            title: "Filtered Call Task",
            task_type: "call",
            priority: "high",
            due_date: "2026-11-10",
            due_at: "2026-11-10T10:00:00Z",
            days_overdue: 6,
            owner_id: "m-1",
            can_edit: true,
            contact: { id: "c-2", name: "Nadia Hassan", phone: "+201001113333" },
            stage: null,
          },
        ],
      },
      recent_tasks: null,
    }

    state.overview
      .mockResolvedValueOnce({ data: makeOverview(), error: null })
      .mockResolvedValueOnce({
        data: null,
        error: { message: "Workspace access denied.", status: 403, code: "workspace_forbidden" },
      })
    state.tasks
      .mockResolvedValueOnce({ data: filteredOverdue, error: null })
      .mockResolvedValueOnce({
        data: null,
        error: { message: "Workspace access denied.", status: 403, code: "workspace_forbidden" },
      })

    await renderDashboard()

    expect(container.textContent).toContain("155")
    expect(container.textContent).toContain("Sara Ali")
    expect(state.realtimeResources.length).toBeGreaterThan(0)

    // Activate an overdue override first to prove overrides are also cleared
    const callChip = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Call") && b.textContent?.includes("4")
    )
    expect(callChip).toBeTruthy()
    await act(async () => {
      callChip!.click()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(container.textContent).toContain("Nadia Hassan")
    expect(container.textContent).not.toContain("Sara Ali")

    // Trigger realtime refetch after workspace membership is revoked -> 403
    await act(async () => {
      state.realtimeOnChange?.()
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(container.textContent).toContain("Dashboard Error")
    expect(container.textContent).toContain("Try again")
    expect(container.textContent).not.toContain("155")
    expect(container.textContent).not.toContain("Contacts & Companies")
    expect(container.textContent).not.toContain("Sara Ali")
    expect(container.textContent).not.toContain("Follow up proposal")
    expect(container.textContent).not.toContain("Nadia Hassan")
    expect(container.textContent).not.toContain("Add Contact")
    expect(state.realtimeResources).toEqual([])
    expect(state.realtimeOnChange).toBeNull()
  })

  it("clears dashboard data immediately when workspace access is revoked on a table override", async () => {
    state.overview.mockResolvedValueOnce({ data: makeOverview(), error: null })
    state.tasks.mockResolvedValueOnce({
      data: null,
      error: { message: "Workspace access denied.", status: 403, code: "workspace_forbidden" },
    })

    await renderDashboard()

    expect(container.textContent).toContain("155")
    expect(container.textContent).toContain("Sara Ali")

    const callChip = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Call") && b.textContent?.includes("4")
    )
    expect(callChip).toBeTruthy()
    await act(async () => {
      callChip!.click()
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(container.textContent).toContain("Dashboard Error")
    expect(container.textContent).not.toContain("155")
    expect(container.textContent).not.toContain("Sara Ali")
    expect(container.textContent).not.toContain("Contacts & Companies")
    expect(state.realtimeResources).toEqual([])
  })

  it("resets only forbidden chart filter and keeps authorized contacts when deals permission is revoked before Retry", async () => {
    const contactsOnlyOverview = makeOverview({
      meta: {
        generated_at: "2026-11-16T10:05:00Z",
        time_zone: "Africa/Cairo",
        range: {
          preset: "all_time",
          from_date: null,
          to_date: null,
          previous_from_date: null,
          previous_to_date: null,
        },
        authorization_revision: 8,
        subscribed_resources: ["contacts", "companies", "tasks", "tickets", "calls"],
      },
    })
    contactsOnlyOverview.cards.deals = { state: "forbidden", total: null, trend: null, stages: [] }
    contactsOnlyOverview.charts.pipeline = {
      state: "forbidden",
      range: contactsOnlyOverview.meta.range,
      active_total: null,
      active_stages: [],
      closed_won_stages: [],
      closed_lost_stages: [],
      closed_won_total: null,
      closed_lost_total: null,
    }

    const last7Range = {
      preset: "last_7" as const,
      from_date: "2026-11-10",
      to_date: "2026-11-16",
      previous_from_date: "2026-11-03",
      previous_to_date: "2026-11-09",
    }

    const filteredPipeline: DashboardChartResult = {
      chart: "pipeline",
      generated_at: "2026-11-16T10:01:00Z",
      time_zone: "Africa/Cairo",
      range: last7Range,
      authorization_revision: 7,
      pipeline: {
        state: "ready",
        range: last7Range,
        active_total: 4,
        active_stages: [
          {
            stage_id: "st-1",
            pipeline_id: "pl-1",
            pipeline_name: "Sales",
            code: "new",
            name: "New",
            category: "open",
            order: 1,
            count: 4,
          },
        ],
        closed_won_stages: [],
        closed_lost_stages: [],
        closed_won_total: 0,
        closed_lost_total: 0,
      },
      chart_slices: null,
    }

    let resolveRetryOverview!: (v: { data: DashboardOverview; error: null }) => void
    const deferredRetryOverview = new Promise<{ data: DashboardOverview; error: null }>((r) => {
      resolveRetryOverview = r
    })

    state.overview
      .mockResolvedValueOnce({ data: makeOverview(), error: null })
      .mockResolvedValueOnce({ data: null, error: { message: "Temporary error", status: 500 } })
      .mockImplementationOnce(() => deferredRetryOverview)
      .mockResolvedValueOnce({ data: contactsOnlyOverview, error: null })
      .mockResolvedValueOnce({ data: contactsOnlyOverview, error: null })

    state.chart
      .mockResolvedValueOnce({ data: filteredPipeline, error: null })
      .mockResolvedValueOnce({ data: filteredPipeline, error: null })
      .mockResolvedValueOnce({
        data: null,
        error: { message: "This action is not permitted.", status: 403, code: "permission_denied" },
      })

    await renderDashboard()

    // Select an independent range filter on Deals Pipeline chart
    const dealsTrigger = container.querySelector(
      '[aria-label="Deals Pipeline date range"]'
    ) as HTMLElement | null
    expect(dealsTrigger).toBeTruthy()
    await act(async () => {
      dealsTrigger!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 }))
      dealsTrigger!.click()
    })
    const last7Option = Array.from(document.querySelectorAll('[role="option"]')).find((el) =>
      el.textContent?.includes("Last 7 Days")
    ) as HTMLElement | undefined
    expect(last7Option).toBeTruthy()
    await act(async () => {
      last7Option!.click()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(state.chart).toHaveBeenCalledTimes(1)

    // Transient 500 surfaces Retry banner while local deals filter remains active
    await act(async () => {
      state.realtimeOnChange?.()
      await Promise.resolve()
      await Promise.resolve()
    })
    const retryBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Retry"
    )
    expect(retryBtn).toBeTruthy()

    // Click Retry after deals permission was revoked:
    // pipeline /charts/pipeline resolves FIRST with 403 permission_denied while overview is still pending
    await act(async () => {
      retryBtn!.click()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(state.chart).toHaveBeenCalledTimes(3)

    // Now delayed authorized overview resolves: Contacts remain visible, Deals shows Restricted access
    await act(async () => {
      resolveRetryOverview({ data: contactsOnlyOverview, error: null })
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(container.textContent).not.toContain("Dashboard Error")
    expect(container.textContent).toContain("Contacts & Companies")
    expect(container.textContent).toContain("155")
    expect(container.textContent).toContain("Restricted access")
    expect(state.realtimeResources).toEqual(["contacts", "companies", "tasks", "tickets", "calls"])

    // Future refreshes must NOT re-request the forbidden deals chart filter because it was reset
    await act(async () => {
      state.realtimeOnChange?.()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(state.chart).toHaveBeenCalledTimes(3)
  })

  it("blocks all deals sections immediately on 403 chart denial even when subsequent overview refreshes fail with 500", async () => {
    state.overview
      .mockResolvedValueOnce({ data: makeOverview(), error: null })
      .mockResolvedValueOnce({ data: null, error: { message: "Server unavailable", status: 500 } })
      .mockResolvedValueOnce({ data: null, error: { message: "Still failing", status: 500 } })
      .mockResolvedValueOnce({ data: makeOverview(), error: null })

    state.chart.mockResolvedValueOnce({
      data: null,
      error: { message: "This action is not permitted.", status: 403, code: "permission_denied" },
    })

    await renderDashboard()

    expect(container.textContent).toContain("155")
    expect(container.textContent).toContain("42")
    expect(container.textContent).toContain("View Pipeline")

    // User triggers Deals Pipeline chart override -> returns 403 -> auto-refetch of overview fails with 500
    const dealsTrigger = container.querySelector(
      '[aria-label="Deals Pipeline date range"]'
    ) as HTMLElement | null
    expect(dealsTrigger).toBeTruthy()
    await act(async () => {
      dealsTrigger!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 }))
      dealsTrigger!.click()
    })
    const last7Option = Array.from(document.querySelectorAll('[role="option"]')).find((el) =>
      el.textContent?.includes("Last 7 Days")
    ) as HTMLElement | undefined
    expect(last7Option).toBeTruthy()
    await act(async () => {
      last7Option!.click()
      await Promise.resolve()
      await Promise.resolve()
      await Promise.resolve()
    })

    // Both Deals KPI card and Deals Pipeline chart must be locally blocked (no stale 42 or 27),
    // while allowed Contacts remain visible alongside the overview 500 banner.
    expect(container.textContent).toContain("Contacts & Companies")
    expect(container.textContent).toContain("155")
    expect(container.textContent).toContain("Restricted access")
    expect(container.textContent).toContain("Server unavailable")
    expect(container.textContent).not.toContain("42")
    expect(container.textContent).not.toContain("View Pipeline")
    expect(container.querySelector('[aria-label="Deals Pipeline date range"]')).toBeNull()
    expect(state.realtimeResources).toEqual(["contacts", "companies", "tasks", "tickets", "calls"])

    // A second failing 500 overview retry must keep the local Deals block intact
    const retryAfterFirst500 = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Retry"
    )
    expect(retryAfterFirst500).toBeTruthy()
    await act(async () => {
      retryAfterFirst500!.click()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(container.textContent).toContain("Still failing")
    expect(container.textContent).toContain("Restricted access")
    expect(container.textContent).not.toContain("42")
    expect(container.textContent).not.toContain("View Pipeline")

    // Only a newer authorized overview success lifts the local block
    const retryBeforeSuccess = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Retry"
    )
    expect(retryBeforeSuccess).toBeTruthy()
    await act(async () => {
      retryBeforeSuccess!.click()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(container.textContent).toContain("42")
    expect(container.textContent).toContain("View Pipeline")
    expect(container.textContent).not.toContain("Restricted access")
    expect(state.chart).toHaveBeenCalledTimes(1)
  })

  it("never lets an in-flight pre-denial overview lift a 403 block and schedules a fresh post-denial overview read", async () => {
    const contactsOnlyOverview = makeOverview({
      meta: {
        generated_at: "2026-11-16T10:10:00Z",
        time_zone: "Africa/Cairo",
        range: {
          preset: "all_time",
          from_date: null,
          to_date: null,
          previous_from_date: null,
          previous_to_date: null,
        },
        authorization_revision: 8,
        subscribed_resources: ["contacts", "companies", "tasks", "tickets", "calls"],
      },
    })
    contactsOnlyOverview.cards.deals = { state: "forbidden", total: null, trend: null, stages: [] }
    contactsOnlyOverview.charts.pipeline = {
      state: "forbidden",
      range: contactsOnlyOverview.meta.range,
      active_total: null,
      active_stages: [],
      closed_won_stages: [],
      closed_lost_stages: [],
      closed_won_total: null,
      closed_lost_total: null,
    }

    let resolveStaleInFlight!: (v: { data: DashboardOverview; error: null }) => void
    const staleInFlightOverview = new Promise<{ data: DashboardOverview; error: null }>((r) => {
      resolveStaleInFlight = r
    })

    let resolvePostDenial500!: (v: {
      data: null
      error: { message: string; status: number }
    }) => void
    const postDenialOverview500 = new Promise<{
      data: null
      error: { message: string; status: number }
    }>((r) => {
      resolvePostDenial500 = r
    })

    state.overview
      .mockResolvedValueOnce({ data: makeOverview(), error: null })
      .mockImplementationOnce(() => staleInFlightOverview)
      .mockImplementationOnce(() => postDenialOverview500)
      .mockResolvedValueOnce({ data: contactsOnlyOverview, error: null })
      .mockResolvedValueOnce({ data: makeOverview(), error: null })

    state.chart.mockResolvedValueOnce({
      data: null,
      error: { message: "This action is not permitted.", status: 403, code: "permission_denied" },
    })

    // 1. Initial successful overview with full permissions
    await renderDashboard()
    expect(state.overview).toHaveBeenCalledTimes(1)
    expect(container.textContent).toContain("155")
    expect(container.textContent).toContain("42")
    expect(container.textContent).toContain("View Pipeline")
    expect(state.realtimeResources).toContain("deals")

    // 2. Start a deferred overview request BEFORE deals permission is revoked
    await act(async () => {
      state.realtimeOnChange?.()
    })
    expect(state.overview).toHaveBeenCalledTimes(2)

    // 3. Deals chart returns 403 while deferred overview #2 is still in flight
    const dealsTrigger = container.querySelector(
      '[aria-label="Deals Pipeline date range"]'
    ) as HTMLElement | null
    expect(dealsTrigger).toBeTruthy()
    await act(async () => {
      dealsTrigger!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 }))
      dealsTrigger!.click()
    })
    const last7Option = Array.from(document.querySelectorAll('[role="option"]')).find((el) =>
      el.textContent?.includes("Last 7 Days")
    ) as HTMLElement | undefined
    expect(last7Option).toBeTruthy()
    await act(async () => {
      last7Option!.click()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(state.chart).toHaveBeenCalledTimes(1)

    // Deals sections disappear immediately; Contacts stay intact; overview #2 stays in flight
    expect(container.textContent).toContain("Contacts & Companies")
    expect(container.textContent).toContain("155")
    expect(container.textContent).toContain("Restricted access")
    expect(container.textContent).not.toContain("42")
    expect(container.textContent).not.toContain("View Pipeline")
    expect(state.realtimeResources).toEqual(["contacts", "companies", "tasks", "tickets", "calls"])
    expect(state.overview).toHaveBeenCalledTimes(2)

    // 4. Stale in-flight overview #2 resolves with old permissions (deals: ready, 42, deals subscription)
    await act(async () => {
      resolveStaleInFlight({ data: makeOverview(), error: null })
      await Promise.resolve()
      await Promise.resolve()
    })

    // Must NOT lift local Deals block, and must immediately start post-denial overview #3
    expect(state.overview).toHaveBeenCalledTimes(3)
    expect(container.textContent).toContain("155")
    expect(container.textContent).toContain("Restricted access")
    expect(container.textContent).not.toContain("42")
    expect(container.textContent).not.toContain("View Pipeline")
    expect(state.realtimeResources).toEqual(["contacts", "companies", "tasks", "tickets", "calls"])

    // 5. Post-denial overview #3 fails with 500 -> block stays intact, no retry loop
    await act(async () => {
      resolvePostDenial500({ data: null, error: { message: "Post-denial failure", status: 500 } })
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(state.overview).toHaveBeenCalledTimes(3)
    expect(state.chart).toHaveBeenCalledTimes(1)
    expect(container.textContent).toContain("Post-denial failure")
    expect(container.textContent).toContain("155")
    expect(container.textContent).toContain("Restricted access")
    expect(container.textContent).not.toContain("42")
    expect(container.textContent).not.toContain("View Pipeline")

    // 6. Newer read #4 confirms Deals is forbidden -> stays Restricted access (no error banner, no loop)
    const retryAfter500 = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Retry"
    )
    expect(retryAfter500).toBeTruthy()
    await act(async () => {
      retryAfter500!.click()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(state.overview).toHaveBeenCalledTimes(4)
    expect(state.chart).toHaveBeenCalledTimes(1)
    expect(container.textContent).not.toContain("Post-denial failure")
    expect(container.textContent).toContain("155")
    expect(container.textContent).toContain("Restricted access")
    expect(container.textContent).not.toContain("42")
    expect(container.textContent).not.toContain("View Pipeline")

    // 7. Newer read #5 confirms Deals permission restored -> data and subscription return cleanly with no loop
    await act(async () => {
      state.realtimeOnChange?.()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(state.overview).toHaveBeenCalledTimes(5)
    expect(state.chart).toHaveBeenCalledTimes(1)
    expect(container.textContent).toContain("42")
    expect(container.textContent).toContain("View Pipeline")
    expect(container.textContent).not.toContain("Restricted access")
    expect(state.realtimeResources).toContain("deals")
  })

  it("renders cached overview immediately on remount while revalidating in background, without leaking across workspaces", async () => {
    const initial = makeOverview()
    let resolveSecond: ((value: { data: DashboardOverview; error: null }) => void) | null = null
    state.overview
      .mockResolvedValueOnce({ data: initial, error: null })
      .mockImplementationOnce(
        () =>
          new Promise<{ data: DashboardOverview; error: null }>((resolve) => {
            resolveSecond = resolve
          })
      )
      .mockImplementationOnce(() => new Promise(() => {}))

    // 1. First visit populates memory cache
    await renderDashboard()
    expect(container.textContent).toContain("120")

    // 2. Unmount (simulate navigating away) and remount in the same workspace
    await act(async () => {
      root!.unmount()
    })
    root = null
    await renderDashboard()

    // Cached data renders immediately without waiting for the second request
    expect(container.textContent).toContain("120")
    expect(state.overview).toHaveBeenCalledTimes(2)

    // Background revalidation updates the rendered count once resolved
    const refreshed = makeOverview({
      cards: {
        ...initial.cards,
        contacts: {
          ...initial.cards.contacts,
          state: "ready",
          total: 199,
          duplicated_numbers: 5,
          new_in_period: 199,
          trend: null,
        },
      },
    })
    await act(async () => {
      resolveSecond?.({ data: refreshed, error: null })
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(container.textContent).toContain("199")

    // 3. Switching to another workspace must never show ws-1 cached data
    await act(async () => {
      root!.unmount()
    })
    root = null
    state.workspaceId = "ws-2"
    await renderDashboard()
    expect(container.textContent).not.toContain("199")
  })
})
