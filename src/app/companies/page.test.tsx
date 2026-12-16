import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { createTable, getCoreRowModel, type ColumnDef, type SortingState } from "@tanstack/react-table"
import type { Company } from "@/lib/types/crm"
import type { GenericActiveFilter, MoreFilterCategory } from "@/components/crm/CrmFilterBar"
import type { PropertyFromDB } from "@/hooks/use-properties"
import { COMPANY_MORE_FILTERS } from "@/lib/filter-data"
import type { SavedView } from "@/services/saved-views"
import type { SavedCompanyDefinition } from "@/lib/saved-company-view"

const state = vi.hoisted(() => ({
  rows: [
    { id: "A", name: "Alpha", industry: "Software", created_at: "2026-10-30", updated_at: "2026-10-30", version: "AAAAAAAAAAE=" },
    { id: "B", name: "Beta", created_at: "2026-10-30", updated_at: "2026-10-30", version: "AAAAAAAAAAI=" },
  ] as Company[],
  owners: [
    { id: "member-A", first_name: "Omar", last_name: "Ali", role: "member" },
    { id: "member-B", first_name: "Omar", last_name: "Ali", role: "member" },
  ],
  properties: [] as PropertyFromDB[],
  list: vi.fn(),
  board: vi.fn(),
  bulk: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  selectedIds: new Set<string>(),
  bulkToolbar: null as null | {
    count: number
    onDelete: () => Promise<void>
    onAssignOwner?: (ownerId: string, ownerName: string) => Promise<void>
    onEdit?: () => void
    onCreateTask?: () => void
    members?: { id: string; name: string }[]
  },
  bulkEditSheet: null as null | {
    onBulkUpdate: (updates: Record<string, unknown>) => Promise<{ success: number; failed: number }>
    onSaved: () => void
    onClose: () => void
  },
  taskEditorSheet: null as null | {
    open: boolean
    entityId: string
    entityIds?: string[]
    onBulkSaved?: (result: { succeededIds: string[]; failedIds: string[] }) => void
    onSaved: () => void
    onClose: () => void
  },
  savedViewsList: [] as SavedView<SavedCompanyDefinition>[],
  savedViewsCreate: vi.fn(),
  savedViewsGet: vi.fn(),
  /** The member's stored table preference (C5); empty is "nothing saved yet". */
  tablePreferences: {} as Record<string, unknown>,
  columns: [] as ColumnDef<Company>[],
  filters: [] as GenericActiveFilter[],
  moreFilters: [] as MoreFilterCategory[],
  enableMoreFilters: false,
  capabilityAwareMoreMenu: false,
  onAddPinnedFilter: undefined as undefined | ((id: string, label?: string) => void),
  onViewModeChange: undefined as undefined | ((mode: "table" | "board") => void),
  onTabChange: undefined as undefined | ((id: string) => void),
  onAddTab: undefined as undefined | (() => void),
  savedViewOnSave: undefined as undefined | ((meta: { name: string; visibility: "private" | "team" | "workspace"; team_id: string | null }) => Promise<unknown>),
  realtime: null as null | {
    workspaceId: string | null
    resources: string[]
    onChange: (update: { resources: string[]; resync: boolean }) => void
    onStatus?: (status: "connecting" | "connected" | "reconnecting" | "disconnected" | "revoked") => void
  },
  editing: null as null | ((editing: boolean) => void),
  onSortingChange: undefined as undefined | ((next: SortingState) => void),
  scopes: { companies: "all", exports: "all" } as Record<string, string>,
  filterFieldsOverride: null as null | {
    fields: { key: string; label: string; group: string; type: string; operators: string[]; available: boolean; reason: string | null }[]
    unavailable_groups: { key: string; label: string; reason: string }[]
    date_presets: string[]
  },
  exportFile: vi.fn(),
  exportClick: undefined as undefined | (() => void),
  bulkExport: undefined as undefined | (() => void),
  exportSheet: null as null | {
    formats?: string[]; totalCount: number; filteredCount: number; selectedCount: number
    onExport: (format: "csv" | "xlsx" | "pdf", columns: string[], scope: "all" | "filtered" | "selected") => Promise<boolean | void> | boolean | void
  },
}))
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }))
// The page's contract with the hook is what it watches and what it does on a notice; the socket
// itself is covered by the hook's own tests.
vi.mock("@/hooks/use-realtime-records", () => ({
  useRealtimeRecords: (options: NonNullable<typeof state.realtime>) => { state.realtime = options },
}))
vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => state.toastSuccess(...args),
    error: (...args: unknown[]) => state.toastError(...args),
    info: vi.fn(),
  },
}))
vi.mock("next/dynamic", () => ({
  default: () => (props: Record<string, unknown>) => {
    if (typeof props.onBulkUpdate === "function") {
      state.bulkEditSheet = props as unknown as typeof state.bulkEditSheet
    }
    if (props.entityType === "company" && "entityIds" in props) {
      state.taskEditorSheet = props as unknown as typeof state.taskEditorSheet
    }
    return null
  },
}))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "workspace", userRole: "owner", user: { id: "user" }, loading: false }),
}))
// Export is a grant of its own; reading companies alone must not offer it.
vi.mock("@/hooks/use-effective-permissions", () => ({ useEffectivePermissions: () => ({
  loaded: true,
  scopeOf: (resource: string, action: string) =>
    (resource === "companies" && action === "view") || (resource === "exports" && action === "use")
      ? state.scopes[resource] ?? "none" : "none",
}) }))
vi.mock("@/components/crm/ExportSlideOver", () => ({
  ExportSlideOver: (props: NonNullable<typeof state.exportSheet>) => { state.exportSheet = props; return null },
}))
vi.mock("@/hooks/use-permissions", () => ({ usePermissions: () => ({ canCreate: true, canEdit: true }) }))
vi.mock("@/hooks/use-properties", () => ({ useProperties: () => ({ properties: state.properties }) }))
vi.mock("@/hooks/use-lifecycle-stages", () => ({ useLifecycleStages: () => ({
  // Ids and labels deliberately differ, so a label leaking into the query is visible.
  stages: [
    { id: "lead", name: "Lead", color: "#111111", order: 1 },
    { id: "customer", name: "Customer", color: "#222222", order: 2 },
  ],
  error: null, loading: false,
}) }))
vi.mock("@/services/table-preferences", () => ({ tablePreferencesService: {
  get: async () => ({ object_type: "companies", settings: state.tablePreferences, version: null, updated_at: null }),
  save: async (_type: string, settings: Record<string, unknown>) => ({ object_type: "companies", settings, version: "AAAAAAAAAAE=", updated_at: null }),
} }))
vi.mock("../contacts/SavedViewDialog", () => ({
  SavedViewDialog: (props: {
    onSave: (meta: { name: string; visibility: "private" | "team" | "workspace"; team_id: string | null }) => Promise<unknown>
  }) => {
    state.savedViewOnSave = props.onSave
    return null
  },
}))
vi.mock("@/services/saved-views", () => ({
  savedViewsService: {
    list: async () => state.savedViewsList,
    options: async () => ({
      can_create_private: true,
      can_share_team: false,
      can_share_workspace: false,
      teams: [],
    }),
    get: (id: string) => state.savedViewsGet(id),
    create: (input: unknown) => state.savedViewsCreate(input),
    update: vi.fn(),
    remove: vi.fn(),
    reorder: vi.fn(),
  },
}))
vi.mock("@/services/companies", () => ({ companiesService: {
  getAll: state.list,
  board: state.board,
  bulk: state.bulk,
  export: state.exportFile,
  // The catalog only narrows what the page is willing to send; these fields exist on the server.
  getFilterFields: async () => ({ data: state.filterFieldsOverride ?? {
    fields: ['name', 'city', 'industry', 'created_at', 'updated_at', 'employee_count', 'annual_revenue', 'lifecycle_stage'].map(key => ({
      key, label: key, group: 'Company information', type: 'text', operators: ['contains'], available: true, reason: null,
    })),
    unavailable_groups: [
      { key: 'activity', label: 'Company activity', reason: 'Calls, meetings, tasks and sequences are not stored yet.' },
      { key: 'deals', label: 'Deal information', reason: 'Deal-based company filters need the Deals aggregation contract.' },
    ],
    date_presets: ['today', 'this_week', 'last_30_days'],
  }, error: null }),
} }))
vi.mock("@/services/auth", () => ({ authService: { listProfiles: async () => ({ data: state.owners }) } }))
vi.mock("@/components/crm/CrmFilterBar", () => ({ CrmFilterBar: (props: {
  activeFilters: GenericActiveFilter[]
  onAdvancedFilterClick: () => void
  onExportClick?: () => void
  moreFilters?: MoreFilterCategory[]
  enableMoreFilters?: boolean
  capabilityAwareMoreMenu?: boolean
  onAddPinnedFilter?: (id: string, label?: string) => void
  onViewModeChange?: (mode: "table" | "board") => void
}) => {
  state.filters = props.activeFilters
  state.exportClick = props.onExportClick
  state.moreFilters = props.moreFilters ?? []
  state.enableMoreFilters = Boolean(props.enableMoreFilters)
  state.capabilityAwareMoreMenu = Boolean(props.capabilityAwareMoreMenu)
  state.onAddPinnedFilter = props.onAddPinnedFilter
  state.onViewModeChange = props.onViewModeChange
  return <button data-open-filters onClick={props.onAdvancedFilterClick}>Filters</button>
} }))
vi.mock("@/components/crm/CrmTabs", () => ({ CrmTabs: (props: {
  onTabChange?: (id: string) => void
  onAddTab?: () => void
}) => {
  state.onTabChange = props.onTabChange
  state.onAddTab = props.onAddTab
  return null
} }))
vi.mock("@/components/crm/CrmPageLayout", () => ({
  CrmPageLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CrmPageHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CrmPageContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))
vi.mock("@/components/crm/CrmDataTable", () => ({ CrmDataTable: (props: {
  data: Company[]; columns: ColumnDef<Company>[]; onToggleOne: (id: string) => void
  selectedIds?: Set<string>
  onEditingChange?: (editing: boolean) => void
  onSortingChange?: (next: SortingState) => void
}) => {
  state.columns = props.columns
  state.selectedIds = props.selectedIds ?? new Set()
  state.editing = props.onEditingChange ?? null
  state.onSortingChange = props.onSortingChange
  return <div>{props.data.map(row =>
    <button key={row.id} data-row={row.id} onClick={() => props.onToggleOne(row.id)}>{row.name}</button>
  )}</div>
} }))
vi.mock("@/components/crm/BulkActionToolbar", () => ({
  BulkActionToolbar: (props: {
    count: number
    onExport?: () => void
    onDelete: () => Promise<void>
    onAssignOwner?: (ownerId: string, ownerName: string) => Promise<void>
    onEdit?: () => void
    onCreateTask?: () => void
    members?: { id: string; name: string }[]
  }) => {
    state.bulkExport = props.onExport
    state.bulkToolbar = props
    return <output data-bulk-count>{props.count}</output>
  },
}))

import CompaniesPage from "./page"
import { CrmFilterSidebar } from "@/components/crm/CrmFilterSidebar"
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined
beforeEach(() => {
  localStorage.clear()
  state.tablePreferences = {}
  Object.defineProperty(window, "matchMedia", { configurable: true, value: () => ({
    matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {},
  }) })
  Object.defineProperty(window, "ResizeObserver", { configurable: true, value: class {
    observe() {} unobserve() {} disconnect() {}
  } })
})
afterEach(async () => {
  await dispose?.()
  dispose = undefined
  state.list.mockReset()
  state.board.mockReset()
  state.bulk.mockReset()
  state.toastSuccess.mockReset()
  state.toastError.mockReset()
  state.selectedIds = new Set()
  state.bulkToolbar = null
  state.bulkEditSheet = null
  state.taskEditorSheet = null
  state.savedViewsList = []
  state.savedViewsCreate.mockReset()
  state.savedViewsGet.mockReset()
  state.properties = []
  state.columns = []
  state.filters = []
  state.moreFilters = []
  state.enableMoreFilters = false
  state.capabilityAwareMoreMenu = false
  state.onAddPinnedFilter = undefined
  state.onViewModeChange = undefined
  state.onTabChange = undefined
  state.onAddTab = undefined
  state.savedViewOnSave = undefined
  state.realtime = null
  state.editing = null
  state.onSortingChange = undefined
  state.scopes = { companies: "all", exports: "all" }
  state.filterFieldsOverride = null
  state.exportFile.mockReset()
  state.exportClick = undefined
  state.bulkExport = undefined
  state.exportSheet = null
  localStorage.clear()
})

async function render(element: React.ReactNode) {
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => root.render(element))
  return container
}
async function page() {
  // The summary chips narrow the SQL query, so the fixture answers as the server would: the same
  // rows when nothing is selected, and only the matching rows plus the aggregates for a selection.
  state.list.mockImplementation(async (query: { summary?: string }) => {
    const rows = query?.summary === "no_industry"
      ? state.rows.filter(row => !row.industry)
      : state.rows
    return {
      data: rows, error: null,
      meta: {
        page: 1, limit: 25, total: rows.length, counts: { all: 2, mine: 2, new_today: 2 },
        workspaceTotal: 2, viewTotal: state.rows.length,
        summary: { duplicates: 0, unassigned: 0, no_industry: state.rows.filter(row => !row.industry).length },
      },
    }
  })
  const container = await render(<CompaniesPage />)
  await vi.waitFor(() => expect(container.querySelector("[data-row=A]")).not.toBeNull())
  return container
}

