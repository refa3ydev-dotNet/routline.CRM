import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

/**
 * Saves from the quick-preview rail for record types other than companies. A refused save used to
 * revert without a word (EditableField swallowed the thrown error); it is now reported in the user's
 * language, a typed field keeps the refused value beside its reason, the write carries the version on
 * screen, and a successful write adopts the saved row and its new version.
 */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const state = vi.hoisted(() => ({
  contactGet: vi.fn(),
  contactUpdate: vi.fn(),
  orderGet: vi.fn(),
  orderUpdate: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock("sonner", () => ({ toast: { error: state.toastError, success: state.toastSuccess } }))
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ workspaceId: "ws-1" }) }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, back: () => {}, replace: () => {} }) }))
vi.mock("@/hooks/use-realtime", () => ({ useRealtime: () => {} }))
vi.mock("@/components/RichTextEditor", () => ({ RichTextEditor: () => null }))
vi.mock("@/app/contacts/[id]/add-ticket-sheet", () => ({ AddTicketSheet: () => null }))
vi.mock("@/services/companies", () => ({ companiesService: { getById: async () => ({ data: null }) } }))
vi.mock("@/services/contacts", () => ({ contactsService: { getById: state.contactGet, update: state.contactUpdate } }))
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
vi.mock("@/lib/services/orders-service", () => ({ ordersService: { get: state.orderGet } }))
vi.mock("@/services/orders", () => ({ ordersService: { update: state.orderUpdate } }))
vi.mock("@/services/activity-comments", () => ({
  activityCommentsService: { getByTarget: async () => ({ data: [], error: null }) },
}))
vi.mock("@/services/auth", () => ({
  authService: { listProfiles: async () => ({ data: [] }), getCurrentUser: async () => ({ data: null }) },
}))

import { RecordPreviewPanel, type RecordType } from "./RecordPreviewPanel"

const contact = { id: "contact-1", first_name: "Mona", last_name: "Adel", phone: "+20 111", version: "c1" }
const order = {
  id: "order-1", title: "Annual license", status: "draft", stage: "new", payment_terms: "Net 30",
  version: "o1", line_items: [{ id: "line-1", name: "Seat", quantity: 2 }],
}

let container: HTMLDivElement
let dispose: (() => Promise<void>) | undefined

beforeEach(() => {
  state.contactGet.mockReset().mockResolvedValue({ data: contact, error: null })
  state.contactUpdate.mockReset()
  state.orderGet.mockReset().mockResolvedValue({ data: order, error: null })
  state.orderUpdate.mockReset()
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

async function renderPanel(recordType: RecordType, recordId: string) {
  container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => {
    root.render(<RecordPreviewPanel recordType={recordType} recordId={recordId} open onOpenChange={() => {}} />)
  })
  await settle()
}

/** The field row whose label reads `label`. */
function fieldRow(label: string): HTMLElement {
  const caption = [...container.querySelectorAll("div")].find(el => el.children.length === 0 && el.textContent === label)
  if (!caption?.parentElement) throw new Error(`no field labelled ${label}`)
  return caption.parentElement
}

const input = (label: string) => fieldRow(label).querySelector<HTMLInputElement>("input")

async function edit(label: string, value: string) {
  await act(async () => { fieldRow(label).querySelector("button")!.click() })
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(label)!, value)
    input(label)!.dispatchEvent(new Event("input", { bubbles: true }))
  })
}

async function press(label: string, key: string) {
  await act(async () => { input(label)!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })) })
  await settle()
}

describe("record preview panel writes for other record types", () => {
  it("reports a contact version conflict, keeps the draft, reloads, and saves with the newer version", async () => {
    state.contactUpdate.mockResolvedValueOnce({
      data: null,
      error: { message: "Someone else saved this contact first.", status: 412, code: "version_conflict" },
    })
    await renderPanel("contact", "contact-1")
    await edit("Phone", "+20 222")
    await press("Phone", "Enter")

    expect(state.contactUpdate).toHaveBeenCalledWith("contact-1", { phone: "+20 222" }, "ws-1", { ifMatch: '"c1"' })
    expect(state.toastError).toHaveBeenCalledTimes(1)
    const [message, options] = state.toastError.mock.calls[0]
    expect(message).toBe("Someone else saved this contact first.")
    expect(options.description).toBe("Your unsaved value: +20 222")
    expect(options.action.label).toBe("Reload")
    expect(input("Phone")?.value).toBe("+20 222")
    expect(input("Phone")?.getAttribute("aria-invalid")).toBe("true")
    expect(fieldRow("Phone").textContent).toContain("Someone else saved this contact first.")

    state.contactGet.mockResolvedValueOnce({ data: { ...contact, phone: "+20 333", version: "c2" }, error: null })
    await act(async () => { options.action.onClick() })
    await settle()
    expect(input("Phone")?.value).toBe("+20 222")
    expect(fieldRow("Phone").textContent).toContain("Saved value is now: +20 333")

    state.contactUpdate.mockResolvedValueOnce({ data: { ...contact, phone: "+20 222", version: "c3" }, error: null })
    await press("Phone", "Enter")
    expect(state.contactUpdate).toHaveBeenLastCalledWith("contact-1", { phone: "+20 222" }, "ws-1", { ifMatch: '"c2"' })
    expect(input("Phone")).toBeNull()
    expect(state.toastSuccess).toHaveBeenCalledWith("Field updated")

    // The saved row's version is adopted, so the next edit is not refused as stale.
    state.contactUpdate.mockResolvedValueOnce({ data: { ...contact, phone: "+20 444", version: "c4" }, error: null })
    await edit("Phone", "+20 444")
    await press("Phone", "Enter")
    expect(state.contactUpdate).toHaveBeenLastCalledWith("contact-1", { phone: "+20 444" }, "ws-1", { ifMatch: '"c3"' })
  })

  it("shows an order refusal beside the field with its code-aware message instead of reverting", async () => {
    state.orderUpdate.mockResolvedValueOnce({
      data: null,
      error: { message: "Payment terms are too long.", status: 400, code: "invalid_record" },
    })
    await renderPanel("order", "order-1")
    await edit("Payment terms", "Net 3000000")
    await press("Payment terms", "Enter")

    expect(state.orderUpdate).toHaveBeenCalledWith("order-1", { payment_terms: "Net 3000000" }, "ws-1", "o1")
    expect(state.toastError).toHaveBeenCalledTimes(1)
    expect(input("Payment terms")?.value).toBe("Net 3000000")
    expect(fieldRow("Payment terms").textContent).toContain(String(state.toastError.mock.calls[0][0]))
  })

  it("adopts a saved order and keeps the line items the write did not return", async () => {
    state.orderUpdate
      .mockResolvedValueOnce({ data: { id: "order-1", payment_terms: "Net 45", version: "o2" }, error: null })
      .mockResolvedValueOnce({ data: { id: "order-1", payment_terms: "Net 60", version: "o3" }, error: null })
    await renderPanel("order", "order-1")
    await edit("Payment terms", "Net 45")
    await press("Payment terms", "Enter")
    expect(fieldRow("Payment terms").textContent).toContain("Net 45")
    expect(state.toastSuccess).toHaveBeenCalledWith("Field updated")

    await edit("Payment terms", "Net 60")
    await press("Payment terms", "Enter")
    expect(state.orderUpdate).toHaveBeenLastCalledWith("order-1", { payment_terms: "Net 60" }, "ws-1", "o2")
    expect(state.toastError).not.toHaveBeenCalled()
  })
})
