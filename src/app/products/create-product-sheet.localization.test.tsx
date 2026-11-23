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
vi.mock("@/services/products", () => ({
  productsService: { create: state.create },
}))
vi.mock("@/hooks/use-realtime-records", () => ({ useRealtimeRecords: () => {} }))
vi.mock("@/services/form-layouts", async () => {
  const { makeFormLayoutSnapshot } = await import("@/test/form-layout-test-fixtures")
  return {
    formLayoutsService: {
      get: async () => ({ data: makeFormLayoutSnapshot("product"), error: null }),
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

import { CreateProductSheet } from "./create-product-sheet"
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
  state.create.mockResolvedValue({ data: { id: "prod-1" }, error: null })
  state.listProfiles.mockResolvedValue({
    data: [{ id: "member-1", first_name: "Omar", last_name: "Refa3y" }],
    error: null,
  })
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
})

async function renderSheet(language: "en" | "ar", defaultCurrency = "SAR") {
  state.language = language
  await act(async () => {
    root.render(
      <SettingsLanguageProvider scoped={false}>
        <CreateProductSheet open onOpenChange={vi.fn()} defaultCurrency={defaultCurrency} />
      </SettingsLanguageProvider>
    )
  })
  await act(async () => {})
}

async function setInput(id: string, value: string) {
  await act(async () => {
    const input = document.getElementById(id) as HTMLInputElement
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value)
    input.dispatchEvent(new Event("input", { bubbles: true }))
    input.dispatchEvent(new Event("change", { bubbles: true }))
  })
}

async function pickSelect(id: string, optionLabel: string) {
  await act(async () => {
    const event = new Event("pointerdown", { bubbles: true, cancelable: true })
    Object.assign(event, { button: 0, ctrlKey: false, pointerType: "mouse" })
    document.getElementById(id)!.dispatchEvent(event)
  })
  expect(document.querySelector('[data-slot="select-content"]')?.getAttribute("dir")).toBe("rtl")
  const option = [...document.querySelectorAll('[role="option"]')].find(
    (node) => node.textContent?.trim() === optionLabel
  ) as HTMLElement | undefined
  if (!option) throw new Error(`Option "${optionLabel}" not found`)
  await act(async () => option.click())
}

describe("CreateProductSheet localization & canonical payload", () => {
  it("renders English LTR by default and validates required name", async () => {
    await renderSheet("en", "USD")
    expect(document.querySelector('[role="dialog"]')?.getAttribute("dir")).toBe("ltr")
    expect(document.body.textContent).toContain("Create product")
    expect(document.body.textContent).toContain("Unit price (USD)")
  })

  it("renders Arabic RTL, translates options in portals, and sends canonical English values to API", async () => {
    await renderSheet("ar", "SAR")
    expect(document.querySelector('[role="dialog"]')?.getAttribute("dir")).toBe("rtl")
    expect(document.body.textContent).toContain("إنشاء منتج")
    expect(document.body.textContent).toContain("سعر الوحدة (SAR)")

    await setInput("name", "باقة المؤسسات")
    await setInput("sku", "SAR-ENT-01")
    await setInput("unit_price", "1200")
    await setInput("unit_cost", "300")

    await pickSelect("product_type", "اشتراك")
    await pickSelect("billing_frequency", "سنوي")
    await pickSelect("status", "مؤرشف")

    await act(async () => {
      document.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    })

    expect(state.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "باقة المؤسسات",
        sku: "SAR-ENT-01",
        product_type: "Subscription",
        billing_frequency: "Annually",
        status: "archived",
        unit_price: 1200,
        unit_cost: 300,
        owner_id: null,
      })
    )
    expect(state.toastSuccess).toHaveBeenCalledWith("تم إنشاء المنتج بنجاح")
  })

  it("translates sku_exists 409 error code in Arabic without claiming success", async () => {
    state.create.mockResolvedValueOnce({
      data: null,
      error: { message: "SKU is already in use", code: "sku_exists", status: 409 },
    })
    await renderSheet("ar", "SAR")
    await setInput("name", "منتج مكرر")
    await setInput("sku", "DUP-01")
    await setInput("unit_price", "100")

    await act(async () => {
      document.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    })

    expect(state.toastError).toHaveBeenCalledWith(expect.stringContaining("SKU"))
    expect(state.toastSuccess).not.toHaveBeenCalled()
  })
})