it("sends the summary selection as a query and retires the selection it hides", async () => {
  const container = await page()
  await act(async () => (container.querySelector("[data-row=A]") as HTMLButtonElement).click())
  expect(container.querySelector("[data-bulk-count]")?.textContent).toBe("1")
  const summary = [...container.querySelectorAll("button")].find(button => button.textContent?.includes("no industry"))!
  await act(async () => summary.click())
  // The narrowed rows come from the server; the page must not filter its own array any more.
  await vi.waitFor(() => expect(container.querySelector("[data-row=A]")).toBeNull())
  expect(state.list.mock.calls.at(-1)?.[0].summary).toBe("no_industry")
  expect(container.querySelector("[data-row=B]")).not.toBeNull()
  expect(container.querySelector("[data-bulk-count]")).toBeNull()
  await act(async () => summary.click())
  expect(state.list.mock.calls.at(-1)?.[0].summary).toBeUndefined()
  await vi.waitFor(() => expect(container.querySelector("[data-row=A]")).not.toBeNull())
  expect(container.querySelector("[data-bulk-count]")).toBeNull()
})

it("disables unsupported property sorting while keeping supported columns sortable", async () => {
  state.properties = [{ name: "score", label: "Score", field_type: "number" } as PropertyFromDB]
  // The member's stored columns (server table preference), not a browser key.
  state.tablePreferences = { columns: ["select", "name", "score", "owner", "size", "lifecycle_stage"] }
  await page()
  const table = createTable({
    data: state.rows, columns: state.columns, state: {}, onStateChange() {},
    renderFallbackValue: null, getCoreRowModel: getCoreRowModel(), manualSorting: true,
  })
  for (const id of ["name", "owner", "lifecycle_stage"]) {
    expect(table.getColumn(id)?.getCanSort(), id).toBe(true)
  }
  for (const id of ["score", "size"]) {
    expect(table.getColumn(id)?.getCanSort(), id).toBe(false)
  }
  await act(async () => state.onSortingChange?.([{ id: "owner", desc: false }]))
  await vi.waitFor(() => expect(state.list.mock.calls.at(-1)?.[0]).toMatchObject({ sortBy: "owner", sortDir: "asc" }))
  await act(async () => state.onSortingChange?.([{ id: "lifecycle_stage", desc: true }]))
  await vi.waitFor(() => expect(state.list.mock.calls.at(-1)?.[0]).toMatchObject({ sortBy: "lifecycle_stage", sortDir: "desc" }))
})

