import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { createTable, getCoreRowModel, type ColumnDef } from "@tanstack/react-table"
import type { Company } from "@/lib/types/crm"
import type { GenericActiveFilter } from "@/components/crm/CrmFilterBar"
import type { PropertyFromDB } from "@/hooks/use-properties"

const state = vi.hoisted(() => ({
  rows: [
    { id: "A", name: "Alpha", industry: "Software", created_at: "2026-10-30", updated_at: "2026-10-30" },
    { id: "B", name: "Beta", created_at: "2026-10-30", updated_at: "2026-10-30" },
  ] as Company[],
  owners: [
    { id: "member-A", first_name: "Omar", last_name: "Ali", role: "member" },
    { id: "member-B", first_name: "Omar", last_name: "Ali", role: "member" },
  ],
  properties: [] as PropertyFromDB[],
  list: vi.fn(),
  /** The member's stored table preference (C5); empty is "nothing saved yet". */
  tablePreferences: {} as Record<string, unknown>,
  columns: [] as ColumnDef<Company>[],
  filters: [] as GenericActiveFilter[],
  realtime: null as null | {
    workspaceId: string | null
    resources: string[]
    onChange: (update: { resources: string[]; resync: boolean }) => void
    onStatus?: (status: "connecting" | "connected" | "reconnecting" | "disconnected" | "revoked") => void
  },
  editing: null as null | ((editing: boolean) => void),
  scopes: { companies: "all", exports: "all" } as Record<string, string>,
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
vi.mock("next/dynamic", () => ({ default: () => () => null }))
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
vi.mock("@/services/companies", () => ({ companiesService: {
  getAll: state.list,
  export: state.exportFile,
  // The catalog only narrows what the page is willing to send; these fields exist on the server.
  getFilterFields: async () => ({ data: {
    fields: ['name', 'city', 'industry', 'created_at', 'lifecycle_stage'].map(key => ({
      key, label: key, group: 'Company information', type: 'text', operators: ['contains'], available: true, reason: null,
    })),
    unavailable_groups: [{ key: 'activity', label: 'Company activity', reason: 'Calls, meetings, tasks and sequences are not stored yet.' }],
    date_presets: ['today', 'this_week'],
  }, error: null }),
} }))
vi.mock("@/services/auth", () => ({ authService: { listProfiles: async () => ({ data: state.owners }) } }))
vi.mock("@/components/crm/CrmFilterBar", () => ({ CrmFilterBar: (props: {
  activeFilters: GenericActiveFilter[]; onAdvancedFilterClick: () => void; onExportClick?: () => void
}) => {
  state.filters = props.activeFilters
  state.exportClick = props.onExportClick
  return <button data-open-filters onClick={props.onAdvancedFilterClick}>Filters</button>
} }))
vi.mock("@/components/crm/CrmTabs", () => ({ CrmTabs: () => null }))
vi.mock("@/components/crm/CrmPageLayout", () => ({
  CrmPageLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CrmPageHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CrmPageContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))
vi.mock("@/components/crm/CrmDataTable", () => ({ CrmDataTable: (props: {
  data: Company[]; columns: ColumnDef<Company>[]; onToggleOne: (id: string) => void
  onEditingChange?: (editing: boolean) => void
}) => {
  state.columns = props.columns
  state.editing = props.onEditingChange ?? null
  return <div>{props.data.map(row =>
    <button key={row.id} data-row={row.id} onClick={() => props.onToggleOne(row.id)}>{row.name}</button>
  )}</div>
} }))
vi.mock("@/components/crm/BulkActionToolbar", () => ({
  BulkActionToolbar: ({ count, onExport }: { count: number; onExport?: () => void }) => {
    state.bulkExport = onExport
    return <output data-bulk-count>{count}</output>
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
  state.properties = []
  state.columns = []
  state.filters = []
  state.realtime = null
  state.editing = null
  state.scopes = { companies: "all", exports: "all" }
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
  expect(table.getColumn("name")?.getCanSort()).toBe(true)
  for (const id of ["score", "owner", "size", "lifecycle_stage"]) {
    expect(table.getColumn(id)?.getCanSort(), id).toBe(false)
  }
})

it("keeps duplicate owner names distinct and accepts the complete quick-filter selection", async () => {
  await page()
  const owner = () => state.filters.find(filter => filter.id === "owner")!
  await vi.waitFor(() => expect(owner().options).toHaveLength(2))
  expect(owner().options?.map(option => typeof option === "string" ? option : option.value))
    .toEqual(["member-A", "member-B"])
  const labels = owner().options?.map(option => typeof option === "string" ? option : option.label)
  expect(new Set(labels).size).toBe(2)
  await act(async () => owner().onChange(["member-A"]))
  expect(state.list.mock.calls.at(-1)?.[0].ownerIds).toEqual(["member-A"])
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

  // The quick date presets resolve on the server; "custom" is deliberately not offered.
  await act(async () => section("Create date").click())
  const select = document.querySelector('select[aria-label="Create date"]') as HTMLSelectElement
  expect([...select.options].map(option => option.value)).not.toContain("custom")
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
