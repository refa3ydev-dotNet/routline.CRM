import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { Contact } from "@/lib/types/crm"

/**
 * L2 acceptance: switching the account language may change every label, but never the request
 * the list sends. The fixture therefore answers one fixed page of rows and records each query
 * argument, so the two languages are compared on the exact document that reaches the service.
 */
const state = vi.hoisted(() => ({
  language: 'en' as 'en' | 'ar',
  rows: [
    { id: "A", first_name: "Augusta", last_name: "Lane", email: "augusta@example.com", lifecycle_stage: "lead", created_at: "2026-10-30", updated_at: "2026-10-30" },
    { id: "B", first_name: "Bilal", last_name: "Haddad", email: "bilal@example.com", lifecycle_stage: "customer", created_at: "2026-10-30", updated_at: "2026-10-30" },
  ] as unknown as Contact[],
  owners: [{ id: "member-A", clerk_user_id: "clerk-A", first_name: "Omar", last_name: "Ali" }],
  query: vi.fn(),
  filterBar: null as null | { language?: string; dir?: string; placeholder?: string },
}))

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }))
vi.mock("next/dynamic", () => ({ default: () => () => null }))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "workspace", user: { id: "user" }, loading: false }),
}))
vi.mock("@/hooks/use-permissions", () => ({ usePermissions: () => ({ canCreate: true, canEdit: true }) }))
vi.mock("@/hooks/use-properties", () => ({ useProperties: () => ({ properties: [] }) }))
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
vi.mock("@/hooks/use-realtime-records", () => ({ useRealtimeRecords: () => {} }))
vi.mock("@/services/personal-profile", () => ({
  personalProfileService: { get: async () => ({ language: state.language }) },
}))
vi.mock("@/services/auth", () => ({ authService: { listProfiles: async () => ({ data: state.owners }) } }))
vi.mock("@/services/saved-views", () => ({
  savedViewsService: {
    list: async () => [],
    options: async () => ({ can_create_private: true, can_share: false, teams: [] }),
    get: async () => { throw new Error("not found") },
  },
}))
vi.mock("@/services/contacts", () => ({
  contactsService: {
    query: state.query,
    filterMetadata: async () => ({
      fields: [{
        key: "email", label: "Email", group: "Contact information", type: "text",
        operators: ["contains"], available: true, reason: null,
      }],
      unavailable_groups: [],
      date_presets: ["today"],
      time_zone: "Africa/Cairo",
    }),
  },
  getColumn: (id: string) => id,
  leadStatusParam: (value: string) => value,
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
  CrmFilterBar: (props: { language?: string; dir?: string; placeholder?: string }) => {
    state.filterBar = { language: props.language, dir: props.dir, placeholder: props.placeholder }
    return null
  },
}))

import ContactsPage from "./page"
import { SettingsLanguageProvider } from "@/components/settings/SettingsLanguageProvider"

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
  state.filterBar = null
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

/** Answers one page of rows; `rows` and `total` let a test describe the empty and failed cases. */
function answer({ rows, total, error }: {
  rows?: Contact[]; total?: number; error?: string | { message: string; status?: number; code?: string }
}) {
  const page = rows ?? state.rows
  state.query.mockImplementation(async () => ({
    data: page,
    error: error ? (typeof error === 'string' ? { message: error } : error) : null,
    meta: {
      page: 1, limit: 25, total: total ?? page.length,
      counts: { all: 2, mine: 1, unassigned: 1 },
      summary: { duplicate_emails: 0, without_lifecycle_stage: 0 },
      workspaceVisibleTotal: total ?? page.length,
    },
  }))
}

/** Renders the page in the requested language and returns it once the provider and query settled. */
async function open(language: 'en' | 'ar') {
  state.language = language
  state.query.mockClear()
  const container = await render(
    <SettingsLanguageProvider scoped={false}><ContactsPage /></SettingsLanguageProvider>
  )
  await vi.waitFor(() => expect(state.query).toHaveBeenCalled())
  const expectedTab = language === 'ar' ? 'كل جهات الاتصال' : 'All contacts'
  await vi.waitFor(() => expect(container.querySelector('[data-tab="all"]')?.textContent).toBe(expectedTab))
  return { container, request: state.query.mock.calls.at(-1)?.[0] }
}

