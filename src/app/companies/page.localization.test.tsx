import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { Company } from "@/lib/types/crm"
import { toast } from "sonner"
import type { GenericActiveFilter } from "@/components/crm/CrmFilterBar"
import type { PropertyFromDB } from "@/hooks/use-properties"

/**
 * L3 acceptance: the account language may change every label, but never the list request, the
 * lifecycle parameter, the selection or the page. The fixture answers one page of rows and records
 * each query argument, so the two languages are compared on the exact document that reaches the
 * service; one test switches the language in place, inside a page that already has a page number
 * and a selection, instead of remounting it.
 */
const state = vi.hoisted(() => ({
  language: 'en' as 'en' | 'ar',
  rows: [
    { id: "A", name: "Alpha", industry: "Software", created_at: "2026-10-30", updated_at: "2026-10-30" },
    { id: "B", name: "Beta", created_at: "2026-10-30", updated_at: "2026-10-30" },
  ] as unknown as Company[],
  owners: [{ id: "member-A", clerk_user_id: "clerk-A", first_name: "Omar", last_name: "Ali" }],
  query: vi.fn(),
  update: vi.fn(),
  filterBar: null as null | {
    language?: string; dir?: string; placeholder?: string
    filters: GenericActiveFilter[]; onOpen: () => void
  },
  viewMode: 'table' as 'table' | 'board',
  /** What the language switcher in the account settings would call after the server confirms it. */
  applyLanguage: null as null | ((language: string) => void),
  table: null as null | {
    headers: string[]
    columns: CapturedColumn[]
    pagination: { page: number; onPageChange: (page: number) => void } | undefined
    onUpdateCell: (row: Company, columnId: string, value: string | number | boolean | null) => Promise<void>
  },
  board: null as null | { columns: { label: string }[]; card: React.ReactNode },
}))

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }))
// The board is the one dynamic component whose props matter here: it is answered by a stub that
// renders its own card renderer, so the card's labels are read without dnd-kit.
vi.mock("next/dynamic", () => ({
  default: () => (props: { renderCard?: (row: Company) => React.ReactNode; columns?: { label: string }[]; data?: Company[] }) => {
    if (!props.renderCard || !props.data?.length) return null
    state.board = { columns: props.columns ?? [], card: props.renderCard(props.data[0]) }
    return <div data-board>{props.renderCard(props.data[0])}</div>
  },
}))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "workspace", userRole: "owner", user: { id: "user" }, loading: false }),
}))
vi.mock("@/hooks/use-permissions", () => ({ usePermissions: () => ({ canCreate: true, canEdit: true }) }))
vi.mock("@/hooks/use-properties", () => ({
  useProperties: () => ({ properties: [] as PropertyFromDB[] }),
  propertiesToGroups: () => [],
  propertiesToColumnDefs: () => [],
}))
vi.mock("@/hooks/use-lifecycle-stages", () => ({
  // Ids and labels deliberately differ, so a label leaking into the query stays visible.
  useLifecycleStages: () => ({
    stages: [
      { id: "lead", name: "Lead", color: "#111111", order: 1 },
      { id: "customer", name: "Customer", color: "#222222", order: 2 },
    ],
    error: null, loading: false,
  }),
}))
vi.mock("@/hooks/use-panel-cards", () => ({
  usePanelCards: () => ({ tableSettings: { pagination: 25 }, saveTableSettings: vi.fn() }),
}))
vi.mock("@/services/personal-profile", () => ({
  personalProfileService: { get: async () => ({ language: state.language }) },
}))
vi.mock("@/services/auth", () => ({ authService: { listProfiles: async () => ({ data: state.owners }) } }))
vi.mock("@/services/companies", () => ({
  companiesService: {
    getAll: state.query,
    update: state.update,
    // The catalog is the server's own statement of what can be filtered; the activity group has no
    // data source yet and is reported with the sentence the API sends.
    getFilterFields: async () => ({ data: {
      fields: ['name', 'city', 'created_at', 'lifecycle_stage'].map(key => ({
        key, label: key, group: 'Company information', type: 'text', operators: ['contains'], available: true, reason: null,
      })),
      unavailable_groups: [{
        key: 'activity', label: 'Company activity',
        reason: 'Calls, meetings, tasks and sequences are not stored yet.',
      }],
      date_presets: ['today', 'this_week'],
    }, error: null }),
  },
}))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))
vi.mock("@/lib/audit", () => ({ logAudit: vi.fn() }))
vi.mock("@/components/crm/CrmPageLayout", () => ({
  CrmPageLayout: ({ children, lang, dir }: { children: React.ReactNode; lang?: string; dir?: string }) =>
    <div lang={lang} dir={dir}>{children}</div>,
  CrmPageHeader: ({ children, title, actions }: { children: React.ReactNode; title: string; actions?: React.ReactNode }) =>
    <header><h1>{title}</h1>{children}{actions}</header>,
  CrmPageContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))
// The tab chrome is localized by CrmTabs itself; here only the labels the page computes matter.
vi.mock("@/components/crm/CrmTabs", () => ({
  CrmTabs: ({ items }: { items: { id: string; label: string }[] }) =>
    <nav>{items.map(item => <span key={item.id} data-tab={item.id}>{item.label}</span>)}</nav>,
}))
vi.mock("@/components/crm/CrmFilterBar", () => ({
  CrmFilterBar: (props: {
    language?: string; dir?: string; placeholder?: string
    activeFilters: GenericActiveFilter[]; onAdvancedFilterClick: () => void
    viewMode: 'table' | 'board'; onViewModeChange: (mode: 'table' | 'board') => void
  }) => {
    state.filterBar = {
      language: props.language, dir: props.dir, placeholder: props.placeholder,
      filters: props.activeFilters, onOpen: props.onAdvancedFilterClick,
    }
    state.viewMode = props.viewMode
    return (
      <>
        <button data-open-filters onClick={props.onAdvancedFilterClick}>Filters</button>
        <button data-to-board={props.viewMode} onClick={() => props.onViewModeChange('board')}>Board</button>
      </>
    )
  },
}))
vi.mock("@/components/crm/CrmDataTable", () => ({
  CrmDataTable: (props: {
    data: Company[]; columns: { header?: unknown }[]; onToggleOne: (id: string) => void
    serverPagination?: { page: number; onPageChange: (page: number) => void }
    onUpdateCell: (row: Company, columnId: string, value: string | number | boolean | null) => Promise<void>
  }) => {
    state.table = {
      headers: props.columns.map(column => typeof column.header === "string" ? column.header : ""),
      // The cells are rendered by the test itself, so the labels inside them are checkable too.
      columns: props.columns as unknown as CapturedColumn[],
      pagination: props.serverPagination,
      onUpdateCell: props.onUpdateCell,
    }
    return <div>{props.data.map(row =>
      <button key={row.id} data-row={row.id} onClick={() => props.onToggleOne(row.id)}>{row.name}</button>
    )}</div>
  },
}))
vi.mock("@/components/crm/BulkActionToolbar", () => ({
  BulkActionToolbar: ({ count }: { count: number }) => <output data-bulk-count>{count}</output>,
}))

import CompaniesPage from "./page"
import { SettingsLanguageProvider, useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"

/** One column exactly as the table received it: only the parts a test needs to read. */
type CapturedColumn = {
  id?: string
  header?: unknown
  cell?: unknown
}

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
  state.query.mockReset()
  state.update.mockReset()
  state.filterBar = null
  state.viewMode = 'table'
  state.applyLanguage = null
  state.table = null
  state.board = null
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

/** Answers one page of rows with the aggregates and scope counts the summary bar reads. */
function answer() {
  state.query.mockImplementation(async () => ({
    data: state.rows, error: null,
    meta: {
      page: 1, limit: 25, total: state.rows.length,
      counts: { all: 2, mine: 2, new_today: 2 }, workspaceTotal: 2, viewTotal: state.rows.length,
      summary: { duplicates: 0, unassigned: 0, no_industry: 1 },
    },
  }))
}

/** Renders the page in the requested language and returns it once the provider and query settled. */
async function open(language: 'en' | 'ar') {
  // One page per test at a time; switching language mid-test goes through `applyLanguage`, never a
  // second root, so the page number and the selection are the ones that survive the change.
  await dispose?.()
  state.language = language
  state.query.mockClear()
  const container = await render(
    <SettingsLanguageProvider scoped={false}>
      <LanguageSwitch />
      <CompaniesPage />
    </SettingsLanguageProvider>
  )
  await vi.waitFor(() => expect(state.query).toHaveBeenCalled())
  const expectedTab = language === 'ar' ? 'كل الشركات' : 'All companies'
  await vi.waitFor(() => expect(container.querySelector('[data-tab="all"]')?.textContent).toBe(expectedTab))
  return { container, request: state.query.mock.calls.at(-1)?.[0] }
}

/** Exposes the confirmed-language setter the account settings use after a successful save. */
function LanguageSwitch() {
  const { applyLanguage } = useSettingsLanguage()
  React.useEffect(() => { state.applyLanguage = applyLanguage }, [applyLanguage])
  return null
}

/** Renders one captured cell the way the table would, so the test reads the cell's own text. */
async function renderCell(column: CapturedColumn, company: Company) {
  const cell = column.cell as (context: {
    row: { original: Company; getValue: (id: string) => unknown }
  }) => React.ReactNode
  const node = cell({
    row: {
      original: company,
      // The factory asks by column id while the accessor is `created_at`; both resolve to the row.
      getValue: (id) => id === "createDate"
        ? company.created_at
        : (company as unknown as Record<string, unknown>)[id],
    },
  })
  const container = document.createElement("div")
  const root = createRoot(container)
  await act(async () => root.render(<>{node}</>))
  const value = container.textContent ?? ""
  await act(async () => root.unmount())
  return value
}

it("sends the identical list query in Arabic and keeps the records untouched", async () => {
  answer()
  const english = await open('en')
  const arabic = await open('ar')

  // The request document, the sort and the page size are language independent.
  expect(arabic.request).toEqual(english.request)
  // Row names come from the workspace and never pass through the dictionary.
  expect(state.rows.map(row => row.name)).toEqual(["Alpha", "Beta"])
})

it("localizes the page root, the header, the tabs, the summary and the column headers", async () => {
  answer()
  const { container } = await open('ar')

  expect(container.querySelector('[dir="rtl"]')).not.toBeNull()
  expect(container.querySelector('h1')?.textContent).toBe('الشركات')
  expect(container.textContent).toContain('إضافة شركات')
  expect(container.querySelector('[data-tab="all"]')?.textContent).toBe('كل الشركات')
  // The summary chips read the dictionary instead of printing their English keys.
  expect(container.textContent).toContain('بلا قطاع')
  expect(container.textContent).not.toContain('no industry')
  // Column headers are computed by the page's own column factory.
  expect(state.table?.headers).toContain('اسم الشركة')
  expect(state.table?.headers).toContain('مسؤول الشركة')
  expect(state.table?.headers).not.toContain('Company name')
  // Portals render outside the page root, so the filter bar receives the language itself; the
  // placeholder stays a key because CrmFilterBar translates it on render.
  expect(state.filterBar?.language).toBe('ar')
  expect(state.filterBar?.dir).toBe('rtl')
  expect(state.filterBar?.placeholder).toBe('Search companies...')
})

it("keeps the English page unchanged when the account language is English", async () => {
  answer()
  const { container } = await open('en')

  expect(container.querySelector('[dir="ltr"]')).not.toBeNull()
  expect(container.querySelector('h1')?.textContent).toBe('Companies')
  expect(container.querySelector('[data-tab="all"]')?.textContent).toBe('All companies')
  expect(container.textContent).toContain('no industry')
  expect(state.table?.headers).toContain('Company name')
})

it("formats the create-date cell in the account language, not only its header", async () => {
  answer()
  // ``CrmDateCell`` needs a date far enough back to print the absolute form instead of a relative one.
  const company = { id: "C", name: "Gamma", created_at: "2026-01-02", updated_at: "2026-01-02" } as unknown as Company

  await open('ar')
  const arabic = await renderCell(state.table!.columns.find(column => column.id === "createDate")!, company)
  expect(arabic).toContain('يناير')
  expect(arabic).toContain('2026')
  expect(arabic).not.toContain('Jan')

  // The same factory in English keeps its previous output, so the cell did not change for others.
  await open('en')
  const english = await renderCell(state.table!.columns.find(column => column.id === "createDate")!, company)
  expect(english).toBe('Jan 2, 2026')
})

it("switches the language without losing the page, the selection or the query", async () => {
  answer()
  const { container } = await open('en')
  const dateChip = () => state.filterBar!.filters.find(filter => filter.id === "createDate")!

  await act(async () => dateChip().onChange("this_week"))
  await vi.waitFor(() => expect(JSON.stringify(state.query.mock.calls.at(-1)?.[0].filter))
    .toContain('{"field":"created_at","operator":"relative","value":"this_week"}'))
  const appliedFilter = state.query.mock.calls.at(-1)?.[0].filter

  // A page belongs to the query: move off page 1 and select a row before the language changes.
  await act(async () => state.table!.pagination!.onPageChange(2))
  await vi.waitFor(() => expect(state.table!.pagination!.page).toBe(2))
  await act(async () => (container.querySelector("[data-row=A]") as HTMLButtonElement).click())
  expect(container.querySelector("[data-bulk-count]")?.textContent).toBe("1")
  expect(dateChip().label).toBe('Create date')
  // The request that produced the page on screen; it must still be the last one after the switch.
  const pageTwoRequest = state.query.mock.calls.at(-1)?.[0]

  // The account language changes on the same root, exactly as the settings screen applies it.
  const requestsBeforeSwitch = state.query.mock.calls.length
  await act(async () => state.applyLanguage!('ar'))

  // The switch is a display-only change: no request, same page, same selection, same document.
  expect(state.query.mock.calls.length).toBe(requestsBeforeSwitch)
  expect(state.query.mock.calls.at(-1)?.[0]).toBe(pageTwoRequest)
  expect(state.table!.pagination!.page).toBe(2)
  expect(container.querySelector("[data-bulk-count]")?.textContent).toBe("1")
  expect(dateChip().label).toBe('تاريخ الإنشاء')
  expect(dateChip().value).toBe('this_week')
  expect(container.querySelector('[data-tab="all"]')?.textContent).toBe('كل الشركات')

  // Clearing the date works after the switch, and the rule is gone in the same way.
  await act(async () => dateChip().onChange("all"))
  await vi.waitFor(() => expect(state.query.mock.calls.at(-1)?.[0].filter).toBeNull())

  // Back to English: the same chip and the very same document as the first request.
  await act(async () => state.applyLanguage!('en'))
  expect(dateChip().label).toBe('Create date')
  await act(async () => dateChip().onChange("this_week"))
  await vi.waitFor(() => expect(state.query.mock.calls.at(-1)?.[0].filter).toEqual(appliedFilter))
})

it("keeps lifecycle on its own list parameter and never in the document", async () => {
  answer()
  const { container } = await open('ar')
  await act(async () => (container.querySelector("[data-open-filters]") as HTMLButtonElement).click())

  // The stage name is workspace data, so the picker still shows "Lead" in Arabic.
  const lead = [...document.querySelectorAll("label")].find(node => node.textContent?.trim() === "Lead")
  expect(lead).toBeDefined()
  await act(async () => (lead!.querySelector('[role="checkbox"]') as HTMLButtonElement).click())

  await vi.waitFor(() => {
    const sent = state.query.mock.calls.at(-1)?.[0]
    expect(sent.lifecycleStages).toEqual(["lead"])
    expect(JSON.stringify(sent.filter ?? null)).not.toContain("lifecycle_stage")
    expect(JSON.stringify(sent.filter ?? null)).not.toContain("Lead")
  })
})

it("localizes the Sidebar chrome and the reason a filter is unavailable", async () => {
  answer()
  const { container } = await open('ar')
  await act(async () => (container.querySelector("[data-open-filters]") as HTMLButtonElement).click())

  const text = () => document.body.textContent ?? ""
  expect(text()).toContain('عوامل التصفية المتقدمة')
  expect(text()).toContain('إعادة تعيين الكل')
  expect(text()).toContain('تطبيق الفلاتر')

  // The unavailable section is collapsed; opening it shows the catalog's own sentence, translated
  // because the dictionary owns that sentence.
  const section = [...document.querySelectorAll("button")]
    .find(node => node.textContent?.includes('غير متاح بعد'))
  expect(section).toBeDefined()
  await act(async () => section!.click())
  await vi.waitFor(() => expect(text()).toContain('نشاط الشركة'))
  expect(text()).toContain('المكالمات والاجتماعات والمهام والتسلسلات غير مخزنة بعد.')
  expect(text()).not.toContain('Calls, meetings, tasks and sequences are not stored yet.')
})

it("shows the default operator of a custom filter in Arabic and still sends its code", async () => {
  answer()
  const { container } = await open('ar')
  await act(async () => (container.querySelector("[data-open-filters]") as HTMLButtonElement).click())

  // The sidebar adds a custom condition with `is_known`; that word is on a live path, not an
  // unknown server code, so it has to be translated.
  const section = [...document.querySelectorAll("button")]
    .find(node => node.textContent?.trim() === 'إضافة فلتر مخصص')
  expect(section).toBeDefined()
  await act(async () => section!.click())
  const item = [...section!.parentElement!.querySelectorAll("button")].find(node => node !== section)!
  const property = item.textContent!.trim()
  await act(async () => item.click())

  await vi.waitFor(() => expect(document.body.textContent).toContain(`${property}: معروف`))
  expect(document.body.textContent).not.toContain('is known')
  // Only the visible word changed: the query still carries the operator the AST map sends.
  await vi.waitFor(() => expect(JSON.stringify(state.query.mock.calls.at(-1)?.[0].filter))
    .toContain('"operator":"is_not_empty"'))
})

it("words a failed query by its status and code, not by the English sentence", async () => {
  const failure = { message: 'Company was modified by someone else.', status: 409, code: 'version_conflict' }
  state.query.mockImplementation(async () => ({
    data: [], error: failure,
    meta: { page: 1, limit: 25, total: 0, counts: { all: 0, mine: 0, new_today: 0 } },
  }))

  const arabic = await open('ar')
  await vi.waitFor(() => expect(arabic.container.textContent)
    .toContain('عُدّل هذا السجل في مكان آخر. أعد تحميله ثم أعد المحاولة.'))
  // The sentence is chosen by the machine meaning, so the API's own English text is never printed.
  expect(arabic.container.textContent).not.toContain(failure.message)

  const english = await open('en')
  await vi.waitFor(() => expect(english.container.textContent).toContain(failure.message))
})

it("localizes the board card and its unassigned column without touching the row data", async () => {
  answer()
  const { container } = await open('ar')
  // The board is reachable through the filter bar's view switch, exactly as the page wires it.
  await act(async () => (container.querySelector("[data-to-board]") as HTMLButtonElement).click())
  await vi.waitFor(() => expect(state.viewMode).toBe('board'))
  await vi.waitFor(() => expect(state.board).not.toBeNull())

  // Stage names are workspace data, so only the empty column is translated.
  const labels = state.board!.columns.map(column => column.label)
  expect(labels).toContain('Lead')
  expect(labels).toContain('غير معيّن')

  const card = container.querySelector("[data-board]")
  expect(card?.textContent).toContain('النطاق:')
  expect(card?.textContent).toContain('بلا نطاق')
  expect(card?.textContent).toContain('غير معيّن')
  // The row's own values are printed as stored, never translated.
  expect(card?.textContent).toContain('Alpha')
  expect(card?.textContent).toContain('Software')
})

it("words a refused inline edit by its conflict code instead of a generic sentence", async () => {
  answer()
  state.update.mockResolvedValue({ data: null, error: {
    message: "The company changed. Reload it before saving.", status: 409, code: "version_conflict",
  } })
  await open('ar')
  await vi.waitFor(() => expect(state.table).not.toBeNull())
  await act(async () => { await state.table!.onUpdateCell(state.rows[0], 'name', 'Gamma') })

  // The toast is the only report of a refused edit, so it must carry the conflict, in Arabic.
  expect(vi.mocked(toast.error)).toHaveBeenCalledWith('عُدّل هذا السجل في مكان آخر. أعد تحميله ثم أعد المحاولة.')
  expect(vi.mocked(toast.error).mock.calls.flat())
    .not.toContain("The company changed. Reload it before saving.")
  expect(toast.success).not.toHaveBeenCalled()
})

it("keeps the server's own sentence on the English edit failure", async () => {
  answer()
  state.update.mockResolvedValue({ data: null, error: {
    message: "The company changed. Reload it before saving.", status: 409, code: "version_conflict",
  } })
  await open('en')
  await vi.waitFor(() => expect(state.table).not.toBeNull())
  await act(async () => { await state.table!.onUpdateCell(state.rows[0], 'name', 'Gamma') })

  expect(toast.error).toHaveBeenCalledWith("The company changed. Reload it before saving.")
})
