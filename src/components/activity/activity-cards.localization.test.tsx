import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

/**
 * L4 part 3 acceptance for the three activity cards.
 *
 * Each card takes `language` as an optional prop: the contact and company timelines pass the page
 * language, while the ticket, deal and preview screens pass nothing and must keep printing the
 * English words they printed before. The status/priority/category codes stay English in state.
 */
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "ws", user: { id: "user" } }),
}))
vi.mock("@/hooks/use-realtime", () => ({ useRealtime: () => undefined }))
vi.mock("@/services/auth", () => ({
  authService: {
    getCurrentUser: async () => ({ data: { id: "user" }, error: null }),
    listProfiles: async () => ({ data: [], error: null }),
  },
}))
vi.mock("@/services/activity-comments", () => ({
  activityCommentsService: {
    getByTarget: async () => ({ data: [], error: null }),
    create: async () => ({ data: null, error: null }),
  },
}))
vi.mock("@/services/activities", () => ({
  activitiesService: { update: async () => ({ error: null }), delete: async () => ({ error: null }) },
}))
vi.mock("@/services/notes", () => ({ notesService: { delete: async () => ({ error: null }) } }))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))
vi.mock("next/dynamic", () => ({ default: () => () => null }))
vi.mock("next/image", () => ({ default: () => null }))
// The cards mount the rich-text tooling only while editing; a stub keeps jsdom free of ProseMirror.
vi.mock("@/components/RichTextEditor", () => ({ RichTextEditor: () => null }))
vi.mock("@/components/editor/tiptap-editor", () => ({
  sanitizeRichText: (value: string) => value,
  TiptapEditor: () => null,
}))

import { ActivityLogCard } from "./ActivityLogCard"
import { ActivityTaskCard } from "./ActivityTaskCard"
import { ActivityTicketCard } from "./ActivityTicketCard"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: () => ({
      matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {},
    }),
  })
  Object.defineProperty(window, "ResizeObserver", {
    configurable: true,
    value: class { observe() {} unobserve() {} disconnect() {} },
  })
  Object.defineProperty(Element.prototype, "scrollIntoView", { configurable: true, value: () => {} })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
})

async function render(node: React.ReactNode) {
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => { root.render(node) })
  // The cards resolve the comment thread and the current user after mount.
  await act(async () => {})
  await act(async () => {})
}

function bodyText(): string {
  return document.body.textContent ?? ""
}

describe("activity log card", () => {
  it("prints the Arabic type word and the delete action", async () => {
    await render(
      <ActivityLogCard
        id="activity-1"
        feedType="activity"
        type="Meeting"
        author="Layla"
        date="2026-11-01T10:00:00Z"
        content="Met the customer"
        language="ar"
      />
    )

    expect(bodyText()).toContain("اجتماع")
    expect(bodyText()).toContain("بواسطة")
    expect(document.querySelector('[title="حذف"]')).not.toBeNull()
    // Only a note carries the inline editor; this card is not a note, so that gate must stay shut.
    expect(document.querySelector('[title="تحرير الملاحظة"]')).toBeNull()
  })

  it("prints the Arabic note actions", async () => {
    await render(
      <ActivityLogCard
        id="note-1"
        feedType="note"
        type="Note"
        author="Layla"
        date="2026-11-01T10:00:00Z"
        content="Called the customer"
        language="ar"
      />
    )

    expect(bodyText()).toContain("ملاحظة")
    expect(document.querySelector('[title="تحرير الملاحظة"]')).not.toBeNull()
    expect(document.querySelector('[title="حذف"]')).not.toBeNull()
  })

  it("keeps the English words when nothing is passed", async () => {
    await render(
      <ActivityLogCard
        id="note-1"
        feedType="note"
        type="Note"
        author="Layla"
        date="2026-11-01T10:00:00Z"
        content="Called the customer"
      />
    )

    expect(bodyText()).toContain("by")
    expect(document.querySelector('[title="Edit note"]')).not.toBeNull()
    expect(document.querySelector('[title="Delete"]')).not.toBeNull()
  })
})

describe("activity task card", () => {
  it("prints the Arabic task words and the translated priority chip", async () => {
    await render(
      <ActivityTaskCard
        id="task-1"
        title="Send the quote"
        assignedTo="Layla"
        dueDate="2026-11-05"
        dueTime="10:00"
        initialPriority="high"
        language="ar"
      />
    )

    expect(bodyText()).toContain("مهمة")
    expect(bodyText()).toContain("مُسندة إلى")
    expect(bodyText()).toContain("عالية")
    expect(bodyText()).toContain("تستحق")
  })

  it("keeps the English words, and the original code, when nothing is passed", async () => {
    await render(
      <ActivityTaskCard
        id="task-1"
        title="Send the quote"
        assignedTo="Layla"
        dueDate="2026-11-05"
        dueTime="10:00"
        initialPriority="high"
      />
    )

    expect(bodyText()).toContain("Task")
    expect(bodyText()).toContain("assigned to")
    expect(bodyText()).toContain("high")
    expect(document.querySelector('[title="Edit task"]')).not.toBeNull()
  })
})

describe("activity ticket card", () => {
  it("prints the Arabic status and category words", async () => {
    await render(
      <ActivityTicketCard id="ticket-1" subject="Printer on fire" status="open" category="general" language="ar" />
    )

    expect(bodyText()).toContain("مفتوح")
    expect(bodyText()).toContain("عام")
    expect(document.querySelector('[title="تحرير التذكرة"]')).not.toBeNull()
  })

  it("keeps the English words when nothing is passed", async () => {
    await render(<ActivityTicketCard id="ticket-1" subject="Printer on fire" status="open" category="general" />)

    expect(bodyText()).toContain("open")
    expect(bodyText()).toContain("general")
    expect(document.querySelector('[title="Edit ticket"]')).not.toBeNull()
  })
})