it("keeps duplicate owner names distinct and accepts the complete quick-filter selection", async () => {
  await page()
  const owner = () => state.filters.find(filter => filter.id === "owner")!
  await vi.waitFor(() => expect(owner().options).toHaveLength(3))
  expect(owner().options?.map(option => typeof option === "string" ? option : option.value))
    .toEqual(["unassigned", "member-A", "member-B"])
  const labels = owner().options?.map(option => typeof option === "string" ? option : option.label)
  expect(new Set(labels).size).toBe(3)
  await act(async () => owner().onChange(["member-A"]))
  expect(state.list.mock.calls.at(-1)?.[0].ownerIds).toEqual(["member-A"])
  expect(state.list.mock.calls.at(-1)?.[0].ownerUnassigned).toBe(false)
  await act(async () => owner().onChange(["member-A", "member-B"]))
  expect(state.list.mock.calls.at(-1)?.[0].ownerIds).toEqual(["member-A", "member-B"])
  await act(async () => owner().onChange([]))
  expect(state.list.mock.calls.at(-1)?.[0].ownerIds).toEqual([])
})

it("sends the chosen member ID from the real Sidebar even when names match", async () => {
  const container = await page()
  await act(async () => (container.querySelector("[data-open-filters]") as HTMLButtonElement).click())
  const label = [...document.querySelectorAll("label")].find(node => node.textContent?.includes("member-A"))
  expect(label).toBeDefined()
  await act(async () => (label!.querySelector('[role="checkbox"]') as HTMLButtonElement).click())
  expect(state.list.mock.calls.at(-1)?.[0].ownerIds).toEqual(["member-A"])
})

it("sends the sidebar lifecycle selection as stage ids through its own list parameter", async () => {
  const container = await page()
  await act(async () => (container.querySelector("[data-open-filters]") as HTMLButtonElement).click())

  const lead = [...document.querySelectorAll("label")].find(node => node.textContent?.trim() === "Lead")
  expect(lead).toBeDefined()
  await act(async () => (lead!.querySelector('[role="checkbox"]') as HTMLButtonElement).click())

  await vi.waitFor(() => {
    const sent = state.list.mock.calls.at(-1)?.[0]
    expect(sent.lifecycleStages).toEqual(["lead"])
    expect(JSON.stringify(sent.filter ?? null)).not.toContain("Lead")
  })
})

