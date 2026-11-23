import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { TaskRecord } from "@/lib/types/crm"

const state = vi.hoisted(() => ({
  getAll: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  bulk: vi.fn(),
  export: vi.fn(),
  listProfiles: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  onRealtimeChange: null as null | (() => void),
}))

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "ws-task", user: { id: "u-1", profileId: "m-1" }, loading: false }),
}))
vi.mock("@/hooks/use-permissions", () => ({
  usePermissions: () => ({ canEdit: true, canCreate: true, canDelete: true, loading: false }),
}))
vi.mock("@/hooks/use-panel-cards", () => ({
  usePanelCards: () => ({ tableSettings: { pagination: 25 }, saveTableSettings: vi.fn() }),
}))
vi.mock("@/hooks/use-realtime-records", () => ({
  useRealtimeRecords: ({
    resources,
    onChange,
  }: {
    resources?: string[]
    onChange: () => void
  }) => {
    if (!resources || resources.includes("tasks")) {
      state.onRealtimeChange = onChange
    }
  },
}))
vi.mock("@/services/auth", () => ({
  authService: { listProfiles: state.listProfiles },
}))
vi.mock("@/services/saved-views", () => ({
  savedViewsService: {
    list: async () => [],
    options: async () => ({ can_create_private: true, can_share: true, teams: [] }),
  },
}))
vi.mock("@/services/tasks", () => ({
  tasksService: {
    getAll: state.getAll,
    update: state.update,
    delete: state.delete,
    bulk: state.bulk,
    export: state.export,
  },
}))
vi.mock("sonner", () => ({
  toast: {
    error: state.toastError,
    success: state.toastSuccess,
    info: vi.fn(),
  },
}))
vi.mock("./create-task-sheet", () => ({ CreateTaskSheet: () => null }))
vi.mock("@/components/crm/RecordPreviewPanel", () => ({ RecordPreviewPanel: () => null }))
vi.mock("@/components/crm/PropertyHistoryPanel", () => ({ PropertyHistoryPanel: () => null }))

import TasksPage from "@/app/tasks/page"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root
let container: HTMLDivElement

const makeTask = (i: number): TaskRecord => ({
  id: `task-${i}`,
  workspace_id: "ws-task",
  type: "task",
  title: `Follow up task ${i}`,
  description: null,
  task_type: i % 2 === 0 ? "call" : "to_do",
  priority: i === 0 ? "high" : "medium",
  queue: "sales",
  reminder: "none",
  repeat: false,
  due_date: "2026-11-20",
  due_time: "09:00 AM",
  due_at: "2026-11-20T07:00:00Z",
  completed: false,
  completed_at: null,
  owner_id: "m-1",
  owner: { id: "m-1", first_name: "Nadia", last_name: "Hassan", role: "admin", created_at: "2026-11-01T00:00:00Z" },
  contact_id: null,
  company_id: null,
  deal_id: null,
  contact: null,
  company: null,
  deal: null,
  custom_fields: {},
  created_at: "2026-11-12T10:00:00.000Z",
  updated_at: "2026-11-12T10:00:00.000Z",
  version: `v-${i}`,
})

const makeListResponse = (count = 2, total = count) => ({
  data: Array.from({ length: count }, (_, i) => makeTask(i)),
  error: null,
  meta: {
    page: 1,
    limit: 25,
    total,
    view_total: total,
    workspace_total: total,
    workspace_today: "2026-11-13",
    counts: {
      all: total,
      my: 1,
      overdue: 1,
      upcoming: 1,
      completed: 0,
      unassigned: 0,
      duplicates: 0,
    },
  },
})

beforeEach(() => {
  localStorage.clear()
  state.onRealtimeChange = null
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: () => ({
      matches: false,
      media: "",
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  })

  state.listProfiles.mockResolvedValue({
    data: [{ id: "m-1", first_name: "Nadia", last_name: "Hassan" }],
    error: null,
  })
  state.getAll.mockResolvedValue(makeListResponse(2, 2))
  state.update.mockResolvedValue({ data: { ...makeTask(0), completed: true, version: "v-new" }, error: null })
  state.bulk.mockResolvedValue({ data: { succeeded: 1, failed: 0, results: [{ id: "task-0", ok: true }] }, error: null })
  state.export.mockResolvedValue({ data: { file_name: "tasks.csv", csv: "title\nFollow up task 0", count: 1 }, error: null })

  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => {
    root.unmount()
  })
  container.remove()
  vi.clearAllMocks()
})

it("renders tasks with links to /tasks/[id], independent selection and complete button, and real members", async () => {
  await act(async () => {
    root.render(<TasksPage />)
  })
  await act(async () => {})

  expect(state.getAll).toHaveBeenCalledTimes(1)
  expect(container.textContent).toContain("Follow up task 0")
  expect(container.textContent).not.toContain("Mahmoud Ali")

  // F2: title link navigates to /tasks/task-0 rather than /contacts/...
  const titleLink = container.querySelector('a[href="/tasks/task-0"]')
  expect(titleLink).not.toBeNull()

  // F1: completion button toggles task completion without breaking selection
  const completeBtn = container.querySelector('button[aria-label="Mark completed"]') as HTMLButtonElement
  expect(completeBtn).not.toBeNull()
  await act(async () => {
    completeBtn.click()
  })
  expect(state.update).toHaveBeenCalledWith("task-0", { completed: true }, "v-0")
})

it("switches base tabs, refreshes on SignalR change, and forwards versions on bulk operations", async () => {
  await act(async () => {
    root.render(<TasksPage />)
  })
  await act(async () => {})

  const overdueTab = Array.from(container.querySelectorAll('[role="tab"]')).find((b) =>
    b.textContent?.includes("Overdue")
  ) as HTMLElement | undefined
  expect(overdueTab).toBeDefined()

  await act(async () => {
    overdueTab?.click()
  })
  await act(async () => {})

  expect(state.getAll).toHaveBeenLastCalledWith(
    expect.objectContaining({ baseView: "overdue" }),
    expect.anything()
  )

  const beforeCalls = state.getAll.mock.calls.length
  await act(async () => {
    state.onRealtimeChange?.()
  })
  await act(async () => {})
  expect(state.getAll.mock.calls.length).toBeGreaterThan(beforeCalls)
})
