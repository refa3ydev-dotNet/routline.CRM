import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { Company } from "@/lib/types/crm"

/**
 * L4 acceptance: the company record page may change every label, but never the record it reads nor
 * the cards the Related rail receives. The rail and the timeline are stubbed so their props are read
 * directly — both are shared components, and the labels they add to the page's own report are
 * checked here as Arabic text.
 */
const state = vi.hoisted(() => ({
  language: 'en' as 'en' | 'ar',
  company: {
    id: "C1",
    name: "Acme",
    industry: "Software",
    workspace_id: "ws",
    owner_id: null,
    created_at: "2026-01-02T09:00:00.000Z",
    updated_at: "2026-01-02T09:00:00.000Z",
  } as unknown as Company,
  getById: vi.fn(),
  rail: null as null | {
    language?: string
    dir?: string
    segments?: { key: string; label: string }[]
    stats?: { key: string; label: string; value: string }[]
    keepDraftOnError?: boolean
    onUpdate?: (patch: Partial<Company>) => Promise<void>
  },
  update: vi.fn(async () => ({ data: null as Company | null, error: null as null | { message: string; status?: number; code?: string; details?: object } })),
  feed: null as null | { language?: string },
  /** What the account settings would call after the server confirms a language change. */
  applyLanguage: null as null | ((language: string) => void),
}))

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "C1" }),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}))
// Every sheet on this page is a dynamic import; the page's own labels are what this file checks.
vi.mock("next/dynamic", () => ({ default: () => () => null }))
vi.mock("@/app/contacts/[id]/add-ticket-sheet", () => ({ AddTicketSheet: () => null }))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "ws", loading: false, user: { id: "user" }, userRole: "owner" }),
}))
vi.mock("@/hooks/use-realtime", () => ({ useRealtime: () => undefined }))
vi.mock("@/hooks/use-panel-cards", () => ({
  usePanelCards: () => ({
    isEnabled: () => true, customLeftCards: [], customRightCards: [], leftAddedIds: [], ready: true,
  }),
}))
// The Related rail is now ordered by the server layout; expose a fully enabled default draft so the
// page's own card labels remain under test.
vi.mock("@/hooks/use-record-page-layout", () => ({
  useRecordPageLayout: () => ({
    draft: [{ id: "related", cards: [
      "notes", "contacts", "deals", "tickets", "tasks", "calls", "orders", "documents", "products",
    ].map((id) => ({ id, enabled: true })) }],
  }),
}))
vi.mock("@/mock", () => ({ mockDb: { getAll: () => [] } }))
vi.mock("@/lib/api-mode", () => ({ isMockMode: false }))
// The member's evaluated permissions: nothing until a test grants edit (an unloaded matrix allows nothing).
const permissionState = vi.hoisted(() => ({ edit: false }))
vi.mock("@/hooks/use-company-permissions", () => ({
  useCompanyPermissions: () => ({
    loaded: permissionState.edit, error: null, canCreate: false, canEdit: permissionState.edit, canDelete: false,
    canEditRow: () => permissionState.edit, canDeleteRow: () => false,
  }),
}))
vi.mock("@/lib/audit", () => ({ logAudit: vi.fn() }))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))
vi.mock("@/services/personal-profile", () => ({
  personalProfileService: { get: async () => ({ language: state.language }) },
}))
vi.mock("@/services/auth", () => ({
  authService: {
    getUser: async () => ({ id: "user" }),
    listProfiles: async () => ({ data: [], error: null }),
  },
}))
vi.mock("@/services/companies", () => ({
  companyVersion: (company?: { version?: string } | null) => ({ ifMatch: company?.version ? `"${company.version}"` : undefined }),
  companiesService: {
    getById: state.getById,
    getAll: async () => ({ data: [], error: null }),
    update: (...args: unknown[]) => state.update(...(args as [])),
    delete: async () => ({ data: null, error: null }),
  },
}))
vi.mock("@/services/contacts", () => ({
  contactsService: {
    getAll: async () => ({ data: [], error: null }),
    update: async () => ({ data: null, error: null }),
  },
}))
vi.mock("@/services/deals", () => ({
  dealsService: {
    getAll: async () => ({ data: [], error: null }),
    update: async () => ({ data: null, error: null }),
  },
}))
vi.mock("@/services/tickets", () => ({ ticketsService: {} }))
vi.mock("@/services/activities", () => ({ activitiesService: { getAll: async () => ({ data: [], error: null }) } }))
vi.mock("@/services/notes", () => ({ notesService: { getAll: async () => ({ data: [], error: null }) } }))
vi.mock("@/services/propertyHistory", () => ({ propertyHistoryService: { loadByEntity: async () => [] } }))
vi.mock("@/components/crm/ActivityFeedCenterPanel", () => ({
  ActivityFeedCenterPanel: (props: { language?: string }) => {
    state.feed = { language: props.language }
    return null
  },
}))
vi.mock("@/components/crm/detail/RecordDetailRail", () => ({
  RecordDetailRail: (props: {
    language?: string
    dir?: string
    segments?: { key: string; label: string }[]
    stats?: { key: string; label: string; value: string }[]
    keepDraftOnError?: boolean
    onUpdate?: (patch: Partial<Company>) => Promise<void>
    children?: React.ReactNode
  }) => {
    state.rail = {
      language: props.language, dir: props.dir, segments: props.segments, stats: props.stats,
      keepDraftOnError: props.keepDraftOnError, onUpdate: props.onUpdate,
    }
    return <div data-rail>{props.children}</div>
  },
}))
vi.mock("@/components/crm/detail/CustomCardsRenderer", () => ({ CustomCardsRenderer: () => null }))
// The relation query reaches five services; the page only needs it to answer "no associations".
const relationsState = vi.hoisted(() => ({ auditFailed: false }))
vi.mock("@/components/crm/detail/record-relations", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/components/crm/detail/record-relations")>()
  return { ...actual, fetchRecordRelations: async () => ({ ...actual.EMPTY_RELATIONS, auditFailed: relationsState.auditFailed }) }
})