it("sends the identical list query in Arabic and keeps the records untouched", async () => {
  answer({})
  const english = await open('en')
  const arabic = await open('ar')

  // The request document, the sort and the page size are language independent.
  expect(arabic.request).toEqual(english.request)
  // Row names come from the workspace and never pass through the dictionary.
  expect(state.rows.map(row => row.first_name)).toEqual(["Augusta", "Bilal"])
})

it("localizes the page root, the header, the tabs and the summary in Arabic", async () => {
  answer({})
  const { container } = await open('ar')

  expect(container.querySelector('[dir="rtl"]')).not.toBeNull()
  expect(container.querySelector('h1')?.textContent).toBe('جهات الاتصال')
  expect(container.textContent).toContain('إنشاء جهة اتصال')
  expect(container.querySelector('[data-tab="unassigned"]')?.textContent).toBe('غير معيّن')
  // The summary chips read the dictionary instead of printing their English keys.
  expect(container.textContent).toContain('بلا مرحلة دورة حياة')
  expect(container.textContent).not.toContain('no lifecycle stage')
  // Portals render outside the page root, so the filter bar receives the same language itself.
  expect(state.filterBar).toEqual({ language: 'ar', dir: 'rtl', placeholder: 'Search contacts...' })
})

it("keeps the English page unchanged when the account language is English", async () => {
  answer({})
  const { container } = await open('en')

  expect(container.querySelector('[dir="ltr"]')).not.toBeNull()
  expect(container.querySelector('h1')?.textContent).toBe('Contacts')
  expect(container.querySelector('[data-tab="unassigned"]')?.textContent).toBe('Unassigned')
  expect(container.textContent).toContain('no lifecycle stage')
  expect(state.filterBar).toEqual({ language: 'en', dir: 'ltr', placeholder: 'Search contacts...' })
})

it("localizes the empty state without changing the request", async () => {
  answer({ rows: [], total: 0 })
  const { container, request } = await open('ar')

  await vi.waitFor(() => expect(container.textContent).toContain('لا توجد جهات اتصال بعد'))
  expect(container.textContent).toContain('أضف أول جهة اتصال لبدء بناء خط المبيعات.')
  expect(request).toMatchObject({ view: { kind: "system", key: "all" } })
})

it("localizes the failure state by the status the server sent, not by its English sentence", async () => {
  answer({ rows: [], total: 0, error: {
    message: "Contacts query rejected by the server", status: 400, code: 'invalid_query',
  } })
  const { container } = await open('ar')

  await vi.waitFor(() => expect(container.textContent).toContain('تعذّر تحميل جهات الاتصال'))
  expect(container.textContent).toContain('تعذّر تنفيذ الاستعلام بهذه الشروط.')
  // The sentence comes from the code, so the API's own English text is never printed.
  expect(container.textContent).not.toContain("Contacts query rejected by the server")
  expect(container.textContent).toContain('إعادة المحاولة')
})

it("says a neutral Arabic sentence when the failure carried no status at all", async () => {
  // A transport failure has no status and no code, so no cause may be claimed for it.
  answer({ rows: [], total: 0, error: "Contacts query rejected by the server" })
  const { container } = await open('ar')

  await vi.waitFor(() => expect(container.textContent).toContain('تعذّر تحميل جهات الاتصال'))
  expect(container.textContent).toContain('تعذّر إكمال الطلب. تحقّق من الاتصال ثم أعد المحاولة.')
  expect(container.textContent).not.toContain("Contacts query rejected by the server")
})

it("keeps the server sentence on the English failure state", async () => {
  answer({ rows: [], total: 0, error: { message: "Contacts query rejected by the server", status: 400 } })
  const { container } = await open('en')

  await vi.waitFor(() => expect(container.textContent).toContain("Couldn't load contacts"))
  expect(container.textContent).toContain("Contacts query rejected by the server")
})
