import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({
  language: "en" as "en" | "ar",
  create: vi.fn(),
  listProfiles: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "ws-1", user: { id: "u-1" } }),
}))
vi.mock("@/services/personal-profile", () => ({
  personalProfileService: { get: async () => ({ language: state.language }) },
}))
vi.mock("@/services/auth", () => ({
  authService: { listProfiles: state.listProfiles },
}))
vi.mock("@/services/contacts", () => ({
  contactsService: { getAll: async () => ({ data: [], error: null }) },
}))
vi.mock("@/services/companies", () => ({
  companiesService: { getAll: async () => ({ data: [], error: null }) },
}))
vi.mock("@/services/deals", () => ({
  dealsService: { getAll: async () => ({ data: [], error: null }) },
}))
vi.mock("@/services/tickets", () => ({
  ticketsService: { create: state.create },
}))
vi.mock("@/hooks/use-realtime-records", () => ({ useRealtimeRecords: () => {} }))
vi.mock("@/services/form-layouts", async () => {
  const { makeFormLayoutSnapshot } = await import("@/test/form-layout-test-fixtures")
  return {
    formLayoutsService: {
      get: async () => ({ data: makeFormLayoutSnapshot("ticket"), error: null }),
    },
    isFormLayoutAuthFailure: () => false,
  }
})
vi.mock("sonner", () => ({
  toast: {
    error: state.toastError,
    success: state.toastSuccess,
  },
}))

import { CreateTicketSheet } from "./create-ticket-sheet"
import { SettingsLanguageProvider } from "@/components/settings/SettingsLanguageProvider"

let root: Root
let host: HTMLDivElement

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  HTMLElement.prototype.scrollIntoView = vi.fn()
  HTMLElement.prototype.hasPointerCapture = () => false
  HTMLElement.prototype.setPointerCapture = vi.fn()
  HTMLElement.prototype.releasePointerCapture = vi.fn()
  host = document.createElement("div")
  document.body.append(host)
  root = createRoot(host)
  vi.clearAllMocks()
  state.language = "en"
  state.create.mockResolvedValue({ data: { id: "ticket-1" }, error: null })
  state.listProfiles.mockResolvedValue({
    data: [{ id: "member-1", first_name: "Nadia", last_name: "Hassan" }],
    error: null,
  })
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
})

async function renderSheet(language: "en" | "ar") {
  state.language = language
  await act(async () => {
    root.render(
      <SettingsLanguageProvider scoped={false}>
        <CreateTicketSheet open onOpenChange={vi.fn()} onSuccess={vi.fn()} />
      </SettingsLanguageProvider>
    )
  })
  await act(async () => {})
}

describe("CreateTicketSheet localization and submission", () => {
  it("renders Arabic RTL sheet, localized labels, and submits canonical values without fake owners", async () => {
    await renderSheet("ar")

    const sheetEl = document.body.querySelector("[dir='rtl']")
    expect(sheetEl).not.toBeNull()
    expect(document.body.textContent).toContain("إنشاء تذكرة")
    expect(document.body.textContent).toContain("اسم التذكرة")
    expect(document.body.textContent).not.toContain("Vs Realestate")

    const submitBtn = document.body.querySelector('button[type="submit"]') as HTMLButtonElement
    expect(submitBtn).not.toBeNull()
    expect(submitBtn.disabled).toBe(true)

    const input = document.body.querySelector("#ticket-subject") as HTMLInputElement
    expect(input).not.toBeNull()
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
        input,
        "مشكلة في الفوترة"
      )
      input.dispatchEvent(new Event("input", { bubbles: true }))
      input.dispatchEvent(new Event("change", { bubbles: true }))
    })

    expect(submitBtn.disabled).toBe(false)

    const form = input.closest("form") as HTMLFormElement
    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    })
    await act(async () => {})

    expect(state.create).toHaveBeenCalledTimes(1)
    expect(state.create).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: "مشكلة في الفوترة",
        status: "open",
        priority: "medium",
        pipeline: "Support Pipeline",
      }),
      "ws-1"
    )
    expect(state.toastSuccess).toHaveBeenCalled()
  })

  it("shows Arabic validation toast when whitespace-only subject is submitted", async () => {
    await renderSheet("ar")

    const input = document.body.querySelector("#ticket-subject") as HTMLInputElement
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "   ")
      input.dispatchEvent(new Event("input", { bubbles: true }))
      input.dispatchEvent(new Event("change", { bubbles: true }))
    })

    const form = input.closest("form") as HTMLFormElement
    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    })
    await act(async () => {})

    expect(state.create).not.toHaveBeenCalled()
    expect(state.toastError).toHaveBeenCalledWith("عنوان التذكرة مطلوب")
  })
})