it("sends the Sidebar text and quick-date editors as query rules", async () => {
  const container = await page()
  const section = (label: string) =>
    [...document.querySelectorAll("button")].find(button => button.textContent?.trim() === label)!
  await act(async () => (container.querySelector("[data-open-filters]") as HTMLButtonElement).click())

  // A text row is a real editor, so what the user types must reach the filter document.
  await act(async () => section("City").click())
  const input = document.querySelector('input[aria-label="City contains"]') as HTMLInputElement
  expect(input).not.toBeNull()
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")!.set!.call(input, "Cairo")
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })
  await vi.waitFor(() => expect(JSON.stringify(state.list.mock.calls.at(-1)?.[0].filter))
    .toContain('{"field":"city","operator":"contains","value":"Cairo"}'))

  // The quick date presets and custom calendar range both resolve on the server.
  await act(async () => section("Create date").click())
  const select = document.querySelector('select[aria-label="Create date"]') as HTMLSelectElement
  expect([...select.options].map(option => option.value)).toContain("custom")
  await act(async () => {
    select.value = "this_week"
    select.dispatchEvent(new Event("change", { bubbles: true }))
  })
  await vi.waitFor(() => {
    const document = JSON.stringify(state.list.mock.calls.at(-1)?.[0].filter)
    expect(document).toContain('{"field":"created_at","operator":"relative","value":"this_week"}')
    expect(document).toContain('{"field":"city","operator":"contains","value":"Cairo"}')
  })

  // The chip's own X must clear the date; otherwise the filter stays applied with no visible cause.
  const dateChip = [...document.querySelectorAll("span")]
    .find(node => node.textContent?.includes("Create date: this week"))
  expect(dateChip).toBeDefined()
  await act(async () => (dateChip!.querySelector("button") as HTMLButtonElement).click())
  await vi.waitFor(() => {
    const cleared = JSON.stringify(state.list.mock.calls.at(-1)?.[0].filter)
    expect(cleared).not.toContain("created_at")
    expect(cleared).toContain('{"field":"city","operator":"contains","value":"Cairo"}')
  })
})

it("mirrors the Sidebar lifecycle selection into the quick filter instead of a second key", async () => {
  const container = await page()
  await act(async () => (container.querySelector("[data-open-filters]") as HTMLButtonElement).click())

  const lead = [...document.querySelectorAll("label")].find(node => node.textContent?.trim() === "Lead")!
  await act(async () => (lead.querySelector('[role="checkbox"]') as HTMLButtonElement).click())

  await vi.waitFor(() => expect(state.filters.find(filter => filter.id === "lifecycle_stage")?.value)
    .toEqual(["lead"]))
  expect(state.list.mock.calls.at(-1)?.[0].lifecycleStages).toEqual(["lead"])

  // Clearing the quick filter must remove the document rule too, not leave a stale AND condition.
  await act(async () => state.filters.find(filter => filter.id === "lifecycle_stage")!.onChange([]))
  await vi.waitFor(() => {
    const cleared = state.list.mock.calls.at(-1)?.[0]
    expect(cleared.lifecycleStages).toEqual([])
    expect(JSON.stringify(cleared.filter ?? null)).not.toContain("lifecycle_stage")
  })
})

it("accepts the complete lifecycle quick-filter selection, including clearing it", async () => {
  await page()
  const stage = () => state.filters.find(filter => filter.id === "lifecycle_stage")!
  await act(async () => stage().onChange(["lead", "customer"]))
  expect(state.list.mock.calls.at(-1)?.[0].lifecycleStages).toEqual(["lead", "customer"])
  await act(async () => stage().onChange([]))
  expect(state.list.mock.calls.at(-1)?.[0].lifecycleStages).toEqual([])
})

it("retains the Sidebar string-option contract used by other CRM pages", async () => {
  const toggle = vi.fn()
  await render(<CrmFilterSidebar open onOpenChange={() => {}} filters={{
    search: "", properties: {}, dateRanges: {}, numbers: {}, advancedFilters: [],
  }} config={[{ id: "industry", label: "Industry", type: "property", options: ["Software"] }]}
    onToggleProperty={toggle} onUpdateNumber={() => {}} onClearAll={() => {}}
    onAddAdvancedFilter={() => {}} onRemoveAdvancedFilter={() => {}} activeFilterCount={0} />)
  const label = [...document.querySelectorAll("label")].find(node => node.textContent === "Software")!
  await act(async () => (label.querySelector('[role="checkbox"]') as HTMLButtonElement).click())
  expect(toggle).toHaveBeenCalledExactlyOnceWith("industry", "Software")
})


it("re-reads the same query quietly on a Companies notice and retires a row deleted elsewhere", async () => {
  const container = await page()
  expect(state.realtime?.workspaceId).toBe("workspace")
  expect(state.realtime?.resources).toEqual(["companies"])
  await act(async () => (container.querySelector("[data-row=A]") as HTMLButtonElement).click())
  expect(container.querySelector("[data-bulk-count]")?.textContent).toBe("1")

  const calls = state.list.mock.calls.length
  const sent = state.list.mock.calls.at(-1)?.[0]
  let answer!: (value: unknown) => void
  state.list.mockImplementationOnce(() => new Promise(resolve => { answer = resolve }))
  await act(async () => state.realtime!.onChange({ resources: ["companies"], resync: false }))
  // The notice carries no rows: the page asks the server the same authorized question again.
  expect(state.list.mock.calls.length).toBe(calls + 1)
  expect(state.list.mock.calls.at(-1)?.[0]).toEqual(sent)
  // While that re-read is in flight the rows and the selection stay; no skeleton replaces them.
  expect(container.querySelector("[data-row=A]")).not.toBeNull()
  expect(container.querySelector("[data-bulk-count]")?.textContent).toBe("1")

  const remaining = state.rows.filter(row => row.id !== "A")
  await act(async () => answer({
    data: remaining, error: null,
    meta: { page: 1, limit: 25, total: 1, counts: { all: 1, mine: 1, new_today: 1 }, workspaceTotal: 1, viewTotal: 1 },
  }))
  await vi.waitFor(() => expect(container.querySelector("[data-row=A]")).toBeNull())
  expect(container.querySelector("[data-row=B]")).not.toBeNull()
  expect(container.querySelector("[data-bulk-count]")).toBeNull()
})

