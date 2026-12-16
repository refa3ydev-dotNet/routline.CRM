import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { Company } from "@/lib/types/crm"
import { toast } from "sonner"
import type { GenericActiveFilter, MoreFilterCategory } from "@/components/crm/CrmFilterBar"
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
  tablePreferences: { pagination: 25 } as Record<string, unknown>,
  rows: [
    { id: "A", name: "Alpha", industry: "Software", created_at: "2026-10-30", updated_at: "2026-10-30", version: "AAAAAAAAB9A=" },
    { id: "B", name: "Beta", created_at: "2026-10-30", updated_at: "2026-10-30" },
  ] as unknown as Company[],
  owners: [{ id: "member-A", clerk_user_id: "clerk-A", first_name: "Omar", last_name: "Ali" }],
  query: vi.fn(),
  update: vi.fn(),
  filterBar: null as null | {
    language?: string; dir?: string; placeholder?: string
    filters: GenericActiveFilter[]; onOpen: () => void
    moreFilters?: MoreFilterCategory[]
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
  board: null as null | { data: Company[]; columns: { id: string; label: string; count?: number; nextPage?: number | null }[]; card: React.ReactNode
    onDragEnd?: (result: { active: string; over: string | null; overColumn?: string }) => void },
  /** The server board (C6); answers like the endpoint unless a test sets its own reply. */
  boardQuery: vi.fn(),
  /** Captures the realtime subscription callback so board tests can trigger a quiet refresh. */
  realtimeChange: null as null | ((update: { resources: string[]; resync: boolean }) => void),
}))

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }))
vi.mock("@/hooks/use-realtime-records", () => ({
  useRealtimeRecords: (options: { onChange?: (update: { resources: string[]; resync: boolean }) => void }) => {
    state.realtimeChange = options.onChange ?? null
  },
}))
// The board is the one dynamic component whose props matter here: it is answered by a stub that
// renders its own card renderer, so the card's labels are read without dnd-kit.
vi.mock("next/dynamic", () => ({
  default: () => (props: { renderCard?: (row: Company) => React.ReactNode; data?: Company[]
    columns?: { id: string; label: string; count?: number; nextPage?: number | null }[]
    renderFooter?: (items: Company[], column: { id: string; label: string }) => React.ReactNode
    onDragEnd?: (result: { active: string; over: string | null; overColumn?: string }) => void }) => {
    if (!props.renderCard || !props.data?.length) return null
    state.board = { data: props.data, columns: props.columns ?? [], card: props.renderCard(props.data[0]), onDragEnd: props.onDragEnd }
    return <div data-board>{props.renderCard(props.data[0])}
      {props.columns?.map(column => <div key={column.id} data-footer={column.id}>
        {props.renderFooter?.(props.data!.filter(row => String(row.lifecycle_stage) === column.id), column)}</div>)}</div>
  },
}))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "workspace", userRole: "owner", user: { id: "user" }, loading: false }),
}))
vi.mock("@/hooks/use-permissions", () => ({ usePermissions: () => ({ canCreate: true, canEdit: true }) }))
// Controls follow the server's evaluated matrix; "own" only covers the member's own companies.
const grants = vi.hoisted(() => ({ edit: "all" as string }))
vi.mock("@/hooks/use-effective-permissions", () => ({ useEffectivePermissions: () => ({
  loaded: true,
  memberId: "member-A",
  error: null,
  scopeOf: (resource: string, action: string) =>
    resource !== "companies" ? "none" : action === "edit" ? grants.edit : "all",
}) }))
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
vi.mock("@/services/table-preferences", () => ({ tablePreferencesService: {
  get: async () => ({ object_type: "companies", settings: state.tablePreferences, version: null, updated_at: null }),
  save: async (_type: string, settings: Record<string, unknown>) => ({ object_type: "companies", settings, version: "AAAAAAAAAAE=", updated_at: null }),
} }))
vi.mock("@/hooks/use-panel-cards", () => ({
  usePanelCards: () => ({ tableSettings: { pagination: 25 }, saveTableSettings: vi.fn() }),
}))
vi.mock("@/services/personal-profile", () => ({
  personalProfileService: { get: async () => ({ language: state.language }) },
}))
vi.mock("@/services/auth", () => ({ authService: { listProfiles: async () => ({ data: state.owners }) } }))
// The server board (C6) names its columns: an offered stage by its workspace name, "null" for
// companies without a stage. The rows here have no stage, so they all sit in that column.
function answerBoard() {
  state.boardQuery.mockImplementation(async () => ({
      columns: [
        { stage_id: "lead", label: "Lead", color: "#111111", available: true, count: 0, items: [], next_page: null },
        { stage_id: "null", label: "Unassigned", color: "#94A3B8", available: true, count: state.rows.length,
          items: state.rows, next_page: null },
      ],
      meta: { page: 1, limit: 20, total: state.rows.length, counts: { all: 2, mine: 2, new_today: 2 } },
      error: null,
  }))
}
vi.mock("@/services/companies", () => ({
  companyVersion: (company?: { version?: string } | null) => ({ ifMatch: company?.version ? `"${company.version}"` : undefined }),
  companiesService: {
    getAll: state.query,
    board: (...args: unknown[]) => state.boardQuery(...args),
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
  CrmTabs: ({ items }: { items: { id: string; label: string; count?: number }[] }) =>
    <nav>{items.map(item => <span key={item.id} data-tab={item.id} data-count={item.count}>{item.label}</span>)}</nav>,
}))
vi.mock("@/components/crm/CrmFilterBar", () => ({
  CrmFilterBar: (props: {
    language?: string; dir?: string; placeholder?: string
    activeFilters: GenericActiveFilter[]; onAdvancedFilterClick: () => void
    moreFilters?: MoreFilterCategory[]
    viewMode: 'table' | 'board'; onViewModeChange: (mode: 'table' | 'board') => void
  }) => {
    state.filterBar = {
      language: props.language, dir: props.dir, placeholder: props.placeholder,
      filters: props.activeFilters, onOpen: props.onAdvancedFilterClick,
      moreFilters: props.moreFilters,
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
  state.boardQuery.mockReset()
  state.realtimeChange = null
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
  answerBoard()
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
  expect(text()).toContain('الاجتماعات والحجوزات والتسلسلات وتتبع البريد الإلكتروني غير مخزنة بعد.')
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

/**
 * A refused save rejects with the sentence it reported (RefusedWrite), so the table keeps the typed
 * value in the cell and shows that reason beside it.
 */
async function refusedEdit(message: string) {
  await act(async () => {
    await expect(state.table!.onUpdateCell(state.rows[0], 'name', 'Gamma')).rejects.toMatchObject({ name: 'RefusedWrite', message })
  })
}

it("words a refused inline edit by its conflict code instead of a generic sentence", async () => {
  answer()
  state.update.mockResolvedValue({ data: null, error: {
    message: "The company changed. Reload it before saving.", status: 409, code: "version_conflict",
  } })
  await open('ar')
  await vi.waitFor(() => expect(state.table).not.toBeNull())
  await refusedEdit('عُدّل هذا السجل في مكان آخر. أعد تحميله ثم أعد المحاولة.')

  // The toast is the only report of a refused edit, so it must carry the conflict, in Arabic.
  // A conflict notice also carries the unsaved value and a Reload action; the sentence itself is checked here.
  expect(vi.mocked(toast.error)).toHaveBeenCalledWith('عُدّل هذا السجل في مكان آخر. أعد تحميله ثم أعد المحاولة.', expect.objectContaining({
    description: 'قيمتك غير المحفوظة: Gamma',
  }))
  expect(vi.mocked(toast.error).mock.calls.flat())
    .not.toContain("The company changed. Reload it before saving.")
  expect(toast.success).not.toHaveBeenCalled()
})

it("saves an inline edit with the edited row's own version as If-Match", async () => {
  answer()
  state.update.mockResolvedValue({ data: null, error: null })
  await open('en')
  await vi.waitFor(() => expect(state.table).not.toBeNull())
  await act(async () => { await state.table!.onUpdateCell(state.rows[0], 'name', 'Gamma') })

  // The version the user saw, never a newer one cached elsewhere: a change by someone else answers 412.
  expect(state.update).toHaveBeenCalledWith("A", { name: "Gamma" }, expect.any(String), { ifMatch: '"AAAAAAAAB9A="' })
})

it("does not save a row the member may not edit under an own scope", async () => {
  answer()
  grants.edit = "own"
  try {
    await open('en')
    await vi.waitFor(() => expect(state.table).not.toBeNull())
    // Row A has no owner, so it is not the member's own company.
    await refusedEdit("You don't have permission to edit companies")
    expect(state.update).not.toHaveBeenCalled()
    expect(toast.error).toHaveBeenCalledWith("You don't have permission to edit companies")
  } finally {
    grants.edit = "all"
  }
})

it("keeps the conflicting draft on screen with a Reload action instead of retrying", async () => {
  answer()
  state.update.mockResolvedValue({ data: null, error: {
    message: "The record changed. Reload it before saving.", status: 412, code: "version_conflict",
  } })
  await open('en')
  await vi.waitFor(() => expect(state.table).not.toBeNull())
  await refusedEdit('The record changed. Reload it before saving.')

  expect(state.update).toHaveBeenCalledTimes(1)
  const [message, options] = vi.mocked(toast.error).mock.calls.at(-1)! as [string, { description?: string; duration?: number; action?: { label: string } }]
  expect(message).toBe("The record changed. Reload it before saving.")
  expect(options.description).toBe("Your unsaved value: Gamma")
  expect(options.duration).toBe(Infinity)
  expect(options.action?.label).toBe("Reload")
  expect(toast.success).not.toHaveBeenCalled()
})

it("keeps the server's own sentence on the English edit failure", async () => {
  answer()
  state.update.mockResolvedValue({ data: null, error: {
    message: "The company changed. Reload it before saving.", status: 409, code: "version_conflict",
  } })
  await open('en')
  await vi.waitFor(() => expect(state.table).not.toBeNull())
  await refusedEdit('The company changed. Reload it before saving.')

  expect(toast.error).toHaveBeenCalledWith("The company changed. Reload it before saving.", expect.objectContaining({ duration: Infinity }))
})

it("builds the board from the server's whole counts, loads more per column and keeps a retired stage closed to drops", async () => {
  answer()
  const lead = { ...state.rows[0], lifecycle_stage: "lead" } as Company
  const old = { ...state.rows[1], lifecycle_stage: "old" } as Company
  const more = { ...state.rows[0], id: "C", name: "Gamma", lifecycle_stage: "lead" } as Company
  state.boardQuery.mockImplementation(async (query: { page?: number; stages?: string[] }) => ({
    columns: query.page === 2
      ? [{ stage_id: "lead", label: "Lead", color: "#111111", available: true, count: 45, items: [more], next_page: 3 }]
      : [
        { stage_id: "lead", label: "Lead", color: "#111111", available: true, count: 45, items: [lead], next_page: 2 },
        { stage_id: "old", label: "Old", color: "#71717A", available: false, count: 1, items: [old], next_page: null },
        { stage_id: "null", label: "Unassigned", color: "#94A3B8", available: true, count: 0, items: [], next_page: null },
      ],
    meta: { page: 1, limit: 20, total: 46, counts: { all: 46, mine: 46, new_today: 0 } },
    error: null,
  }))
  state.update.mockResolvedValue({ data: { ...lead, lifecycle_stage: null }, error: null })
  const { container } = await open('en')
  await act(async () => (container.querySelector("[data-to-board]") as HTMLButtonElement).click())
  await vi.waitFor(() => expect(state.board).not.toBeNull())

  // One board read with a bounded page per column; no 500-row list read builds it.
  expect(state.boardQuery.mock.calls[0][0]).toMatchObject({ itemsLimit: 20 })
  expect(state.query.mock.calls.every(call => (call[0] as { limit?: number }).limit !== 500)).toBe(true)
  const columns = state.board!.columns
  expect(columns.find(column => column.id === "lead")).toMatchObject({ count: 45, nextPage: 2 })
  expect(columns.find(column => column.id === "old")?.label).toBe("Old (no longer available)")

  // The column shows the whole count and loads its next page only.
  const footer = container.querySelector('[data-footer="lead"]')!
  expect(footer.textContent).toContain("45")
  await act(async () => (footer.querySelector("button") as HTMLButtonElement).click())
  await vi.waitFor(() => expect(state.boardQuery).toHaveBeenCalledWith(expect.objectContaining({ page: 2, stages: ["lead"] })))
  await vi.waitFor(() => expect(state.board!.columns.find(column => column.id === "lead")?.nextPage).toBe(3))

  // A drop into a stage the workspace no longer offers is refused before any write.
  await act(async () => state.board!.onDragEnd!({ active: "A", over: "old", overColumn: "old" }))
  expect(state.update).not.toHaveBeenCalled()
  expect(toast.error).toHaveBeenCalledWith("This stage is no longer available. Choose an active stage.")
  // A drop into an offered column is the versioned write of that stage.
  await act(async () => state.board!.onDragEnd!({ active: "A", over: "null", overColumn: "null" }))
  expect(state.update).toHaveBeenCalledWith("A", { lifecycle_stage: null }, "workspace", { ifMatch: '"AAAAAAAAB9A="' })
})

function boardCompany(id: string, name: string, stage: string | null, version = "AAAAAAAAB9A="): Company {
  return {
    id, name, lifecycle_stage: stage,
    created_at: "2026-10-30", updated_at: "2026-10-30", version,
  } as unknown as Company
}

it("re-reads only the two moved columns at their loaded depth and leaves other columns untouched", async () => {
  answer()
  const lead1 = boardCompany("L1", "Lead One", "lead")
  const lead2 = boardCompany("L2", "Lead Two", "lead")
  const lead3 = boardCompany("L3", "Lead Three", "lead")
  const lead4 = boardCompany("L4", "Lead Four", "lead")
  const lead1Moved = boardCompany("L1", "Lead One", "customer", "AAAAAAAAB9B=")
  const customer1 = boardCompany("C1", "Customer One", "customer")
  const unassigned1 = boardCompany("U1", "Unassigned One", null)
  const unassigned2 = boardCompany("U2", "Unassigned Two", null)
  let moved = false

  state.boardQuery.mockImplementation(async (query: { page?: number; stages?: string[]; itemsLimit: number }) => {
    const page = query.page ?? 1
    const all = [
      {
        stage_id: "lead", label: "Lead", color: "#111111", available: true,
        count: moved ? 44 : 45,
        items: page === 2 ? [lead3] : (moved ? [lead2, lead4] : [lead1, lead2]),
        next_page: page === 2 ? 3 : 2,
      },
      {
        stage_id: "customer", label: "Customer", color: "#222222", available: true,
        count: moved ? 2 : 1,
        items: moved ? [lead1Moved, customer1] : [customer1],
        next_page: null,
      },
      {
        stage_id: "null", label: "Unassigned", color: "#94A3B8", available: true,
        count: 2,
        items: [unassigned1, unassigned2],
        next_page: null,
      },
    ]
    return {
      columns: query.stages ? all.filter(column => query.stages!.includes(column.stage_id)) : all,
      meta: { page: 1, limit: 20, total: 48, counts: { all: 48, mine: 48, new_today: 0 } },
      error: null,
    }
  })
  state.update.mockImplementation(async () => {
    moved = true
    return { data: lead1Moved, error: null }
  })

  const { container } = await open('en')
  await act(async () => (container.querySelector("[data-to-board]") as HTMLButtonElement).click())
  await vi.waitFor(() => expect(state.board).not.toBeNull())

  // Load a second page in "lead" before moving one of its cards to "customer".
  await act(async () => (container.querySelector('[data-footer="lead"] button') as HTMLButtonElement).click())
  await vi.waitFor(() => expect(state.board!.columns.find(column => column.id === "lead")?.nextPage).toBe(3))

  const callsBeforeMove = state.boardQuery.mock.calls.length
  await act(async () => state.board!.onDragEnd!({ active: "L1", over: "customer", overColumn: "customer" }))
  // Wait for the server re-read (not just the optimistic move) to commit the updated version.
  await vi.waitFor(() => expect(state.board!.data.find(row => row.id === "L1")?.version).toBe("AAAAAAAAB9B="))

  const moveCalls = state.boardQuery.mock.calls
    .slice(callsBeforeMove)
    .map(call => call[0] as { page?: number; stages?: string[]; itemsLimit: number })
  expect(moveCalls).toHaveLength(2)
  expect(moveCalls[0]).toMatchObject({ page: 1, stages: ["lead", "customer"], itemsLimit: 20 })
  expect(moveCalls[1]).toMatchObject({ page: 2, stages: ["lead"], itemsLimit: 20 })
  expect(moveCalls.every(call => Array.isArray(call.stages) && !call.stages.includes("null"))).toBe(true)

  // Both moved columns reflect the server's answer at their prior loaded depth; the third column stays untouched.
  expect(state.board!.columns.find(column => column.id === "lead")).toMatchObject({ count: 44, nextPage: 3 })
  expect(state.board!.columns.find(column => column.id === "customer")).toMatchObject({ count: 2, nextPage: null })
  expect(state.board!.data.filter(row => row.lifecycle_stage === "lead").map(row => row.id)).toEqual(["L2", "L4", "L3"])
  expect(state.board!.data.filter(row => row.lifecycle_stage === "customer").map(row => row.id)).toEqual(["L1", "C1"])
  expect(state.board!.data.find(row => row.id === "L1")?.version).toBe("AAAAAAAAB9B=")
  expect(state.board!.data.filter(row => row.lifecycle_stage === null).map(row => row.id)).toEqual(["U1", "U2"])
})

it("keeps loaded cards per column across a quiet refresh and loads the next page without duplicates", async () => {
  answer()
  let leadOneName = "Lead One"
  let totalAll = 46
  const lead2 = boardCompany("L2", "Lead Two", "lead")
  const lead3 = boardCompany("L3", "Lead Three", "lead")
  const unassigned1 = boardCompany("U1", "Unassigned One", null)

  state.boardQuery.mockImplementation(async (query: { page?: number; stages?: string[]; itemsLimit: number }) => {
    const page = query.page ?? 1
    const leadItems = page === 1 ? [boardCompany("L1", leadOneName, "lead")] : page === 2 ? [lead2] : [lead3]
    const leadNext = page === 1 ? 2 : page === 2 ? 3 : null
    const all = [
      { stage_id: "lead", label: "Lead", color: "#111111", available: true, count: 45, items: leadItems, next_page: leadNext },
      { stage_id: "null", label: "Unassigned", color: "#94A3B8", available: true, count: 1, items: [unassigned1], next_page: null },
    ]
    return {
      columns: query.stages ? all.filter(column => query.stages!.includes(column.stage_id)) : all,
      meta: { page: 1, limit: 20, total: totalAll, counts: { all: totalAll, mine: totalAll, new_today: 0 } },
      error: null,
    }
  })

  const { container } = await open('en')
  await act(async () => (container.querySelector("[data-to-board]") as HTMLButtonElement).click())
  await vi.waitFor(() => expect(state.board).not.toBeNull())

  // Load page 2 on "lead", then trigger a realtime quiet refresh.
  await act(async () => (container.querySelector('[data-footer="lead"] button') as HTMLButtonElement).click())
  await vi.waitFor(() => expect(state.board!.columns.find(column => column.id === "lead")?.nextPage).toBe(3))

  leadOneName = "Lead One Updated"
  totalAll = 48
  const callsBeforeRefresh = state.boardQuery.mock.calls.length
  await act(async () => { state.realtimeChange!({ resources: ["companies"], resync: false }) })
  await vi.waitFor(() => expect(state.board!.data.find(row => row.id === "L1")?.name).toBe("Lead One Updated"))

  const refreshCalls = state.boardQuery.mock.calls
    .slice(callsBeforeRefresh)
    .map(call => call[0] as { page?: number; stages?: string[]; itemsLimit: number })
  expect(refreshCalls).toHaveLength(2)
  expect(refreshCalls[0].stages).toBeUndefined()
  expect(refreshCalls[1]).toMatchObject({ page: 2, stages: ["lead"], itemsLimit: 20 })
  expect(state.board!.data.filter(row => row.lifecycle_stage === "lead").map(row => row.id)).toEqual(["L1", "L2"])
  expect(state.board!.columns.find(column => column.id === "lead")?.nextPage).toBe(3)
  expect(container.querySelector('[data-tab="all"]')?.getAttribute("data-count")).toBe("48")

  // Show more continues from page 3 with no duplicates or skipped cards.
  await act(async () => (container.querySelector('[data-footer="lead"] button') as HTMLButtonElement).click())
  await vi.waitFor(() => expect(state.board!.columns.find(column => column.id === "lead")?.nextPage).toBeNull())
  expect(state.boardQuery.mock.calls.at(-1)?.[0]).toMatchObject({ page: 3, stages: ["lead"], itemsLimit: 20 })
  expect(state.board!.data.filter(row => row.lifecycle_stage === "lead").map(row => row.id)).toEqual(["L1", "L2", "L3"])
})

it("re-reads columns with more than 100 loaded cards in capped pages and resets on query changes", async () => {
  answer()
  const leadItems = Array.from({ length: 130 }, (_, index) => boardCompany(`L${index + 1}`, `Lead ${index + 1}`, "lead"))
  const unassigned1 = boardCompany("U1", "Unassigned One", null)

  state.boardQuery.mockImplementation(async (query: { page?: number; stages?: string[]; itemsLimit: number }) => {
    const page = query.page ?? 1
    const start = (page - 1) * query.itemsLimit
    const end = start + query.itemsLimit
    const all = [
      {
        stage_id: "lead", label: "Lead", color: "#111111", available: true,
        count: leadItems.length,
        items: leadItems.slice(start, end),
        next_page: end < leadItems.length ? page + 1 : null,
      },
      {
        stage_id: "null", label: "Unassigned", color: "#94A3B8", available: true,
        count: 1,
        items: page === 1 ? [unassigned1] : [],
        next_page: null,
      },
    ]
    return {
      columns: query.stages ? all.filter(column => query.stages!.includes(column.stage_id)) : all,
      meta: { page: 1, limit: query.itemsLimit, total: leadItems.length + 1, counts: { all: 131, mine: 131, new_today: 0 } },
      error: null,
    }
  })

  const { container } = await open('en')
  await act(async () => (container.querySelector("[data-to-board]") as HTMLButtonElement).click())
  await vi.waitFor(() => expect(state.board).not.toBeNull())

  // Load 6 pages (120 cards > 100 cap).
  for (let expectedNext = 3; expectedNext <= 7; expectedNext++) {
    await act(async () => (container.querySelector('[data-footer="lead"] button') as HTMLButtonElement).click())
    await vi.waitFor(() => expect(state.board!.columns.find(column => column.id === "lead")?.nextPage).toBe(expectedNext))
  }
  expect(state.board!.data.filter(row => row.lifecycle_stage === "lead")).toHaveLength(120)

  // Quiet refresh re-reads all 120 cards across even pages with itemsLimit <= 100.
  leadItems[0] = boardCompany("L1", "Lead 1 Refreshed", "lead")
  const callsBeforeRefresh = state.boardQuery.mock.calls.length
  await act(async () => { state.realtimeChange!({ resources: ["companies"], resync: false }) })
  await vi.waitFor(() => expect(state.board!.data.find(row => row.id === "L1")?.name).toBe("Lead 1 Refreshed"))

  const refreshCalls = state.boardQuery.mock.calls
    .slice(callsBeforeRefresh)
    .map(call => call[0] as { page?: number; stages?: string[]; itemsLimit: number })
  expect(refreshCalls.every(call => call.itemsLimit <= 100)).toBe(true)
  expect(refreshCalls.map(call => call.page ?? 1)).toEqual([1, 2, 3, 4, 5, 6])
  expect(state.board!.data.filter(row => row.lifecycle_stage === "lead")).toHaveLength(120)
  expect(state.board!.columns.find(column => column.id === "lead")?.nextPage).toBe(7)

  // Show more after the >100 refresh fetches page 7 (cards 121..130) cleanly.
  await act(async () => (container.querySelector('[data-footer="lead"] button') as HTMLButtonElement).click())
  await vi.waitFor(() => expect(state.board!.columns.find(column => column.id === "lead")?.nextPage).toBeNull())
  expect(state.board!.data.filter(row => row.lifecycle_stage === "lead")).toHaveLength(130)

  // Changing the query resets every column back to page 1.
  const callsBeforeFilter = state.boardQuery.mock.calls.length
  const dateChip = state.filterBar!.filters.find(filter => filter.id === "createDate")!
  await act(async () => dateChip.onChange("this_week"))
  await vi.waitFor(() => expect(state.board!.columns.find(column => column.id === "lead")?.nextPage).toBe(2))
  expect(state.boardQuery.mock.calls.slice(callsBeforeFilter)).toHaveLength(1)
  expect(state.board!.data.filter(row => row.lifecycle_stage === "lead")).toHaveLength(20)
})

it("localizes Unassigned owner, No stage, and capability-aware More filters in Arabic while sending language-independent queries", async () => {
  answer()
  await open("ar")

  const owner = state.filterBar!.filters.find(f => f.id === "owner")!
  const stage = state.filterBar!.filters.find(f => f.id === "lifecycle_stage")!
  expect(owner.options).toContainEqual({ value: "unassigned", label: "غير معيّن" })
  expect(stage.options).toContainEqual({ value: "__no_stage__", label: "بلا مرحلة" })

  // More menu categories, labels and unavailable reasons are localized in Arabic.
  const activityGroup = state.filterBar!.moreFilters?.find(g => g.category === "نشاط الشركة")
  expect(activityGroup).toBeDefined()
  const emailItem = activityGroup!.items.find(i => i.id === "last-logged-outgoing-email-date")
  expect(emailItem).toMatchObject({
    available: false,
    reason: "الاجتماعات والحجوزات والتسلسلات وتتبع البريد الإلكتروني غير مخزنة بعد.",
  })
  const infoGroup = state.filterBar!.moreFilters?.find(g => g.category === "معلومات الشركة")
  expect(infoGroup?.items.find(i => i.id === "city")).toMatchObject({
    name: "المدينة",
    available: true,
  })

  // Selecting Unassigned and No stage in Arabic sends the exact same query flags as English.
  await act(async () => owner.onChange(["unassigned"]))
  await act(async () => stage.onChange(["__no_stage__"]))
  await vi.waitFor(() => {
    const sent = state.query.mock.calls.at(-1)?.[0]
    expect(sent.ownerIds).toEqual([])
    expect(sent.ownerUnassigned).toBe(true)
    expect(sent.lifecycleStages).toEqual([])
    expect(sent.stageUnassigned).toBe(true)
  })
})
