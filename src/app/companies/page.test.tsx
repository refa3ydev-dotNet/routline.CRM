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
  columns: [] as ColumnDef<Company>[],
  filters: [] as GenericActiveFilter[],
}))
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }))
vi.mock("next/dynamic", () => ({ default: () => () => null }))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "workspace", userRole: "owner", user: { id: "user" }, loading: false }),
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
vi.mock("@/hooks/use-panel-cards", () => ({ usePanelCards: () => ({
  tableSettings: { pagination: 25 }, saveTableSettings: vi.fn(),
}) }))
vi.mock("@/services/companies", () => ({ companiesService: {
  getAll: state.list,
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
  activeFilters: GenericActiveFilter[]; onAdvancedFilterClick: () => void
}) => {
  state.filters = props.activeFilters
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
}) => {
  state.columns = props.columns
  return <div>{props.data.map(row =>
    <button key={row.id} data-row={row.id} onClick={() => props.onToggleOne(row.id)}>{row.name}</button>
  )}</div>
} }))
vi.mock("@/components/crm/BulkActionToolbar", () => ({
  BulkActionToolbar: ({ count }: { count: number }) => <output data-bulk-count>{count}</output>,
}))

import CompaniesPage from "./page"
import { CrmFilterSidebar } from "@/components/crm/CrmFilterSidebar"
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined
beforeEach(() => {
  localStorage.clear()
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
  localStorage.setItem("crm_company_visible_columns", JSON.stringify(["select", "name", "score", "owner", "size", "lifecycle_stage"]))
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

