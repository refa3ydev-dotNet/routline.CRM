import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { Contact } from "@/lib/types/crm"

/**
 * L4 acceptance: the contact record page may change every label, but never the record it reads or
 * the cards the Related rail receives. The rail, the timeline and the delete dialog are stubbed so
 * their props are read directly; the labels the page itself owns are checked as Arabic text.
 */
const state = vi.hoisted(() => ({
  language: 'en' as 'en' | 'ar',
  contact: {
    id: "K1",
    first_name: "Sara",
    last_name: "Noor",
    email: "sara@acme.test",
    workspace_id: "ws",
    owner_id: null,
    company_id: null,
    created_at: "2026-01-02T09:00:00.000Z",
    updated_at: "2026-01-02T09:00:00.000Z",
  } as unknown as Contact,
  getById: vi.fn(),
  rail: null as null | {
    language?: string
    dir?: string
    segments?: { key: string; label: string }[]
    stats?: { key: string; label: string; value: string }[]
  },
  feed: null as null | { language?: string },
  deleteDialog: null as null | { language?: string; dir?: string; entityLabel?: string; entityDisplayName?: string },
  /** What the account settings would call after the server confirms a language change. */
  applyLanguage: null as null | ((language: string) => void),
}))

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "K1" }),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}))
// Every sheet on this page is a dynamic import; the page's own labels are what this file checks.
vi.mock("next/dynamic", () => ({ default: () => () => null }))
vi.mock("@/app/contacts/[id]/add-ticket-sheet", () => ({ AddTicketSheet: () => null }))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "ws", loading: false, user: { id: "user" }, userRole: "owner" }),
}))
vi.mock("@/hooks/use-realtime-records", () => ({ useRealtimeRecords: () => undefined }))
// The Related rail is now ordered by the server layout; expose a fully enabled default draft so the
// page's own card labels remain under test.
vi.mock("@/hooks/use-record-page-layout", () => ({
  useRecordPageLayout: () => ({
    draft: [{ id: "related", cards: [
      "notes", "companies", "deals", "tickets", "tasks", "calls", "orders", "documents", "products",
    ].map((id) => ({ id, enabled: true })) }],
  }),
}))
vi.mock("@/mock", () => ({
  mockAuth: { getUser: () => null },
  mockDb: { getAll: () => [] },
}))
vi.mock("@/lib/api-mode", () => ({ isMockMode: false }))
vi.mock("@/lib/audit", () => ({ logAudit: vi.fn() }))
// `/deals`, `/orders`, `/line-items` and `/audit-log` are read on this page through the transport.
vi.mock("@/lib/api", () => ({ api: { get: async () => ({ data: { data: [] } }) } }))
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
vi.mock("@/services/contacts", () => ({
  contactsService: {
    getById: state.getById,
    getAll: async () => ({ data: [], error: null }),
    update: async () => ({ data: null, error: null }),
    create: async () => ({ data: null, error: null }),
    delete: async () => ({ data: null, error: null }),
  },
}))
vi.mock("@/services/companies", () => ({
  companiesService: {
    getById: async () => ({ data: null, error: null }),
    getAll: async () => ({ data: [], error: null }),
  },
}))
vi.mock("@/services/deals", () => ({
  dealsService: {
    getAll: async () => ({ data: [], error: null }),
    update: async () => ({ data: null, error: null }),
  },
}))
vi.mock("@/services/tickets", () => ({
  ticketsService: {
    getAll: async () => ({ data: [], error: null }),
    update: async () => ({ data: null, error: null }),
  },
}))
vi.mock("@/services/activities", () => ({ activitiesService: { getAll: async () => ({ data: [], error: null }) } }))
vi.mock("@/services/notes", () => ({ notesService: { getAll: async () => ({ data: [], error: null }) } }))
vi.mock("@/services/documents", () => ({ documentsService: { getAll: async () => ({ data: [], error: null }) } }))
vi.mock("@/services/products", () => ({ productsService: { getAll: async () => ({ data: [], error: null }) } }))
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
    children?: React.ReactNode
  }) => {
    state.rail = {
      language: props.language, dir: props.dir, segments: props.segments, stats: props.stats,
    }
    return <div data-rail>{props.children}</div>
  },
}))
vi.mock("@/components/crm/detail/DeleteConfirmDialog", () => ({
  DeleteConfirmDialog: (props: {
    language?: string; dir?: string; entityLabel?: string; entityDisplayName?: string
  }) => {
    state.deleteDialog = {
      language: props.language, dir: props.dir,
      entityLabel: props.entityLabel, entityDisplayName: props.entityDisplayName,
    }
    return null
  },
}))

