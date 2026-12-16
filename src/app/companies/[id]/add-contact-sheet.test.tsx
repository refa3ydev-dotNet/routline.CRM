import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

/**
 * Linking an existing contact from a company page. The link is the contact's own company_id, so it
 * is written to the contact (PATCH /contacts/{id}) with the version the user picked; the Companies
 * API has no writable `contacts` field.
 */
const state = vi.hoisted(() => ({
  update: vi.fn(),
  contacts: [
    { id: "contact-1", first_name: "Lina", last_name: "Saad", email: "lina@example.test", version: "AAAAAAAAB9A=" },
  ],
}))

vi.mock("@/services/contacts", () => ({
  contactsService: {
    getAll: async () => ({ data: state.contacts, error: null }),
    create: async () => ({ data: null, error: null }),
    update: state.update,
  },
}))
vi.mock("@/services/auth", () => ({ authService: { listProfiles: async () => ({ data: [] }) } }))
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ workspaceId: "ws", user: { id: "u-1" } }) }))
vi.mock("@/hooks/use-realtime-records", () => ({ useRealtimeRecords: () => {} }))
vi.mock("@/hooks/use-lifecycle-stages", () => ({
  useLifecycleStages: () => ({ stages: [], error: null, loading: false, reload: vi.fn() }),
}))
vi.mock("@/services/form-layouts", async () => {
  const { makeFormLayoutSnapshot } = await import("@/test/form-layout-test-fixtures")
  return {
    formLayoutsService: { get: async () => ({ data: makeFormLayoutSnapshot("contact"), error: null }) },
    isFormLayoutAuthFailure: () => false,
  }
})
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))

import { toast } from "sonner"
import { AddContactSheet } from "./add-contact-sheet"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

beforeEach(() => {
  state.update.mockReset()
  vi.mocked(toast.success).mockReset()
  vi.mocked(toast.error).mockReset()
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }),
  })
  Object.defineProperty(window, "ResizeObserver", {
    configurable: true,
    value: class { observe() {} unobserve() {} disconnect() {} },
  })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
})

async function openExisting(props: { onSuccess?: () => void; onClose?: () => void; language?: string } = {}) {
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => {
    root.render(<AddContactSheet open companyId="company-1" workspaceId="ws" language={props.language}
      onClose={props.onClose ?? (() => {})} onSuccess={props.onSuccess ?? (() => {})} />)
  })
  const button = (label: string) =>
    [...document.querySelectorAll("button")].find(node => node.textContent?.trim() === label)!
  await act(async () => { button(props.language === "ar" ? "إضافة موجود" : "Add existing").click() })
  await act(async () => {})
  const row = [...document.querySelectorAll<HTMLElement>("p")].find(node => node.textContent === "Lina Saad")!
  await act(async () => { row.closest<HTMLElement>("div.cursor-pointer")!.click() })
  return button
}

describe("add existing contact to a company", () => {
  it("writes company_id to the picked contact with that contact's version", async () => {
    state.update.mockResolvedValue({ data: { id: "contact-1" }, error: null })
    const onSuccess = vi.fn()
    const onClose = vi.fn()
    const button = await openExisting({ onSuccess, onClose })

    await act(async () => { button("Save").click() })

    expect(state.update).toHaveBeenCalledWith("contact-1", { company_id: "company-1" }, "ws", { ifMatch: '"AAAAAAAAB9A="' })
    expect(toast.success).toHaveBeenCalledWith("Contact associated successfully")
    expect(onSuccess).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it("reports a refused link by its reason and keeps the sheet open", async () => {
    state.update.mockResolvedValue({ data: null, error: {
      message: "The contact changed. Reload it before saving.", status: 412, code: "version_conflict",
    } })
    const onSuccess = vi.fn()
    const onClose = vi.fn()
    const button = await openExisting({ onSuccess, onClose })

    await act(async () => { button("Save").click() })

    expect(toast.error).toHaveBeenCalledWith("The contact changed. Reload it before saving.")
    expect(toast.success).not.toHaveBeenCalled()
    expect(onSuccess).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })
})
