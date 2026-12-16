import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { CrmFilterSidebar, type SidebarFilterConfig } from "./CrmFilterSidebar"
import type { GenericCrmFilters, DateRangeFilter } from "@/hooks/use-crm-filters"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const filters: GenericCrmFilters = { search: "", properties: {}, dateRanges: {}, numbers: {}, advancedFilters: [] }

/** One answerable filter and one the server cannot answer for, in the same flat config. */
const config: SidebarFilterConfig[] = [
  { id: "industry", label: "Industry", type: "property", options: ["Yes", "No"], available: true, reason: null },
  {
    id: "parent-company", label: "Parent company", type: "property", options: ["Yes", "No"],
    available: false, reason: "Parent companies are not stored yet.",
  },
]

const unavailableConfig = [{
  category: "Company Signals",
  items: [{
    id: "intent-signals-active", label: "Intent Signals active", type: "check" as const,
    available: false, reason: "Intent signals are not imported.",
  }],
}]

let dispose: (() => Promise<void>) | undefined

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: () => ({
      matches: false, addListener() {}, removeListener() {},
      addEventListener() {}, removeEventListener() {},
    }),
  })
  Object.defineProperty(window, "ResizeObserver", {
    configurable: true,
    value: class {
      observe() {} unobserve() {} disconnect() {}
    },
  })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
})

async function renderSidebar(options: {
  config?: SidebarFilterConfig[]
  applied?: GenericCrmFilters
  onUpdateText?: (id: string, value: string) => void
  onUpdateDate?: (id: string, value: DateRangeFilter) => void
  onUpdateCustomDateRange?: (id: string, bound: "from" | "to", value: string) => void
} = {}) {
  const applied = options.applied ?? filters
  const activeCount = Object.values(applied.properties).filter(values => values.length).length
    + Object.values(applied.dateRanges).filter(range => range && range !== "all").length
    + applied.advancedFilters.length
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => root.render(
    <CrmFilterSidebar
      open
      onOpenChange={() => {}}
      filters={applied}
      config={options.config ?? config}
      unavailableConfig={unavailableConfig}
      onToggleProperty={() => {}}
      onUpdateNumber={() => {}}
      onUpdateText={options.onUpdateText}
      onUpdateDate={options.onUpdateDate}
      onUpdateCustomDateRange={options.onUpdateCustomDateRange}
      onClearAll={() => {}}
      onAddAdvancedFilter={() => {}}
      onRemoveAdvancedFilter={() => {}}
      activeFilterCount={activeCount}
    />
  ))
  return container
}

const buttonWith = (container: HTMLElement, label: string) =>
  [...container.ownerDocument.querySelectorAll("button")].find(button => button.textContent?.trim() === label)

it("lists the inventory the server cannot answer for with the server's own reason", async () => {
  const container = await renderSidebar()

  const section = buttonWith(container, "Not available yet (1)")
  expect(section).not.toBeUndefined()
  await act(async () => section?.click())

  expect(document.body.textContent).toContain("Company Signals")
  expect(document.body.textContent).toContain("Intent signals are not imported.")
  expect(document.body.textContent).toContain("Industry")
})

it("renders a filter the server rejects as a reason, not as an operable control", async () => {
  const container = await renderSidebar()

  // Only Industry's Yes/No pair is operable; Parent company contributes no checkbox at all.
  expect(document.querySelectorAll('[role="checkbox"]')).toHaveLength(2)
  await act(async () => buttonWith(container, "Parent company")?.click())
  expect(document.body.textContent).toContain("Parent companies are not stored yet.")
})

it("keeps an unavailable filter out of the custom-filter list", async () => {
  const container = await renderSidebar()
  const buttonsNamed = (label: string) =>
    [...document.querySelectorAll("button")].filter(button => button.textContent?.trim() === label)

  // Collapsed section headers are the only buttons before the add list is opened.
  expect(buttonsNamed("Parent company")).toHaveLength(1)
  const addSection = buttonWith(container, "Add a custom filter")
  expect(addSection).not.toBeUndefined()
  await act(async () => addSection?.click())

  // The answerable filter gains an add entry; the unavailable one must not.
  expect(buttonsNamed("Industry")).toHaveLength(2)
  expect(buttonsNamed("Parent company")).toHaveLength(1)
})

it("edits a text filter the server can narrow with contains", async () => {
  const onUpdateText = vi.fn()
  const container = await renderSidebar({
    config: [{ id: "city", label: "City", type: "text", available: true, reason: null }],
    onUpdateText,
  })

  await act(async () => buttonWith(container, "City")?.click())
  const input = document.querySelector('input[aria-label="City contains"]') as HTMLInputElement
  expect(input).not.toBeNull()
  await act(async () => {
    // React tracks the previous value, so the native setter has to be used before the event.
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")!.set!.call(input, "Cairo")
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })

  expect(onUpdateText).toHaveBeenLastCalledWith("city", "Cairo")
})

it("offers the quick date presets the server resolves instead of a dead custom box", async () => {
  const onUpdateDate = vi.fn()
  const container = await renderSidebar({
    config: [{ id: "createDate", label: "Create date", type: "date", available: true, reason: null }],
    onUpdateDate,
  })

  await act(async () => buttonWith(container, "Create date")?.click())
  const select = document.querySelector('select[aria-label="Create date"]') as HTMLSelectElement
  expect([...select.options].map(option => option.value)).toEqual(
    ["all", "today", "this_week", "this_month", "last_30", "last_90"])

  await act(async () => {
    select.value = "this_week"
    select.dispatchEvent(new Event("change", { bubbles: true }))
  })
  expect(onUpdateDate).toHaveBeenLastCalledWith("createDate", "this_week")
})