import ContactDetailPage from "./page"
import { SettingsLanguageProvider, useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"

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
  state.getById.mockImplementation(async () => ({ data: state.contact, error: null }))
})
afterEach(async () => {
  await dispose?.()
  dispose = undefined
  state.getById.mockReset()
  state.rail = null
  state.feed = null
  state.deleteDialog = null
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
      <ContactDetailPage />
    </SettingsLanguageProvider>
  )
  await vi.waitFor(() => expect(state.rail).not.toBeNull())
  return container
}

it("declares its own language and direction and hands them to every portal and card", async () => {
  const container = await open('ar')

  // The shell keeps `<main dir="ltr">`, so the page root is the element that carries the direction.
  expect(container.querySelector('[lang="ar"][dir="rtl"]')).not.toBeNull()
  expect(state.rail?.language).toBe('ar')
  expect(state.rail?.dir).toBe('rtl')
  expect(state.feed?.language).toBe('ar')
  // The delete confirmation is a portal: it gets the language itself, not the page's DOM ancestry.
  expect(state.deleteDialog?.language).toBe('ar')
  expect(state.deleteDialog?.dir).toBe('rtl')
  // The record name is data; the dialog translates the label key it receives.
  expect(state.deleteDialog?.entityDisplayName).toBe('Sara Noor')
})

it("localizes the header actions and the Summary / Details labels", async () => {
  const container = await open('ar')

  // The record name is workspace data and never passes through the dictionary.
  expect(container.querySelector('h1')?.textContent).toBe('Sara Noor')
  expect(container.querySelector('[title="مسؤول جهة الاتصال"]')).not.toBeNull()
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
  expect(content).toContain('لا توجد شركة مرتبطة.')
  expect(content).toContain('+ إضافة شركة')
  expect(content).toContain('لا توجد صفقات مرتبطة.')
  expect(content).toContain('لا توجد تذاكر.')
  // No English key may leak into the Arabic page.
  expect(content).not.toContain('No notes found.')
  expect(content).not.toContain('No business associated.')
})

it("keeps the English page unchanged when the account language is English", async () => {
  const container = await open('en')

  expect(container.querySelector('[lang="en"][dir="ltr"]')).not.toBeNull()
  expect(container.querySelector('[title="Contact owner"]')).not.toBeNull()
  expect(container.querySelector('[title="More actions"]')).not.toBeNull()
  expect(state.rail?.segments?.map(segment => segment.label))
    .toEqual(['Notes', 'Tasks', 'Tickets', 'Calls'])
  expect(state.rail?.stats?.map(stat => stat.label))
    .toEqual(['Created', 'Last activity', 'Open deals', 'Owner'])
  expect(state.deleteDialog?.language).toBe('en')
  expect(state.deleteDialog?.entityLabel).toBe('contact')
  expect(container.textContent).toContain('No notes found.')
})

it("switches the language in place without reading a different record", async () => {
  const container = await open('en')
  expect(container.textContent).toContain('No business associated.')

  await act(async () => state.applyLanguage!('ar'))

  await vi.waitFor(() => expect(container.textContent).toContain('لا توجد شركة مرتبطة.'))
  expect(container.querySelector('[dir="rtl"]')).not.toBeNull()
  // The record identity is language independent: every read asked for the same contact.
  expect([...new Set(state.getById.mock.calls.map(call => call[0]))]).toEqual(['K1'])
})
