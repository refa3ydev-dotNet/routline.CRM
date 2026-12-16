import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

/**
 * Company saves from the quick-preview rail (C3). A refused save is reported, in the user's language,
 * instead of reverting without a word; a typed field keeps the refused value with its reason, and the
 * conflict notice's Reload re-reads the company without unmounting that editor. A company the member
 * may not edit shows its fields read-only.
 */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const state = vi.hoisted(() => ({
  getById: vi.fn(),
  update: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock("sonner", () => ({ toast: { error: state.toastError, success: state.toastSuccess } }))
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ workspaceId: "ws-1" }) }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, back: () => {}, replace: () => {} }) }))
vi.mock("@/hooks/use-realtime", () => ({ useRealtime: () => {} }))
vi.mock("@/components/RichTextEditor", () => ({ RichTextEditor: () => null }))
vi.mock("@/app/contacts/[id]/add-ticket-sheet", () => ({ AddTicketSheet: () => null }))
vi.mock("@/services/companies", () => ({
  companyVersion: (company?: { version?: string } | null) => ({ ifMatch: company?.version ? `"${company.version}"` : undefined }),
  companiesService: { getById: state.getById, update: state.update },
}))
vi.mock("@/services/contacts", () => ({ contactsService: { getById: async () => ({ data: null }) } }))
vi.mock("@/services/deals", () => ({ dealsService: { getById: async () => ({ data: null }) } }))
vi.mock("@/services/tickets", () => ({
  ticketsService: { getAll: async () => ({ data: [], error: null }), getById: async () => ({ data: null }) },
}))
vi.mock("@/services/notes", () => ({
  notesService: { getAll: async () => ({ data: [], error: null }), getById: async () => ({ data: null }) },
}))
vi.mock("@/services/products", () => ({ productsService: { getById: async () => ({ data: null }) } }))
vi.mock("@/services/activities", () => ({
  activitiesService: { getAll: async () => ({ data: [], error: null }), getById: async () => ({ data: null }) },
}))
vi.mock("@/lib/services/orders-service", () => ({ ordersService: { get: async () => ({ data: null }) } }))
vi.mock("@/services/activity-comments", () => ({
  activityCommentsService: { getByTarget: async () => ({ data: [], error: null }) },
}))
vi.mock("@/services/auth", () => ({
  authService: { listProfiles: async () => ({ data: [] }), getCurrentUser: async () => ({ data: null }) },
}))

import { RecordPreviewPanel } from "./RecordPreviewPanel"

const stored = { id: "company-1", name: "Acme Corp", industry: "Software", owner_id: "member-1", version: "v1" }

let container: HTMLDivElement
let dispose: (() => Promise<void>) | undefined

beforeEach(() => {
  state.getById.mockReset().mockResolvedValue({ data: stored, error: null })
  state.update.mockReset()
  state.toastError.mockReset()
  state.toastSuccess.mockReset()
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
})

async function settle() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve() })
}

async function renderPanel(canEditRecord?: (record: { owner_id?: string | null }) => boolean) {
  container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => {
    root.render(
      <RecordPreviewPanel recordType="company" recordId="company-1" open onOpenChange={() => {}} canEditRecord={canEditRecord} />
    )
  })
  await settle()
}

/** The field row whose label reads `label`. */
function fieldRow(label: string): HTMLElement {
  const caption = [...container.querySelectorAll("div")].find(el => el.children.length === 0 && el.textContent === label)
  if (!caption?.parentElement) throw new Error(`no field labelled ${label}`)
  return caption.parentElement
}

const input = () => fieldRow("Industry").querySelector<HTMLInputElement>("input")

async function startEditingIndustry() {
  await act(async () => { fieldRow("Industry").querySelector("button")!.click() })
}

async function type(value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input()!, value)
    input()!.dispatchEvent(new Event("input", { bubbles: true }))
  })
}

async function press(key: string) {
  await act(async () => { input()!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })) })
  await settle()
}

describe("record preview panel company writes", () => {
  it("reports a version conflict, keeps the draft in its field, and reloads without closing the editor", async () => {
    state.update.mockResolvedValueOnce({
      data: null,
      error: { message: "Someone else saved this company first.", status: 412, code: "version_conflict" },
    })
    await renderPanel(() => true)
    await startEditingIndustry()
    await type("Mining")
    await press("Enter")

    expect(state.update).toHaveBeenCalledWith("company-1", { industry: "Mining" }, "ws-1", { ifMatch: '"v1"' })
    expect(state.toastError).toHaveBeenCalledTimes(1)
    const [message, options] = state.toastError.mock.calls[0]
    expect(message).toBe("Someone else saved this company first.")
    expect(options.description).toBe("Your unsaved value: Mining")
    expect(options.action.label).toBe("Reload")
    expect(input()?.value).toBe("Mining")
    expect(input()?.getAttribute("aria-invalid")).toBe("true")
    expect(fieldRow("Industry").textContent).toContain("Someone else saved this company first.")

    // Reload reads the newer row; the draft stays and the field says what is stored now.
    state.getById.mockResolvedValueOnce({ data: { ...stored, industry: "Energy", version: "v2" }, error: null })
    await act(async () => { options.action.onClick() })
    await settle()
    expect(input()?.value).toBe("Mining")
    expect(fieldRow("Industry").textContent).toContain("Saved value is now: Energy")

    // Trying again sends the newer version.
    state.update.mockResolvedValueOnce({ data: { ...stored, industry: "Mining", version: "v3" }, error: null })
    await press("Enter")
    expect(state.update).toHaveBeenLastCalledWith("company-1", { industry: "Mining" }, "ws-1", { ifMatch: '"v2"' })
    expect(input()).toBeNull()
    expect(fieldRow("Industry").textContent).toContain("Mining")
    expect(state.toastSuccess).toHaveBeenCalledWith("Field updated")
  })

  it("shows a property-rule refusal beside the field instead of reverting silently", async () => {
    state.update.mockResolvedValueOnce({
      data: null,
      error: { message: "Industry must be uppercase.", status: 400, code: "invalid_record", details: { rule: "uppercase", label: "Industry" } },
    })
    await renderPanel(() => true)
    await startEditingIndustry()
    await type("mining")
    await press("Enter")

    expect(state.toastError).toHaveBeenCalledTimes(1)
    expect(state.toastError.mock.calls[0][1]).toBeUndefined()
    expect(input()?.value).toBe("mining")
    expect(fieldRow("Industry").textContent).toContain(String(state.toastError.mock.calls[0][0]))
  })

  it("shows every field read-only for a company the member may not edit", async () => {
    await renderPanel(() => false)
    expect(fieldRow("Industry").textContent).toContain("Software")
    expect(fieldRow("Industry").querySelector("button")).toBeNull()
    expect(fieldRow("Domain").querySelector("button")).toBeNull()
    expect(fieldRow("Lifecycle Stage").querySelector("button")).toBeNull()
    expect(state.update).not.toHaveBeenCalled()
  })
})
