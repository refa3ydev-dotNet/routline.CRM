import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Contact } from "@/lib/types/crm"
import { toast } from "sonner"

const state = vi.hoisted(() => ({
  rows: [
    {
      id: "c1",
      first_name: "Amina",
      last_name: "Nour",
      email: "dup@example.com",
      lifecycle_stage: "lead",
      version: "AAAAAAAAAAM=",
      created_at: "2026-10-30T00:00:00Z",
      updated_at: "2026-10-30T00:00:00Z",
    },
    {
      id: "c2",
      first_name: "Bilal",
      last_name: "Haddad",
      email: "dup@example.com",
      lifecycle_stage: "lead",
      version: "AAAAAAAAAAQ=",
      created_at: "2026-10-29T00:00:00Z",
      updated_at: "2026-10-29T00:00:00Z",
    },
  ] as unknown as Contact[],
  query: vi.fn(),
  board: vi.fn(),
  bulk: vi.fn(),
  exportCsv: vi.fn(),
  update: vi.fn(),
  savedViewsList: vi.fn(),
  savedViewsOptions: vi.fn(),
  tableProps: null as null | {
    selectedIds: Set<string>
    toggleOne: (id: string) => void
    footerToolbar?: React.ReactNode
  },
  boardProps: null as null | {
    onDragEnd?: (result: { active: string; over: string | null; overColumn?: string }) => Promise<void>
    onLoadMore?: (stageId: string) => Promise<void>
    boardColumns: Array<{ id: string; count?: number; nextPage?: number | null }>
  },
  filterBarProps: null as null | {
    onViewModeChange?: (mode: "table" | "board") => void
    onExportClick?: () => void
  },
  exportProps: null as null | {
    onExport: (format: "csv" | "xlsx" | "pdf", cols: string[], scope: "all" | "filtered" | "selected") => Promise<boolean>
  },
  bulkToolbarProps: null as null | {
    onDelete?: () => Promise<void>
    onAssignOwner?: (ownerId: string, ownerName: string) => Promise<void>
  },
}))

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }))
vi.mock("next/dynamic", async () => {
  const ReactModule = await import("react")
  return {
    default: (loader: () => Promise<Record<string, unknown>>) => {
      return function Dynamic(props: Record<string, unknown>) {
        const [loaded, setLoaded] = ReactModule.useState<React.ComponentType<Record<string, unknown>> | null>(null)
        ReactModule.useEffect(() => {
          let live = true
          loader().then((mod) => {
            const Comp = Object.values(mod).find((v) => typeof v === "function")
            if (live) setLoaded(() => Comp as React.ComponentType<Record<string, unknown>>)
          })
          return () => { live = false }
        }, [])
        const Component = loaded
        return Component ? <Component {...props} /> : null
      }
    },
  }
})
vi.mock("@/app/contacts/ContactsTableView", () => ({
  ContactsTableView: (props: {
    selectedIds: Set<string>
    toggleOne: (id: string) => void
    footerToolbar?: React.ReactNode
  }) => {
    state.tableProps = props
    return <div data-testid="table">{props.footerToolbar}</div>
  },
}))
vi.mock("@/app/contacts/ContactsBoardView", () => ({
  ContactsBoardView: (props: {
    onDragEnd?: (result: { active: string; over: string | null; overColumn?: string }) => Promise<void>
    onLoadMore?: (stageId: string) => Promise<void>
    boardColumns: Array<{ id: string; count?: number; nextPage?: number | null }>
  }) => {
    state.boardProps = props
    return <div data-testid="board" />
  },
}))
vi.mock("@/components/crm/ExportSlideOver", () => ({
  ExportSlideOver: (props: {
    onExport: (format: "csv" | "xlsx" | "pdf", cols: string[], scope: "all" | "filtered" | "selected") => Promise<boolean>
  }) => {
    state.exportProps = props
    return <div data-testid="export-slideover" />
  },
}))
vi.mock("@/components/crm/BulkActionToolbar", () => ({
  BulkActionToolbar: (props: {
    onDelete?: () => Promise<void>
    onAssignOwner?: (ownerId: string, ownerName: string) => Promise<void>
  }) => {
    state.bulkToolbarProps = props
    return <div data-testid="bulk-toolbar" />
  },
}))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "ws-1", user: { id: "u-1" }, loading: false }),
}))
vi.mock("@/hooks/use-permissions", () => ({ usePermissions: () => ({ canCreate: true, canEdit: true }) }))
vi.mock("@/hooks/use-properties", () => ({ useProperties: () => ({ properties: [] }) }))
vi.mock("@/hooks/use-lifecycle-stages", () => ({
  useLifecycleStages: () => ({
    stages: [
      { id: "lead", name: "Lead", color: "#3b82f6", order: 1 },
      { id: "customer", name: "Customer", color: "#10b981", order: 2 },
    ],
    error: null,
    loading: false,
  }),
}))
vi.mock("@/hooks/use-panel-cards", () => ({
  usePanelCards: () => ({ tableSettings: { pagination: 25 }, saveTableSettings: vi.fn() }),
}))
vi.mock("@/hooks/use-realtime-records", () => ({ useRealtimeRecords: () => {} }))
vi.mock("@/services/personal-profile", () => ({
  personalProfileService: { get: async () => ({ language: "en" }) },
}))
vi.mock("@/services/auth", () => ({ authService: { listProfiles: async () => ({ data: [] }) } }))
vi.mock("@/services/saved-views", () => ({
  savedViewsService: {
    list: (...args: unknown[]) => state.savedViewsList(...args),
    options: (...args: unknown[]) => state.savedViewsOptions(...args),
    get: vi.fn(),
  },
}))
vi.mock("@/services/contacts", () => ({
  contactsService: {
    query: (...args: unknown[]) => state.query(...args),
    board: (...args: unknown[]) => state.board(...args),
    bulk: (...args: unknown[]) => state.bulk(...args),
    export: (...args: unknown[]) => state.exportCsv(...args),
    update: (...args: unknown[]) => state.update(...args),
    filterMetadata: async () => ({
      fields: [{ key: "email", label: "Email", group: "Contact information", type: "text", operators: ["contains"], available: true, reason: null }],
      unavailable_groups: [],
      date_presets: ["today"],
      time_zone: "UTC",
    }),
  },
  getColumn: (id: string) => id,
  leadStatusParam: (v: string) => v,
}))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))
vi.mock("@/components/crm/CrmPageLayout", () => ({
  CrmPageLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CrmPageHeader: ({ children, title }: { children: React.ReactNode; title: string }) => <header><h1>{title}</h1>{children}</header>,
  CrmPageContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))
vi.mock("@/components/crm/CrmTabs", () => ({
  CrmTabs: ({ items }: { items: { id: string; label: string }[] }) => (
    <nav>{items.map((item) => <span key={item.id} data-tab={item.id}>{item.label}</span>)}</nav>
  ),
}))
vi.mock("@/components/crm/CrmFilterBar", () => ({
  CrmFilterBar: (props: { onViewModeChange?: (mode: "table" | "board") => void; onExportClick?: () => void }) => {
    state.filterBarProps = props
    return null
  },
}))

import ContactsPage from "./page"
import { SettingsLanguageProvider } from "@/components/settings/SettingsLanguageProvider"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

beforeEach(() => {
  localStorage.clear()
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }),
  })
  Object.defineProperty(window, "ResizeObserver", {
    configurable: true,
    value: class { observe() {} unobserve() {} disconnect() {} },
  })
  state.savedViewsList.mockResolvedValue([
    { id: "sv-1", workspace_id: "ws-1", resource: "contacts", name: "VIP Contacts", visibility: "workspace", owner_member_id: "m-1", team_id: null, position: 100, version: "v1", can_edit: true, can_delete: true },
  ])
  state.savedViewsOptions.mockResolvedValue({ can_create_private: true, can_share: true, teams: [] })
  state.query.mockResolvedValue({
    data: state.rows,
    error: null,
    meta: {
      page: 1, limit: 25, total: 2, filteredTotal: 2, workspaceVisibleTotal: 10,
      counts: { all: 10, mine: 5, unassigned: 2 },
      summary: { duplicate_emails: 2, without_lifecycle_stage: 1, unassigned: 2, total: 10 },
    },
  })
  state.board.mockResolvedValue({
    columns: [
      { stage_id: "lead", label: "Lead", color: "#3b82f6", count: 25, items: state.rows, next_page: 2 },
      { stage_id: "null", label: "Unassigned", color: "#94a3b8", count: 0, items: [], next_page: null },
    ],
    error: null,
    meta: {
      page: 1, limit: 20, total: 25, filteredTotal: 25, workspaceVisibleTotal: 25,
      counts: { all: 25, mine: 10, unassigned: 5 },
      summary: { duplicate_emails: 2, without_lifecycle_stage: 0, unassigned: 5, total: 25 },
    },
  })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  vi.clearAllMocks()
  state.tableProps = null
  state.boardProps = null
  state.filterBarProps = null
  state.exportProps = null
  state.bulkToolbarProps = null
  localStorage.clear()
})