it("ignores other resources and re-reads after a resubscription or a revoke", async () => {
  await page()
  const calls = state.list.mock.calls.length
  await act(async () => state.realtime!.onChange({ resources: ["contacts"], resync: false }))
  expect(state.list.mock.calls.length).toBe(calls)
  await act(async () => state.realtime!.onChange({ resources: [], resync: true }))
  await vi.waitFor(() => expect(state.list.mock.calls.length).toBe(calls + 1))
})

it("still shows the loading state for a query change that follows a notice", async () => {
  const container = await page()
  const calls = state.list.mock.calls.length
  await act(async () => state.realtime!.onChange({ resources: ["companies"], resync: false }))
  await vi.waitFor(() => expect(state.list.mock.calls.length).toBe(calls + 1))
  await vi.waitFor(() => expect(container.querySelector("[data-row=A]")).not.toBeNull())

  state.list.mockImplementationOnce(() => new Promise(() => {}))
  const owner = state.filters.find(filter => filter.id === "owner")!
  await act(async () => owner.onChange(["member-A"]))
  expect(state.list.mock.calls.at(-1)?.[0].ownerIds).toEqual(["member-A"])
  expect(container.querySelector("[data-row=A]")).toBeNull()
})

it("holds a notice while a cell is being edited and applies it when the edit ends", async () => {
  const container = await page()
  await act(async () => state.realtime!.onStatus?.("connected"))
  const calls = state.list.mock.calls.length
  await act(async () => state.editing!(true))
  await act(async () => state.realtime!.onChange({ resources: ["companies"], resync: false }))
  // The table addresses the open editor by row index, so the rows under it must not change.
  expect(state.list.mock.calls.length).toBe(calls)
  expect(container.textContent).toContain("Updates available. Close the editor or preview to refresh.")
  await act(async () => state.editing!(false))
  await vi.waitFor(() => expect(state.list.mock.calls.length).toBe(calls + 1))
  expect(container.textContent).not.toContain("Updates available")
})

it("clears rows and selection when live access is revoked, even during an edit", async () => {
  const container = await page()
  await act(async () => (container.querySelector("[data-row=A]") as HTMLButtonElement).click())
  await act(async () => state.editing!(true))
  const calls = state.list.mock.calls.length
  state.list.mockImplementationOnce(() => new Promise(() => {}))
  await act(async () => state.realtime!.onStatus?.("revoked"))
  await act(async () => state.realtime!.onChange({ resources: ["companies"], resync: true }))
  expect(container.querySelector("[data-row=A]")).toBeNull()
  expect(container.querySelector("[data-bulk-count]")).toBeNull()
  expect(container.textContent).toContain("Live access changed. Reloading authorized data.")
  await vi.waitFor(() => expect(state.list.mock.calls.length).toBe(calls + 1))
})

it("offers export only to a reader who also holds exports:use", async () => {
  state.scopes = { companies: "all", exports: "none" }
  const container = await page()
  await act(async () => (container.querySelector("[data-row=A]") as HTMLButtonElement).click())
  expect(state.exportClick).toBeUndefined()
  expect(state.bulkExport).toBeUndefined()
  await dispose?.()
  state.scopes = { companies: "own", exports: "all" }
  const allowed = await page()
  await act(async () => (allowed.querySelector("[data-row=A]") as HTMLButtonElement).click())
  expect(state.exportClick).toBeTypeOf("function")
  expect(state.bulkExport).toBeTypeOf("function")
})

it("exports the list's own query from the server and saves the file it returns", async () => {
  const saved: Blob[] = []
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: (blob: Blob) => { saved.push(blob); return "blob:file" } })
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: () => {} })
  const container = await page()
  const summary = [...container.querySelectorAll("button")].find(button => button.textContent?.includes("no industry"))!
  await act(async () => summary.click())
  await vi.waitFor(() => expect(container.querySelector("[data-row=A]")).toBeNull())
  // The sheet counts the whole query and workspace, not the rows on this page.
  expect(state.exportSheet).toMatchObject({ formats: ["csv", "xlsx"], totalCount: 2, filteredCount: 1 })
  state.exportFile.mockResolvedValue({ data: {
    file_name: "companies_2026-12-15.xlsx", content_type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    content_base64: btoa("PK\u0003\u0004"), count: 1,
  }, error: null })
  let result: unknown
  await act(async () => { result = await state.exportSheet!.onExport("xlsx", ["name", "industry"], "filtered") })
  expect(result).toBe(true)
  const [query, options] = state.exportFile.mock.calls[0]
  expect(query).toMatchObject({ summary: "no_industry", sortBy: state.list.mock.calls.at(-1)?.[0].sortBy })
  expect(query).not.toHaveProperty("page")
  expect(options).toMatchObject({ scope: "filtered", format: "xlsx", columns: ["name", "industry"], headerLanguage: "en" })
  expect(options.ids).toBeUndefined()
  expect(saved[0].type).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
  expect(new Uint8Array(await saved[0].arrayBuffer())).toEqual(new Uint8Array([0x50, 0x4b, 3, 4]))
})

it("sends the selected ids, refuses an empty selection and keeps the sheet open on a refused export", async () => {
  const container = await page()
  let result: unknown
  await act(async () => { result = await state.exportSheet!.onExport("csv", ["name"], "selected") })
  expect(result).toBe(false)
  expect(state.exportFile).not.toHaveBeenCalled()
  await act(async () => (container.querySelector("[data-row=B]") as HTMLButtonElement).click())
  state.exportFile.mockResolvedValue({ data: null, error: { message: "This action is not permitted.", code: "permission_denied" } })
  await act(async () => { result = await state.exportSheet!.onExport("csv", ["name"], "selected") })
  expect(result).toBe(false)
  expect(state.exportFile.mock.calls[0][1]).toMatchObject({ scope: "selected", ids: ["B"], format: "csv" })
})

it("gives every COMPANY_MORE_FILTERS entry a real value type with no link, arrows, fx, or code types", () => {
  const invalidTypes = new Set(["link", "arrows", "fx", "code"])
  const allItems = COMPANY_MORE_FILTERS.flatMap(group => group.items)
  expect(allItems.length).toBe(106)
  for (const item of allItems) {
    expect(invalidTypes.has(item.type), `${item.id} has invalid type ${item.type}`).toBe(false)
  }
  const byId = new Map(allItems.map(item => [item.id, item]))
  expect(byId.get("last-logged-outgoing-email-date")?.type).toBe("date")
  expect(byId.get("days-to-close")?.type).toBe("number")
  expect(byId.get("number-of-associated-deals")?.type).toBe("number")
  expect(byId.get("number-of-associated-contacts")?.type).toBe("number")
  expect(byId.get("total-revenue")?.type).toBe("number")
  expect(byId.get("company-domain-name")?.type).toBe("text")
  expect(byId.get("phone-number")?.type).toBe("text")
  expect(byId.get("record-id")?.type).toBe("text")
  expect(byId.get("quick-context")?.type).toBe("text")
})

