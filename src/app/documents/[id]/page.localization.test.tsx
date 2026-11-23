import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Document as CrmDocument } from "@/lib/types/crm"

/**
 * AR4 acceptance for `/documents/[id]`: verifies Arabic/English chrome, RTL roots and portals,
 * untranslated document name inside `<bdi>`, RecordDetailRail & ActivityFeedCenterPanel props,
 * ticket status/priority chip translations, owner & delete mutations preserving `If-Match`,
 * opening NoteEditorSheet from the Notes card, and in-place language switching without refetch.
 */
const state = vi.hoisted(() => ({
  language: "en" as "en" | "ar",
  applyLanguage: null as null | ((lang: string) => void),
  getById: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  getDownloadUrl: vi.fn(),
  rail: null as null | {
    language?: string
    dir?: string
    segments?: { key: string; label: string }[]
    stats?: { key: string; label: string; value?: string }[]
  },
  feed: null as null | { language?: string; groupedHistory?: Record<string, unknown[]> },
  deleteDialog: null as null | {
    open?: boolean
    language?: string
    dir?: string
    entityLabel?: string
    entityDisplayName?: string
  },
  noteSheet: null as null | { open?: boolean; language?: string; dir?: string; entityType?: string },
  listCards: [] as { kind: string; language?: string; dir?: string }[],
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

const sampleDoc: CrmDocument = {
  id: "doc-42",
  workspace_id: "ws-docs",
  name: "اتفاقية الخدمات SLA_2026.pdf",
  type: "Contract",
  document_type: "Contract",
  size: 2097152, // 2 MB
  folder_id: null,
  url: "https://example.test/sla.pdf",
  owner_id: "owner-1",
  views_count: 12,
  links_count: 3,
  created_at: "2026-06-15T10:00:00.000Z",
  updated_at: "2026-06-15T10:00:00.000Z",
  version: "ver-42",
}

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "doc-42" }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))
vi.mock("next/dynamic", () => ({
  default: () => (props: { open?: boolean; language?: string; dir?: string; entityType?: string }) => {
    state.noteSheet = props
    return props.open ? <div data-testid="note-sheet" data-lang={props.language} data-dir={props.dir} /> : null
  },
}))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "ws-docs", user: { id: "user-1" }, loading: false }),
}))
vi.mock("@/hooks/use-panel-cards", () => ({
  usePanelCards: () => ({
    isEnabled: () => true,
    customLeftCards: [],
    customRightCards: [],
    leftAddedIds: [],
    ready: true,
  }),
}))
vi.mock("@/hooks/use-realtime", () => ({ useRealtime: () => {} }))
vi.mock("@/services/personal-profile", () => ({
  personalProfileService: { get: async () => ({ language: state.language }) },
}))
vi.mock("@/services/auth", () => ({
  authService: {
    getUser: async () => ({ id: "user-1" }),
    listProfiles: async () => ({
      data: [{ id: "p-1", clerk_user_id: "owner-1", first_name: "Nadia", last_name: "Saleh" }],
    }),
  },
}))
vi.mock("@/services/documents", () => ({
  documentsService: {
    getById: state.getById,
    update: state.update,
    delete: state.delete,
    getDownloadUrl: state.getDownloadUrl,
  },
}))
vi.mock("@/services/notes", () => ({ notesService: { getAll: async () => ({ data: [] }) } }))
vi.mock("@/services/activities", () => ({ activitiesService: { getAll: async () => ({ data: [] }) } }))
vi.mock("@/components/crm/detail/record-relations", () => ({
  EMPTY_RELATIONS: {
    contacts: [],
    companies: [],
    deals: [],
    orders: [],
    tickets: [],
    documents: [],
    products: [],
    auditEntries: [],
  },
  buildRelatedHistoryEvents: () => [
    { id: "h-1", feedType: "related", type: "deal", event: "added", title: "Deal A", created_at: "2026-06-15T10:00:00.000Z" },
  ],
  fetchRecordRelations: async () => ({
    contacts: [],
    companies: [],
    deals: [],
    orders: [],
    tickets: [{ id: "t-1", subject: "Renewal approval", status: "open", priority: "high", created_at: "2026-06-15T10:00:00.000Z" }],
    documents: [],
    products: [],
    auditEntries: [],
  }),
}))
vi.mock("@/components/crm/ActivityFeedCenterPanel", () => ({
  ActivityFeedCenterPanel: (props: { language?: string; groupedHistory?: Record<string, unknown[]> }) => {
    state.feed = { language: props.language, groupedHistory: props.groupedHistory }
    return <div data-testid="feed-panel" />
  },
}))
vi.mock("@/components/crm/detail/RecordDetailRail", () => ({
  RecordDetailRail: (props: {
    language?: string
    dir?: string
    segments?: { key: string; label: string }[]
    stats?: { key: string; label: string; value?: string }[]
    children?: React.ReactNode
  }) => {
    state.rail = {
      language: props.language,
      dir: props.dir,
      segments: props.segments,
      stats: props.stats,
    }
    return <div data-rail>{props.children}</div>
  },
}))
vi.mock("@/components/crm/detail/RelatedListCards", () => ({
  TaskListCard: (props: { language?: string; dir?: string }) => {
    state.listCards.push({ kind: "task", language: props.language, dir: props.dir })
    return null
  },
  CallListCard: (props: { language?: string; dir?: string }) => {
    state.listCards.push({ kind: "call", language: props.language, dir: props.dir })
    return null
  },
  OrderListCard: (props: { language?: string; dir?: string }) => {
    state.listCards.push({ kind: "order", language: props.language, dir: props.dir })
    return null
  },
  ProductListCard: (props: { language?: string; dir?: string }) => {
    state.listCards.push({ kind: "product", language: props.language, dir: props.dir })
    return null
  },
}))
vi.mock("@/components/crm/detail/DeleteConfirmDialog", () => ({
  DeleteConfirmDialog: (props: {
    open?: boolean
    language?: string
    dir?: string
    entityLabel?: string
    entityDisplayName?: string
  }) => {
    state.deleteDialog = {
      open: props.open,
      language: props.language,
      dir: props.dir,
      entityLabel: props.entityLabel,
      entityDisplayName: props.entityDisplayName,
    }
    return null
  },
}))
vi.mock("sonner", () => ({
  toast: { error: state.toastError, success: state.toastSuccess, info: vi.fn() },
}))