async function renderPage() {
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => root.render(<SettingsLanguageProvider scoped={false}><ContactsPage /></SettingsLanguageProvider>))
  await vi.waitFor(() => expect(state.query).toHaveBeenCalled())
  await vi.waitFor(() => expect(state.tableProps).not.toBeNull())
  return container
}

describe("ContactsPage server closure integrations", () => {
  it("loads server saved views tabs and sends server summary param without page-only disclaimer", async () => {
    const container = await renderPage()
    await vi.waitFor(() => expect(container.querySelector('[data-tab="sv-1"]')?.textContent).toBe("VIP Contacts"))
    expect(state.savedViewsList).toHaveBeenCalledWith("contacts", expect.any(AbortSignal))

    const dupBtn = Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes("duplicates"))
    expect(dupBtn).toBeDefined()
    state.query.mockClear()
    await act(async () => { dupBtn!.click() })
    await vi.waitFor(() => expect(state.query).toHaveBeenCalled())
    expect(state.query.mock.calls.at(-1)?.[0]).toMatchObject({ summary: "duplicates" })
    expect(container.textContent).not.toContain("Showing only the rows loaded on this page")
  })

  it("uses server bulk endpoint and retains only failed IDs on partial failure", async () => {
    await renderPage()
    await act(async () => {
      state.tableProps!.toggleOne("c1")
      state.tableProps!.toggleOne("c2")
    })
    await vi.waitFor(() => expect(state.bulkToolbarProps).not.toBeNull())

    state.bulk.mockResolvedValue({
      data: {
        results: [
          { id: "c1", ok: true, code: null },
          { id: "c2", ok: false, code: "record_in_use" },
        ],
        succeeded: 1,
        failed: 1,
      },
      error: null,
    })

    await act(async () => { await state.bulkToolbarProps!.onDelete!() })
    expect(state.bulk).toHaveBeenCalledWith("delete", expect.arrayContaining([expect.objectContaining({ id: "c1" }), expect.objectContaining({ id: "c2" })]), "ws-1")
    expect([...state.tableProps!.selectedIds]).toEqual(["c2"])
    expect(toast.error).toHaveBeenCalled()
    expect(toast.success).toHaveBeenCalled()
  })

  it("uses server board, loads next stage page, and sends lifecycle_stage null with If-Match on drag to Unassigned", async () => {
    await renderPage()
    await act(async () => { state.filterBarProps!.onViewModeChange!("board") })
    await vi.waitFor(() => expect(state.board).toHaveBeenCalled())
    await vi.waitFor(() => expect(state.boardProps).not.toBeNull())
    expect(state.boardProps!.boardColumns.find((c) => c.id === "lead")?.count).toBe(25)

    // Load more in "lead" column narrows contactsService.query to lifecycle_stage in ["lead"] page 2
    state.query.mockClear()
    await act(async () => { await state.boardProps!.onLoadMore!("lead") })
    expect(state.query).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { field: "lifecycle_stage", operator: "in", values: ["lead"] },
        page: { number: 2, size: 20 },
      }),
      expect.any(Object)
    )

    // Drag c1 from "lead" to "null" (Unassigned) sends JSON null + quoted If-Match and refreshes only 2 stages
    state.update.mockResolvedValue({ data: { ...state.rows[0], lifecycle_stage: null }, error: null })
    state.board.mockClear()
    await act(async () => {
      await state.boardProps!.onDragEnd!({ active: "c1", over: "null", overColumn: "null" })
    })
    expect(state.update).toHaveBeenCalledWith(
      "c1",
      { lifecycle_stage: null },
      "ws-1",
      { ifMatch: '"AAAAAAAAAAM="' }
    )
    expect(state.board).toHaveBeenCalledWith(
      expect.objectContaining({ board_stages: ["lead", "null"] }),
      expect.any(Object)
    )
  })

  it("delegates CSV export to server contactsService.export", async () => {
    const createObjectURL = vi.fn(() => "blob:contacts")
    const revokeObjectURL = vi.fn()
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: createObjectURL })
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: revokeObjectURL })

    await renderPage()
    await act(async () => { state.filterBarProps!.onExportClick!() })
    await vi.waitFor(() => expect(state.exportProps).not.toBeNull())

    state.exportCsv.mockResolvedValue({
      data: { file_name: "contacts_2026-12-13.csv", content: "\uFEFF\"First Name\"\r\n\"Amina\"\r\n", row_count: 1 },
      error: null,
    })

    const ok = await act(async () => state.exportProps!.onExport("csv", ["first_name", "email"], "filtered"))
    expect(ok).toBe(true)
    expect(state.exportCsv).toHaveBeenCalledWith(
      expect.objectContaining({ scope: "filtered", columns: ["first_name", "email"] })
    )
    expect(createObjectURL).toHaveBeenCalled()
    expect(toast.success).toHaveBeenCalled()
  })
})