it("marks More filters truthfully against the server catalog and connects pinned filters to the request document", async () => {
  await page()
  expect(state.enableMoreFilters).toBe(true)
  expect(state.capabilityAwareMoreMenu).toBe(true)

  const allMore = state.moreFilters.flatMap(group => group.items)
  const item = (id: string) => allMore.find(entry => entry.id === id)

  // Available catalog fields are enabled in More.
  expect(item("city")).toMatchObject({ available: true, reason: null, type: "text" })
  expect(item("number-of-employees")).toMatchObject({ available: true, reason: null, type: "number" })
  expect(item("industry")).toMatchObject({ available: true, reason: null, type: "check" })
  expect(item("last-modified-date")).toMatchObject({ available: true, reason: null, type: "date" })

  // Calculated/unmapped items are disabled with the server's reason, never shown as enabled.
  expect(item("days-to-close")).toMatchObject({
    available: false,
    reason: "This field has no query data source yet.",
  })
  expect(item("last-logged-outgoing-email-date")).toMatchObject({
    available: false,
    reason: "Calls, meetings, tasks and sequences are not stored yet.",
  })
  expect(item("first-deal-created-date")).toMatchObject({
    available: false,
    reason: "Deal-based company filters need the Deals aggregation contract.",
  })

  // Unbacked quick chip `lastActivityDate` is disabled with the server's reason.
  expect(state.filters.find(f => f.id === "lastActivityDate")).toMatchObject({
    disabled: true,
    reason: "Calls, meetings, tasks and sequences are not stored yet.",
  })

  // Trying to pin an unavailable filter does nothing.
  await act(async () => state.onAddPinnedFilter?.("days-to-close"))
  expect(state.filters.find(f => f.id === "days-to-close")).toBeUndefined()

  // Pinning real catalog filters (text, number, check, date) sends real AST rules to the server.
  await act(async () => state.onAddPinnedFilter?.("city"))
  await act(async () => state.onAddPinnedFilter?.("number-of-employees"))
  await act(async () => state.onAddPinnedFilter?.("industry"))
  await act(async () => state.onAddPinnedFilter?.("last-modified-date"))

  await act(async () => state.filters.find(f => f.id === "city")!.onChange("Cairo"))
  await act(async () => state.filters.find(f => f.id === "number-of-employees")!.onChange({ min: 50, max: 200 }))
  await act(async () => state.filters.find(f => f.id === "industry")!.onChange(["Yes"]))
  await act(async () => state.filters.find(f => f.id === "last-modified-date")!.onChange("last_30_days"))

  await vi.waitFor(() => {
    const doc = JSON.stringify(state.list.mock.calls.at(-1)?.[0].filter)
    expect(doc).toContain('{"field":"city","operator":"contains","value":"Cairo"}')
    expect(doc).toContain('{"field":"employee_count","operator":"between","values":[50,200]}')
    expect(doc).toContain('{"field":"industry","operator":"is_not_empty"}')
    expect(doc).toContain('{"field":"updated_at","operator":"relative","value":"last_30_days"}')
  })
})

it("sends Unassigned owner and No stage to list, board, export, and restores them from a saved view", async () => {
  state.board.mockResolvedValue({
    columns: [{ stage_id: "null", label: "Unassigned", color: "#94A3B8", available: true, count: 1, items: state.rows, next_page: null }],
    meta: { page: 1, limit: 20, total: 1, counts: { all: 1, mine: 0, new_today: 1 } },
    error: null,
  })
  const storedView: SavedView<SavedCompanyDefinition> = {
    id: "view-unassigned",
    workspace_id: "workspace",
    resource: "companies",
    name: "Unassigned & No Stage",
    visibility: "private",
    team_id: null,
    owner_member_id: "member-A",
    position: 0,
    version: "AAAAAAAAAAE=",
    can_edit: true,
    can_delete: true,
    definition: {
      schema_version: 1,
      base_view: "all",
      view_mode: "table",
      filters: {
        q: "",
        owner_ids: ["member-A"],
        owner_unassigned: true,
        lifecycle_stages: ["lead"],
        stage_unassigned: true,
        filter: null,
        summary: null,
      },
      sort: { field: "created_at", direction: "desc" },
      columns: ["select", "name", "industry", "size", "owner", "phone", "lifecycle_stage", "createDate"],
      frozen_columns: 0,
      color: null,
    },
  }
  state.savedViewsList = [storedView]
  state.savedViewsGet.mockResolvedValue(storedView)
  state.savedViewsCreate.mockImplementation(async (input: { definition: SavedCompanyDefinition }) => ({
    ...storedView,
    id: "view-created",
    definition: input.definition,
  }))

  await page()

  // Quick filter options include Unassigned and No stage.
  const owner = () => state.filters.find(f => f.id === "owner")!
  const stage = () => state.filters.find(f => f.id === "lifecycle_stage")!
  expect(owner().options).toContainEqual({ value: "unassigned", label: "Unassigned" })
  expect(stage().options).toContainEqual({ value: "__no_stage__", label: "No stage" })

  // Selecting Unassigned owner and No stage sends booleans without leaking sentinels into ID arrays.
  await act(async () => owner().onChange(["unassigned"]))
  await act(async () => stage().onChange(["__no_stage__"]))
  await vi.waitFor(() => {
    const sent = state.list.mock.calls.at(-1)?.[0]
    expect(sent.ownerIds).toEqual([])
    expect(sent.ownerUnassigned).toBe(true)
    expect(sent.lifecycleStages).toEqual([])
    expect(sent.stageUnassigned).toBe(true)
  })

  // Switching to board mode sends the same unassigned flags to companiesService.board.
  await act(async () => state.onViewModeChange?.("board"))
  await vi.waitFor(() => {
    expect(state.board).toHaveBeenCalled()
    const boardQuery = state.board.mock.calls.at(-1)?.[0]
    expect(boardQuery.ownerIds).toEqual([])
    expect(boardQuery.ownerUnassigned).toBe(true)
    expect(boardQuery.lifecycleStages).toEqual([])
    expect(boardQuery.stageUnassigned).toBe(true)
  })

  // Saving a view persists owner_unassigned and stage_unassigned without leaking sentinels into ID arrays.
  await act(async () => state.onAddTab?.())
  expect(state.savedViewOnSave).toBeTypeOf("function")
  await act(async () => {
    await state.savedViewOnSave!({ name: "Unassigned Only", visibility: "private", team_id: null })
  })
  expect(state.savedViewsCreate).toHaveBeenCalledWith(expect.objectContaining({
    resource: "companies",
    definition: expect.objectContaining({
      filters: expect.objectContaining({
        owner_ids: [],
        owner_unassigned: true,
        lifecycle_stages: [],
        stage_unassigned: true,
      }),
    }),
  }))

  // Selecting a saved view with owner_unassigned + stage_unassigned restores both into quick filters and requests.
  await act(async () => state.onTabChange?.("view-unassigned"))
  await vi.waitFor(() => {
    expect(owner().value).toEqual(["unassigned", "member-A"])
    expect(stage().value).toEqual(["__no_stage__", "lead"])
    const sent = state.list.mock.calls.at(-1)?.[0]
    expect(sent.ownerIds).toEqual(["member-A"])
    expect(sent.ownerUnassigned).toBe(true)
    expect(sent.lifecycleStages).toEqual(["lead"])
    expect(sent.stageUnassigned).toBe(true)
  })
})