it("clears an applied date chip back to all instead of leaving it applied", async () => {
  const onUpdateDate = vi.fn()
  await renderSidebar({
    config: [{ id: "createDate", label: "Create date", type: "date", available: true, reason: null }],
    applied: { ...filters, dateRanges: { createDate: "this_week" } },
    onUpdateDate,
  })

  const chip = [...document.querySelectorAll("span")]
    .find(node => node.textContent?.includes("Create date: this week"))
  expect(chip).toBeDefined()
  await act(async () => (chip!.querySelector("button") as HTMLButtonElement).click())
  expect(onUpdateDate).toHaveBeenLastCalledWith("createDate", "all")
})

it("shows an id-backed selection by its label in the applied chip", async () => {
  await renderSidebar({
    config: [{
      id: "lifecycle-stage", label: "Lifecycle stage", type: "property",
      options: [{ value: "lead", label: "Lead" }], available: true, reason: null,
    }],
    applied: { ...filters, properties: { "lifecycle-stage": ["lead"] } },
  })

  expect(document.body.textContent).toContain("Lifecycle stage: Lead")
  expect(document.body.textContent).not.toContain("Lifecycle stage: lead")
})

it("keeps a filter the document builder cannot translate out of the add list", async () => {
  const container = await renderSidebar({
    config: [
      { id: "industry", label: "Industry", type: "property", options: ["Yes", "No"], available: true, reason: null },
      {
        id: "owner", label: "Company owner", type: "property", options: ["Omar"],
        available: true, reason: null, addable: false,
      },
    ],
  })
  const buttonsNamed = (label: string) =>
    [...document.querySelectorAll("button")].filter(button => button.textContent?.trim() === label)

  await act(async () => buttonWith(container, "Add a custom filter")?.click())

  expect(buttonsNamed("Industry")).toHaveLength(2)
  expect(buttonsNamed("Company owner")).toHaveLength(1)
})

it("exposes custom date range inputs only when onUpdateCustomDateRange is opted in", async () => {
  const onUpdateDate = vi.fn()
  const onUpdateCustomDateRange = vi.fn()
  const container = await renderSidebar({
    config: [{ id: "createDate", label: "Create date", type: "date", available: true, reason: null }],
    applied: {
      ...filters,
      dateRanges: { createDate: "custom" },
      customDateRanges: { createDate: { from: "2026-05-01", to: "2026-05-10" } },
    },
    onUpdateDate,
    onUpdateCustomDateRange,
  })

  await act(async () => buttonWith(container, "Create date")?.click())
  const select = document.querySelector('select[aria-label="Create date"]') as HTMLSelectElement
  expect([...select.options].map(option => option.value)).toEqual(
    ["all", "today", "this_week", "this_month", "last_30", "last_90", "custom"])

  const fromInput = document.querySelector('input[aria-label="Create date from"]') as HTMLInputElement
  const toInput = document.querySelector('input[aria-label="Create date to"]') as HTMLInputElement
  expect(fromInput?.value).toBe("2026-05-01")
  expect(toInput?.value).toBe("2026-05-10")

  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")!.set!.call(fromInput, "2026-05-02")
    fromInput.dispatchEvent(new Event("input", { bubbles: true }))
  })
  expect(onUpdateCustomDateRange).toHaveBeenLastCalledWith("createDate", "from", "2026-05-02")

  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")!.set!.call(toInput, "2026-05-15")
    toInput.dispatchEvent(new Event("input", { bubbles: true }))
  })
  expect(onUpdateCustomDateRange).toHaveBeenLastCalledWith("createDate", "to", "2026-05-15")

  // Chip displays the chosen custom range and clears back to all.
  const chip = [...document.querySelectorAll("span")]
    .find(node => node.textContent?.includes("Create date: From 2026-05-01 to 2026-05-10"))
  expect(chip).toBeDefined()
  await act(async () => (chip!.querySelector("button") as HTMLButtonElement).click())
  expect(onUpdateDate).toHaveBeenLastCalledWith("createDate", "all")
})

it("renders one-sided custom range chips and warns on inverted bounds", async () => {
  const container = await renderSidebar({
    config: [
      { id: "createDate", label: "Create date", type: "date", available: true, reason: null },
      { id: "last-modified-date", label: "Last modified date", type: "date", available: true, reason: null },
    ],
    applied: {
      ...filters,
      dateRanges: { createDate: "custom", "last-modified-date": "custom" },
      customDateRanges: {
        createDate: { from: "2026-05-01" },
        "last-modified-date": { to: "2026-05-10" },
      },
    },
    onUpdateDate: () => {},
    onUpdateCustomDateRange: () => {},
  })

  expect(document.body.textContent).toContain("Create date: From 2026-05-01")
  expect(document.body.textContent).toContain("Last modified date: Until 2026-05-10")

  await dispose?.()
  dispose = undefined
  const invertedContainer = await renderSidebar({
    config: [{ id: "createDate", label: "Create date", type: "date", available: true, reason: null }],
    applied: {
      ...filters,
      dateRanges: { createDate: "custom" },
      customDateRanges: { createDate: { from: "2026-05-10", to: "2026-05-01" } },
    },
    onUpdateDate: () => {},
    onUpdateCustomDateRange: () => {},
  })
  await act(async () => buttonWith(invertedContainer, "Create date")?.click())
  expect(document.body.textContent).toContain("End date must be on or after start date")
  expect(container).toBeDefined()
})