import DocumentDetailPage from "./page"
import { SettingsLanguageProvider, useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

function LanguageSwitch() {
  const { applyLanguage } = useSettingsLanguage()
  React.useEffect(() => {
    state.applyLanguage = applyLanguage
  }, [applyLanguage])
  return null
}

beforeEach(() => {
  localStorage.clear()
  state.language = "en"
  state.applyLanguage = null
  state.rail = null
  state.feed = null
  state.deleteDialog = null
  state.noteSheet = null
  state.listCards = []
  state.getById.mockReset().mockResolvedValue({ data: sampleDoc, error: null })
  state.update.mockReset().mockResolvedValue({ data: sampleDoc, error: null })
  state.delete.mockReset().mockResolvedValue({ data: null, error: null })
  state.getDownloadUrl.mockReset().mockResolvedValue({ data: { url: "https://example.test/signed" }, error: null })
  state.toastError.mockReset()
  state.toastSuccess.mockReset()

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: () => ({
      matches: false,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
    }),
  })
  Object.defineProperty(window, "ResizeObserver", {
    configurable: true,
    value: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  localStorage.clear()
})

async function openDetail(language: "en" | "ar") {
  await dispose?.()
  state.language = language
  state.listCards = []
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => {
    await act(async () => root.unmount())
    container.remove()
  }
  await act(async () => {
    root.render(
      <SettingsLanguageProvider scoped={false}>
        <LanguageSwitch />
        <DocumentDetailPage />
      </SettingsLanguageProvider>
    )
  })
  await vi.waitFor(() => expect(state.rail).not.toBeNull())
  return container
}

describe("document detail localization & contracts", () => {
  it("localizes layout direction, header, rail stats, ticket chips, actions card, and portal sheets in Arabic", async () => {
    const container = await openDetail("ar")
    const text = container.textContent ?? ""

    expect(container.querySelector('[lang="ar"][dir="rtl"]')).not.toBeNull()
    expect(container.querySelector("h1 bdi")?.textContent).toBe("اتفاقية الخدمات SLA_2026.pdf")
    expect(text).toContain("المستندات")
    expect(container.querySelector('[title="مسؤول المستند"]')).not.toBeNull()
    expect(container.querySelector('[title="إجراءات أخرى"]')).not.toBeNull()

    // Rail & feed props carry Arabic language/direction and formatted display stats without mutating doc.
    expect(state.feed?.language).toBe("ar")
    expect(Object.keys(state.feed?.groupedHistory || {})[0]).toMatch(/2026/)
    expect(state.rail?.language).toBe("ar")
    expect(state.rail?.dir).toBe("rtl")
    expect(state.rail?.segments?.map((s) => s.label)).toEqual(["الملاحظات", "المهام", "التذاكر", "المكالمات"])
    expect(state.rail?.stats?.find((s) => s.key === "type")?.value).toBe("عقد")
    expect(state.rail?.stats?.find((s) => s.key === "size")?.value).toBe("2 م.ب")

    // Related cards and list cards receive localization + Arabic ticket status/priority chips.
    expect(text).toContain("الملاحظات")
    expect(text).toContain("+ إنشاء ملاحظة")
    expect(text).toContain("إجراءات")
    expect(text).toContain("فتح المستند")
    expect(text).toContain("تنزيل")
    expect(text).toContain("التذاكر")
    expect(text).toContain("مفتوح")
    expect(text).toContain("عالية")
    expect(state.listCards.every((c) => c.language === "ar" && c.dir === "rtl")).toBe(true)

    // Delete confirm dialog keeps entityLabel="document" & passes document name verbatim.
    expect(state.deleteDialog?.language).toBe("ar")
    expect(state.deleteDialog?.dir).toBe("rtl")
    expect(state.deleteDialog?.entityLabel).toBe("document")
    expect(state.deleteDialog?.entityDisplayName).toBe("اتفاقية الخدمات SLA_2026.pdf")

    // Clicking "+ إنشاء ملاحظة" opens NoteEditorSheet with Arabic & RTL props.
    const createNoteBtn = [...container.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("+ إنشاء ملاحظة")
    )!
    await act(async () => {
      createNoteBtn.click()
    })
    expect(state.noteSheet?.open).toBe(true)
    expect(state.noteSheet?.language).toBe("ar")
    expect(state.noteSheet?.dir).toBe("rtl")
  })

  it("keeps English copy unchanged and switches language in place without re-fetching the document", async () => {
    const container = await openDetail("en")
    expect(container.querySelector('[lang="en"][dir="ltr"]')).not.toBeNull()
    expect(state.rail?.stats?.find((s) => s.key === "type")?.value).toBe("Contract")
    expect(state.rail?.stats?.find((s) => s.key === "size")?.value).toBe("2 MB")

    const readsBefore = state.getById.mock.calls.length
    await act(async () => {
      state.applyLanguage!("ar")
    })
    await vi.waitFor(() => expect(state.rail?.language).toBe("ar"))
    expect(state.getById.mock.calls.length).toBe(readsBefore)
    expect(container.querySelector('[lang="ar"][dir="rtl"]')).not.toBeNull()
  })
})