it("wires sidebar custom date ranges to the query document and formats quick filter bar chips", async () => {
  const container = await page()
  const section = (label: string) =>
    [...document.querySelectorAll("button")].find(button => button.textContent?.trim() === label)!
  await act(async () => (container.querySelector("[data-open-filters]") as HTMLButtonElement).click())
  await act(async () => section("Create date").click())

  const select = document.querySelector('select[aria-label="Create date"]') as HTMLSelectElement
  await act(async () => {
    select.value = "custom"
    select.dispatchEvent(new Event("change", { bubbles: true }))
  })

  const setInput = async (label: string, value: string) => {
    const input = document.querySelector(`input[aria-label="${label}"]`) as HTMLInputElement
    expect(input).not.toBeNull()
    await act(async () => {
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")!.set!.call(input, value)
      input.dispatchEvent(new Event("input", { bubbles: true }))
      input.dispatchEvent(new Event("change", { bubbles: true }))
    })
  }

  // From only -> "From {date}"
  await setInput("Create date from", "2026-05-01")
  await vi.waitFor(() => {
    expect(state.filters.find(f => f.id === "createDate")).toMatchObject({
      value: "custom",
      options: [{ value: "custom", label: "From 2026-05-01" }],
    })
    expect(JSON.stringify(state.list.mock.calls.at(-1)?.[0].filter))
      .toContain('{"field":"created_at","operator":"after","value":"2026-05-01"}')
  })

  // Both from and to -> "From {from} to {to}"
  await setInput("Create date to", "2026-05-10")
  await vi.waitFor(() => {
    expect(state.filters.find(f => f.id === "createDate")).toMatchObject({
      value: "custom",
      options: [{ value: "custom", label: "From 2026-05-01 to 2026-05-10" }],
    })
    expect(JSON.stringify(state.list.mock.calls.at(-1)?.[0].filter))
      .toContain('{"field":"created_at","operator":"between","values":["2026-05-01","2026-05-11"]}')
  })

  // To only -> "Until {date}"
  await setInput("Create date from", "")
  await vi.waitFor(() => {
    expect(state.filters.find(f => f.id === "createDate")).toMatchObject({
      value: "custom",
      options: [{ value: "custom", label: "Until 2026-05-10" }],
    })
    expect(JSON.stringify(state.list.mock.calls.at(-1)?.[0].filter))
      .toContain('{"field":"created_at","operator":"before","value":"2026-05-11"}')
  })
})

it("keeps failed ids selected after partial bulk failure and reports conflict/permission/validation reasons", async () => {
  const container = await page()
  await act(async () => (container.querySelector("[data-row=A]") as HTMLButtonElement).click())
  await act(async () => (container.querySelector("[data-row=B]") as HTMLButtonElement).click())
  expect(container.querySelector("[data-bulk-count]")?.textContent).toBe("2")

  const initialListCalls = state.list.mock.calls.length
  state.bulk.mockResolvedValueOnce({
    data: {
      results: [
        { id: "A", ok: true, code: null },
        { id: "B", ok: false, code: "version_conflict" },
      ],
      succeeded: 1,
      failed: 1,
    },
    error: null,
  })

  await act(async () => {
    await state.bulkToolbar!.onDelete()
  })

  expect(state.bulk).toHaveBeenCalledWith("delete", state.rows, "workspace")
  expect([...state.selectedIds]).toEqual(["B"])
  expect(container.querySelector("[data-bulk-count]")?.textContent).toBe("1")
  expect(state.toastError).toHaveBeenCalledWith("Deleted 1, failed 1 (1 conflict)")
  expect(state.toastSuccess).not.toHaveBeenCalled()
  await vi.waitFor(() => expect(state.list.mock.calls.length).toBeGreaterThan(initialListCalls))

  // Bulk edit partial failure with permission_denied keeps failed row selected even after onSaved().
  await act(async () => (container.querySelector("[data-row=A]") as HTMLButtonElement).click())
  expect([...state.selectedIds].sort()).toEqual(["A", "B"])
  await act(async () => state.bulkToolbar!.onEdit?.())
  expect(state.bulkEditSheet).not.toBeNull()

  state.bulk.mockResolvedValueOnce({
    data: {
      results: [
        { id: "A", ok: true, code: null },
        { id: "B", ok: false, code: "permission_denied" },
      ],
      succeeded: 1,
      failed: 1,
    },
    error: null,
  })
  await act(async () => {
    await state.bulkEditSheet!.onBulkUpdate({ lifecycle_stage: "customer" })
    state.bulkEditSheet!.onSaved()
  })
  expect(state.bulk).toHaveBeenLastCalledWith("update", state.rows, "workspace", {
    fields: { lifecycle_stage: "customer" },
  })
  expect([...state.selectedIds]).toEqual(["B"])
  expect(state.toastError).toHaveBeenLastCalledWith("Updated 1, failed 1 (1 no permission)")
})