import CompanyDetailPage from "./page"
import { SettingsLanguageProvider, useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

beforeEach(() => {
  localStorage.clear()
  // `RecordDetailRail` is stubbed, but Radix and the sheet wrappers still ask for these.
  Object.defineProperty(window, "matchMedia", { configurable: true, value: () => ({
    matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {},
  }) })
  Object.defineProperty(window, "ResizeObserver", { configurable: true, value: class {
    observe() {} unobserve() {} disconnect() {}
  } })
  state.getById.mockImplementation(async () => ({ data: state.company, error: null }))
})
afterEach(async () => {
  await dispose?.()
  dispose = undefined
  state.getById.mockReset()
  state.rail = null
  state.feed = null
  state.applyLanguage = null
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

/** Exposes the confirmed-language setter the account settings use after a successful save. */
function LanguageSwitch() {
  const { applyLanguage } = useSettingsLanguage()
  React.useEffect(() => { state.applyLanguage = applyLanguage }, [applyLanguage])
  return null
}

/** Renders the record page in the requested language and returns it once the record settled. */
async function open(language: 'en' | 'ar') {
  await dispose?.()
  state.language = language
  const container = await render(
    <SettingsLanguageProvider scoped={false}>
      <LanguageSwitch />
      <CompanyDetailPage />
    </SettingsLanguageProvider>
  )
  await vi.waitFor(() => expect(state.rail).not.toBeNull())
  return container
}

it("says when the change log could not be read instead of showing an empty history", async () => {
  relationsState.auditFailed = true
  try {
    const english = await open('en')
    await vi.waitFor(() => expect(english.textContent).toContain("Changes could not be loaded. The list below may be missing them."))
    expect(english.querySelector('[role="alert"] button')?.textContent).toBe("Retry")
    await dispose?.()
    const arabic = await open('ar')
    await vi.waitFor(() => expect(arabic.textContent).toContain("تعذّر تحميل التغييرات؛ قد تنقص من القائمة أدناه."))
  } finally {
    relationsState.auditFailed = false
  }
})

it("shows no failure notice when the change log was read", async () => {
  const container = await open('en')
  expect(container.textContent).not.toContain("Changes could not be loaded")
})

it("keeps a refused sidebar value in its field with the reason in the reader's language", async () => {
  state.update.mockResolvedValueOnce({ data: null, error: {
    message: "Code must be uppercase.", status: 400, code: "invalid_record",
    details: { rule: "uppercase", property: "code", label: "Code" },
  } })
  permissionState.edit = true
  try {
    await open('ar')
    expect(state.rail?.keepDraftOnError).toBe(true)
    // The rail's field keeps the draft only when the save rejects, and shows the rejection's message.
    await expect(state.rail!.onUpdate!({ custom_fields: { code: "lower" } } as Partial<Company>))
      .rejects.toMatchObject({ name: "RefusedWrite", message: "«Code» يجب أن يُكتب بأحرف كبيرة." })
  } finally {
    permissionState.edit = false
  }
})

it("declares its own language and direction and hands them to the rail and the timeline", async () => {
  const container = await open('ar')

  // The shell keeps `<main dir="ltr">`, so the page root is the element that carries the direction.
  expect(container.querySelector('[lang="ar"][dir="rtl"]')).not.toBeNull()
  expect(state.rail?.language).toBe('ar')
  expect(state.rail?.dir).toBe('rtl')
  expect(state.feed?.language).toBe('ar')
})

it("localizes the header actions and the Summary / Details labels", async () => {
  const container = await open('ar')

  // The record name is workspace data and never passes through the dictionary.
  expect(container.querySelector('h1')?.textContent).toBe('Acme')
  expect(container.querySelector('[title="مسؤول الشركة"]')).not.toBeNull()
  expect(container.querySelector('[title="إجراءات أخرى"]')).not.toBeNull()
  expect(state.rail?.segments?.map(segment => segment.label))
    .toEqual(['الملاحظات', 'المهام', 'التذاكر', 'المكالمات'])
  expect(state.rail?.stats?.map(stat => stat.label))
    .toEqual(['تاريخ الإنشاء', 'آخر نشاط', 'الصفقات المفتوحة', 'المسؤول'])
})

it("localizes the empty association cards and their call to action", async () => {
  const container = await open('ar')
  const content = container.textContent ?? ""

  expect(content).toContain('لا توجد ملاحظات.')
  expect(content).toContain('+ إنشاء ملاحظة')
  expect(content).toContain('لا توجد جهات اتصال مرتبطة.')
  expect(content).toContain('لا توجد صفقات مرتبطة.')
  expect(content).toContain('لا توجد تذاكر.')
  // No English key may leak into the Arabic page.
  expect(content).not.toContain('No notes found.')
  expect(content).not.toContain('Customize right panel')
})

it("keeps the English page unchanged when the account language is English", async () => {
  const container = await open('en')

  expect(container.querySelector('[lang="en"][dir="ltr"]')).not.toBeNull()
  expect(container.querySelector('[title="Company owner"]')).not.toBeNull()
  expect(container.querySelector('[title="More actions"]')).not.toBeNull()
  expect(state.rail?.segments?.map(segment => segment.label))
    .toEqual(['Notes', 'Tasks', 'Tickets', 'Calls'])
  expect(state.rail?.stats?.map(stat => stat.label))
    .toEqual(['Created', 'Last activity', 'Open deals', 'Owner'])
  expect(container.textContent).toContain('No notes found.')
})

it("switches the language in place without reading a different record", async () => {
  const container = await open('en')
  expect(container.textContent).toContain('No notes found.')

  await act(async () => state.applyLanguage!('ar'))

  await vi.waitFor(() => expect(container.textContent).toContain('لا توجد ملاحظات.'))
  expect(container.querySelector('[dir="rtl"]')).not.toBeNull()
  // The record identity is language independent: every read asked for the same company.
  expect([...new Set(state.getById.mock.calls.map(call => call[0]))]).toEqual(['C1'])
})
