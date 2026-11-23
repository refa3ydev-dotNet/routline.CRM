import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { TaskRecord } from "@/lib/types/crm"

const state = vi.hoisted(() => ({
  language: "en" as "en" | "ar",
  getAll: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  bulk: vi.fn(),
  export: vi.fn(),
  listProfiles: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "ws-tasks", user: { id: "user-1", profileId: "m-1" }, loading: false }),
}))
vi.mock("@/hooks/use-permissions", () => ({
  usePermissions: () => ({ canEdit: true, canCreate: true, canDelete: true, loading: false }),
}))
vi.mock("@/hooks/use-panel-cards", () => ({
  usePanelCards: () => ({ tableSettings: { pagination: 25 }, saveTableSettings: vi.fn() }),
}))
vi.mock("@/hooks/use-realtime-records", () => ({ useRealtimeRecords: () => {} }))
vi.mock("@/services/personal-profile", () => ({
  personalProfileService: { get: async () => ({ language: state.language }) },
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

import TasksPage from "./page"
import { SettingsLanguageProvider } from "@/components/settings/SettingsLanguageProvider"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

const sampleTasks: TaskRecord[] = [
  {
    id: "task-ar-1",
    workspace_id: "ws-tasks",
    type: "task",
    title: "متابعة عرض السعر",
    description: "تفاصيل العرض",
    task_type: "to_do",
    priority: "high",
    queue: "sales",
    reminder: "none",
    repeat: false,
    due_date: "2026-11-25",
    due_time: "10:00 AM",
    due_at: "2026-11-25T08:00:00Z",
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
    created_at: "2026-11-10T10:00:00.000Z",
    updated_at: "2026-11-10T10:00:00.000Z",
    version: "v1",
  },
]

beforeEach(() => {
  localStorage.clear()
  state.language = "en"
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
  state.getAll.mockResolvedValue({
    data: sampleTasks,
    error: null,
    meta: {
      page: 1,
      limit: 25,
      total: 1,
      view_total: 1,
      workspace_total: 1,
      workspace_today: "2026-11-13",
      counts: { all: 1, my: 1, overdue: 0, upcoming: 1, completed: 0, unassigned: 0, duplicates: 0 },
    },
  })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  vi.clearAllMocks()
})

async function renderTasksPage(language: "en" | "ar") {
  state.language = language
  const host = document.createElement("div")
  document.body.append(host)
  const root = createRoot(host)
  dispose = async () => {
    await act(async () => root.unmount())
    host.remove()
  }
  await act(async () => {
    root.render(
      <SettingsLanguageProvider scoped={false}>
        <TasksPage />
      </SettingsLanguageProvider>
    )
  })
  await act(async () => {})
  return host
}

describe("TasksPage localization", () => {
  it("renders full Arabic RTL labels, tabs, priority/queue badges, and Latin numerals", async () => {
    const host = await renderTasksPage("ar")
    const rootEl = host.querySelector("[dir]")
    expect(rootEl?.getAttribute("dir")).toBe("rtl")
    expect(rootEl?.getAttribute("lang")).toBe("ar")

    const text = host.textContent || ""
    expect(text).toContain("المهام")
    expect(text).toContain("إنشاء مهمة")
    expect(text).toContain("كل المهام")
    expect(text).toContain("مهامي")
    expect(text).toContain("متأخرة")
    expect(text).toContain("القادمة")
    expect(text).toContain("مكتملة")
    expect(text).toContain("العنوان")
    expect(text).toContain("للتنفيذ")
    expect(text).toContain("عالية")
    expect(text).toContain("المبيعات")
    expect(text).not.toMatch(/[٠-٩]/)
  })

  it("renders English LTR labels when language is en", async () => {
    const host = await renderTasksPage("en")
    const rootEl = host.querySelector("[dir]")
    expect(rootEl?.getAttribute("dir")).toBe("ltr")
    const text = host.textContent || ""
    expect(text).toContain("Tasks")
    expect(text).toContain("Create task")
    expect(text).toContain("All tasks")
  })
})
