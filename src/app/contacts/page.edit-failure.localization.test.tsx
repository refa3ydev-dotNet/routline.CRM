import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { Contact } from "@/lib/types/crm"
import { toast } from "sonner"

/**
 * L5 follow-up: an inline cell edit is reported only by a toast, so it stayed the one place that
 * printed the transport's English sentence on an Arabic screen. The page keeps the structured failure
 * and words it by the problem code. The table is replaced by a stub that hands back the page's own
 * handler, because the toast is the behaviour under test, not the cell editor.
 */
const state = vi.hoisted(() => ({
  language: 'en' as 'en' | 'ar',
  rows: [
    { id: "A", first_name: "Augusta", last_name: "Lane", email: "augusta@example.com", lifecycle_stage: "lead", created_at: "2026-10-30", updated_at: "2026-10-30" },
  ] as unknown as Contact[],
  query: vi.fn(),
  update: vi.fn(),
  updateCell: null as null | ((contact: Contact, columnId: string, value: string | number | boolean | null) => Promise<void>),
}))

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }))
// The page loads its heavy children lazily; this shim renders whatever module the loader resolves so
// the mocked table is reached, and nothing else unless the page opens it.
vi.mock("next/dynamic", async () => {
  const ReactModule = await import("react")
  return {
    default: (loader: () => Promise<Record<string, unknown>>) => {
      return function Dynamic(props: Record<string, unknown>) {
        const [loaded, setLoaded] = ReactModule.useState<React.ComponentType<Record<string, unknown>> | null>(null)
        ReactModule.useEffect(() => {
          let live = true
          loader().then(module => {
            const component = Object.values(module).find(value => typeof value === "function")
            if (live) setLoaded(() => component as React.ComponentType<Record<string, unknown>>)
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
    handleUpdateCell: (contact: Contact, columnId: string, value: string | number | boolean | null) => Promise<void>
  }) => {
    state.updateCell = props.handleUpdateCell
    return null
  },
}))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "workspace", user: { id: "user" }, loading: false }),
}))
vi.mock("@/hooks/use-permissions", () => ({ usePermissions: () => ({ canCreate: true, canEdit: true }) }))
vi.mock("@/hooks/use-properties", () => ({ useProperties: () => ({ properties: [] }) }))
vi.mock("@/hooks/use-lifecycle-stages", () => ({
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
vi.mock("@/services/auth", () => ({ authService: { listProfiles: async () => ({ data: [] }) } }))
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
    update: state.update,
    filterMetadata: async () => ({
      fields: [{
        key: "email", label: "Email", group: "Contact information", type: "text",
        operators: ["contains"], available: true, reason: null,
      }],
      unavailable_groups: [], date_presets: ["today"], time_zone: "Africa/Cairo",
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
vi.mock("@/components/crm/CrmTabs", () => ({
  CrmTabs: ({ items }: { items: { id: string; label: string }[] }) =>
    <nav>{items.map(item => <span key={item.id} data-tab={item.id}>{item.label}</span>)}</nav>,
}))
vi.mock("@/components/crm/CrmFilterBar", () => ({ CrmFilterBar: () => null }))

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
  state.query.mockImplementation(async () => ({
    data: state.rows, error: null,
    meta: {
      page: 1, limit: 25, total: state.rows.length,
      counts: { all: 1, mine: 1, unassigned: 0 },
      summary: { duplicate_emails: 0, without_lifecycle_stage: 0 },
      workspaceVisibleTotal: state.rows.length,
    },
  }))
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  state.query.mockReset()
  state.update.mockReset()
  state.updateCell = null
  vi.mocked(toast.error).mockClear()
  vi.mocked(toast.success).mockClear()
  localStorage.clear()
})

/** Renders the page in one language and waits until its table stub handed back the edit handler. */
async function open(language: 'en' | 'ar') {
  state.language = language
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => root.render(
    <SettingsLanguageProvider scoped={false}><ContactsPage /></SettingsLanguageProvider>
  ))
  await vi.waitFor(() => expect(state.query).toHaveBeenCalled())
  await vi.waitFor(() => expect(state.updateCell).not.toBeNull())
  return container
}

/** Answers the inline edit with one refused request, as the service returns it. */
function refuseWith(error: { message: string; status?: number; code?: string }) {
  state.update.mockResolvedValue({ data: null, error })
}

async function editInline() {
  await act(async () => { await state.updateCell!(state.rows[0], "first_name", "Changed") })
}

const CONFLICT = {
  message: "The contact changed. Reload it before saving.",
  status: 409,
  code: "version_conflict",
}

it("words a refused inline edit by its conflict code, not by the server's English sentence", async () => {
  refuseWith(CONFLICT)
  await open('ar')
  await editInline()

  expect(toast.error).toHaveBeenCalledWith('عُدّل هذا السجل في مكان آخر. أعد تحميله ثم أعد المحاولة.')
  expect(vi.mocked(toast.error).mock.calls.flat()).not.toContain(CONFLICT.message)
  // A refused edit is not a success, and the list is not asked to reload as if it were.
  expect(toast.success).not.toHaveBeenCalled()
})

it("keeps the neutral Arabic sentence when the failure carries no status or code", async () => {
  refuseWith({ message: "Contact update failed" })
  await open('ar')
  await editInline()

  expect(toast.error).toHaveBeenCalledWith('تعذّر إكمال الطلب. تحقّق من الاتصال ثم أعد المحاولة.')
  expect(vi.mocked(toast.error).mock.calls.flat()).not.toContain("Contact update failed")
})

it("keeps the server's own sentence on the English edit failure", async () => {
  refuseWith(CONFLICT)
  await open('en')
  await editInline()

  expect(toast.error).toHaveBeenCalledWith(CONFLICT.message)
})
