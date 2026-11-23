import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Product } from "@/lib/types/crm"

const state = vi.hoisted(() => ({
  language: "en" as "en" | "ar",
  applyLanguage: null as null | ((lang: string) => void),
  getAll: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  bulk: vi.fn(),
  export: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "ws-products", user: { id: "user-1" }, loading: false }),
}))
vi.mock("@/hooks/use-panel-cards", () => ({
  usePanelCards: () => ({ tableSettings: { pagination: 25 }, saveTableSettings: vi.fn() }),
}))
vi.mock("@/hooks/use-realtime-records", () => ({ useRealtimeRecords: () => {} }))
vi.mock("@/services/personal-profile", () => ({
  personalProfileService: { get: async () => ({ language: state.language }) },
}))
vi.mock("@/services/products", () => ({
  productsService: {
    getAll: state.getAll,
    update: state.update,
    delete: state.delete,
    bulk: state.bulk,
    export: state.export,
  },
}))
vi.mock("sonner", () => ({
  toast: {
    error: state.toastError,
    success: state.toastSuccess,
    info: vi.fn(),
  },
}))
vi.mock("./create-product-sheet", () => ({ CreateProductSheet: () => null }))
vi.mock("@/components/crm/RecordPreviewPanel", () => ({ RecordPreviewPanel: () => null }))
vi.mock("@/components/crm/PropertyHistoryPanel", () => ({ PropertyHistoryPanel: () => null }))

import ProductsPage from "./page"
import { SettingsLanguageProvider, useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

const sampleProducts: Product[] = [
  {
    id: "prod-1",
    workspace_id: "ws-products",
    name: "باقة الشركات",
    sku: "ENT-AR-01",
    status: "active",
    unit_price: 1500,
    unit_cost: 500,
    margin: 1000,
    currency: "SAR",
    product_description: "اشتراك سنوي",
    product_type: "Subscription",
    product_folder: "Software",
    billing_frequency: "Annually",
    url: "https://example.test/ent",
    product_image_url: null,
    owner_id: "m-1",
    owner: { id: "m-1", first_name: "Omar", last_name: "Refa3y", role: "owner", created_at: "2026-06-01T00:00:00.000Z" },
    custom_fields: {},
    created_at: "2026-06-15T10:00:00.000Z",
    updated_at: "2026-06-15T10:00:00.000Z",
    version: "v1",
  },
  {
    id: "prod-2",
    workspace_id: "ws-products",
    name: "Legacy Hardware Box",
    sku: null,
    status: "archived",
    unit_price: 300,
    unit_cost: null,
    margin: null,
    currency: "USD",
    product_description: null,
    product_type: "Physical Good",
    product_folder: "CustomDept",
    billing_frequency: "One-time",
    url: null,
    product_image_url: null,
    owner_id: null,
    owner: null,
    custom_fields: {},
    created_at: "2026-06-14T10:00:00.000Z",
    updated_at: "2026-06-14T10:00:00.000Z",
    version: "v2",
  },
]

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
  Object.defineProperty(Element.prototype, "hasPointerCapture", { configurable: true, value: () => false })
  Object.defineProperty(Element.prototype, "setPointerCapture", { configurable: true, value: () => {} })
  Object.defineProperty(Element.prototype, "releasePointerCapture", { configurable: true, value: () => {} })
  Object.defineProperty(Element.prototype, "scrollIntoView", { configurable: true, value: () => {} })

  state.getAll.mockReset().mockResolvedValue({
    data: sampleProducts,
    error: null,
    meta: {
      page: 1,
      limit: 25,
      total: sampleProducts.length,
      view_total: sampleProducts.length,
      workspace_total: sampleProducts.length,
      counts: {
        all: 2,
        active: 1,
        archived: 1,
        no_sku: 1,
        duplicates: 0,
      },
    },
  })
  state.update.mockReset().mockResolvedValue({ data: sampleProducts[0], error: null })
  state.delete.mockReset().mockResolvedValue({ error: null })
  state.bulk.mockReset().mockResolvedValue({ data: { results: [], succeeded: 1, failed: 0 }, error: null })
  state.toastError.mockReset()
  state.toastSuccess.mockReset()
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  localStorage.clear()
})

async function openPage(language: "en" | "ar") {
  await dispose?.()
  state.language = language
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
        <ProductsPage />
      </SettingsLanguageProvider>
    )
  })
  await act(async () => {})
  return container
}

describe("Products page Arabic & RTL localization", () => {
  it("renders Arabic RTL chrome, translates system enums, and preserves user data and SKU LTR isolation", async () => {
    const container = await openPage("ar")
    expect(container.querySelector('[dir="rtl"]')).toBeTruthy()
    expect(container.textContent).toContain("المنتجات")
    expect(container.textContent).toContain("كل المنتجات")
    expect(container.textContent).toContain("نشط")
    expect(container.textContent).toContain("مؤرشف")
    expect(container.textContent).toContain("بدون SKU")
    expect(container.textContent).toContain("إنشاء منتج")

    // User product names & custom folders remain untouched
    expect(container.textContent).toContain("باقة الشركات")
    expect(container.textContent).toContain("Legacy Hardware Box")
    expect(container.textContent).toContain("CustomDept")

    // Built-in enums/folders are translated for display
    expect(container.textContent).toContain("اشتراك")
    expect(container.textContent).toContain("سلعة مادية")
    expect(container.textContent).toContain("برمجيات")
    expect(container.textContent).toContain("سنوي")
    expect(container.textContent).toContain("لمرة واحدة")

    // SKU is wrapped in <bdi dir="ltr">
    const bdiNodes = [...container.querySelectorAll('bdi[dir="ltr"]')].map((n) => n.textContent)
    expect(bdiNodes).toContain("ENT-AR-01")
  })

  it("preserves row selection and active tab when switching language from Arabic to English", async () => {
    const container = await openPage("ar")
    const rowCheckboxes = container.querySelectorAll<HTMLButtonElement>('button[aria-label="تحديد الصف"]')
    expect(rowCheckboxes.length).toBeGreaterThan(0)
    await act(async () => rowCheckboxes[0].click())
    expect(container.textContent).toContain("تم تحديد 1")

    await act(async () => {
      state.applyLanguage?.("en")
    })
    expect(container.querySelector('[dir="ltr"]')).toBeTruthy()
    expect(container.textContent).toContain("Products")
    expect(container.textContent).toContain("1 product selected")
  })

  it("translates backend problem codes in Arabic instead of leaking raw server prose", async () => {
    const container = await openPage("ar")
    state.toastError.mockReset()
    state.getAll.mockResolvedValueOnce({
      data: [],
      error: { message: "Raw server English error", code: "forbidden", status: 403 },
      meta: {
        page: 1,
        limit: 25,
        total: 0,
        view_total: 0,
        workspace_total: 0,
        counts: { all: 0, active: 0, archived: 0, no_sku: 0, duplicates: 0 },
      },
    })
    const activeTab = [...container.querySelectorAll('[role="tab"]')].find((el) =>
      el.textContent?.includes("نشط")
    ) as HTMLElement | undefined
    expect(activeTab).toBeTruthy()
    await act(async () => activeTab!.click())
    expect(state.toastError).toHaveBeenCalledWith(expect.stringContaining("صلاحية"))
    expect(state.toastError).not.toHaveBeenCalledWith("Raw server English error")
  })
})