it("keeps the entire selection on a transport-level bulk failure and never reports success", async () => {
  const container = await page()
  await act(async () => (container.querySelector("[data-row=A]") as HTMLButtonElement).click())
  await act(async () => (container.querySelector("[data-row=B]") as HTMLButtonElement).click())
  expect([...state.selectedIds].sort()).toEqual(["A", "B"])

  state.bulk.mockResolvedValueOnce({
    data: null,
    error: { message: "This action is not permitted.", status: 403, code: "permission_denied" },
  })

  await act(async () => {
    await state.bulkToolbar!.onAssignOwner?.("member-A", "Omar Ali")
  })

  expect(state.bulk).toHaveBeenCalledWith("assign", state.rows, "workspace", { ownerId: "member-A" })
  expect([...state.selectedIds].sort()).toEqual(["A", "B"])
  expect(container.querySelector("[data-bulk-count]")?.textContent).toBe("2")
  expect(state.toastSuccess).not.toHaveBeenCalled()
  expect(state.toastError).toHaveBeenCalledWith("This action is not permitted.")
})

it("passes all selected company ids to TaskEditorSheet and keeps only failed companies selected", async () => {
  const container = await page()
  await act(async () => (container.querySelector("[data-row=A]") as HTMLButtonElement).click())
  await act(async () => (container.querySelector("[data-row=B]") as HTMLButtonElement).click())

  await act(async () => state.bulkToolbar!.onCreateTask?.())
  expect(state.taskEditorSheet).not.toBeNull()
  expect(state.taskEditorSheet!.entityIds).toEqual(["A", "B"])

  const callsBefore = state.list.mock.calls.length
  await act(async () => {
    state.taskEditorSheet!.onBulkSaved?.({ succeededIds: ["A"], failedIds: ["B"] })
  })

  expect([...state.selectedIds]).toEqual(["B"])
  expect(container.querySelector("[data-bulk-count]")?.textContent).toBe("1")
  await vi.waitFor(() => expect(state.list.mock.calls.length).toBeGreaterThan(callsBefore))
})

it("pins C9 activity, deal and contact More filters into query rules and shows per-actor field reasons", async () => {
  state.filterFieldsOverride = {
    fields: [
      { key: "name", label: "Company name", group: "Company information", type: "text", operators: ["contains"], available: true, reason: null },
      { key: "last_activity_at", label: "Last engagement date", group: "Company activity", type: "date", operators: ["relative", "between", "after", "before"], available: true, reason: null },
      { key: "contact_count", label: "Associated contacts", group: "Company information", type: "number", operators: ["between", "greater_or_equal", "less_or_equal"], available: true, reason: null },
      { key: "deal_count", label: "Associated deals", group: "Deal information", type: "number", operators: ["between"], available: false, reason: "Requires permission to view deals." },
    ],
    unavailable_groups: [
      { key: "activity", label: "Company activity", reason: "Meetings, emails and booking tools are not stored yet." },
      { key: "deals", label: "Deal information", reason: "Deal amounts span several currencies and no exchange-rate source exists." },
    ],
    date_presets: ["today", "this_week", "last_30_days"],
  }
  await page()

  const allMore = state.moreFilters.flatMap(group => group.items)
  const item = (id: string) => allMore.find(entry => entry.id === id)

  expect(item("last-engagement-date")).toMatchObject({ available: true, reason: null, type: "date" })
  expect(item("number-of-associated-contacts")).toMatchObject({ available: true, reason: null, type: "number" })
  expect(item("number-of-associated-deals")).toMatchObject({
    available: false,
    reason: "Requires permission to view deals.",
  })
  expect(item("recent-deal-amount")).toMatchObject({
    available: false,
    reason: "Deal amounts span several currencies and no exchange-rate source exists.",
  })

  await act(async () => state.onAddPinnedFilter?.("last-engagement-date"))
  await act(async () => state.onAddPinnedFilter?.("number-of-associated-contacts"))
  await act(async () => state.onAddPinnedFilter?.("number-of-associated-deals"))
  expect(state.filters.find(f => f.id === "number-of-associated-deals")).toBeUndefined()

  await act(async () => state.filters.find(f => f.id === "last-engagement-date")!.onChange("last_30_days"))
  await act(async () => state.filters.find(f => f.id === "number-of-associated-contacts")!.onChange({ min: 1, max: 10 }))

  await vi.waitFor(() => {
    const doc = JSON.stringify(state.list.mock.calls.at(-1)?.[0].filter)
    expect(doc).toContain('{"field":"last_activity_at","operator":"relative","value":"last_30_days"}')
    expect(doc).toContain('{"field":"contact_count","operator":"between","values":[1,10]}')
  })
})

it("parses Arabic digits in company number filters and shows an inline error without sending invalid bounds", async () => {
  const container = await page()

  await act(async () => state.onAddPinnedFilter?.("number-of-employees"))

  // Arabic-Indic and Persian bounds compile into JSON numeric filter bounds.
  await act(async () => {
    state.filters.find(f => f.id === "number-of-employees")!.onChange({ min: "١٢٣", max: "۵۰۰" })
  })

  await vi.waitFor(() => {
    const doc = JSON.stringify(state.list.mock.calls.at(-1)?.[0].filter)
    expect(doc).toContain('{"field":"employee_count","operator":"between","values":[123,500]}')
  })
  expect(container.querySelector('[role="alert"]')).toBeNull()

  // Ambiguous bound `1,5` is rejected: not sent in the query document and reported inline.
  await act(async () => {
    state.filters.find(f => f.id === "number-of-employees")!.onChange({ min: "1,5", max: "" })
  })

  await vi.waitFor(() => {
    const lastFilter = state.list.mock.calls.at(-1)?.[0].filter
    expect(JSON.stringify(lastFilter ?? null)).not.toContain("employee_count")
  })
  const alert = container.querySelector('[role="alert"]')
  expect(alert?.textContent).toContain("Invalid number filter")
  expect(alert?.textContent).toContain("Number of employees")
})
