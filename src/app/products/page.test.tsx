import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { Product } from "@/lib/types/crm"

const state = vi.hoisted(() => ({
  getAll: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  bulk: vi.fn(),
  export: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  onRealtimeChange: null as null | (() => void),
}))

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }))
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ workspaceId: "ws-prod", loading: false }) }))
vi.mock("@/hooks/use-panel-cards", () => ({
  usePanelCards: () => ({ tableSettings: { pagination: 25 }, saveTableSettings: vi.fn() }),
}))
vi.mock("@/hooks/use-realtime-records", () => ({
  useRealtimeRecords: ({ onChange }: { onChange: () => void }) => {
    state.onRealtimeChange = onChange
  },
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

import ProductsPage from "@/app/products/page"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root
let container: HTMLDivElement

const makeListResponse = (prefix: string, count = 2, total = count) => ({
  data: Array.from({ length: count }, (_, i): Product => ({
    id: `${prefix}-${i}`,
    workspace_id: "ws-prod",
    name: `${prefix} Product ${i}`,
    sku: i === 0 ? `SKU-${i}` : null,
    status: i % 2 === 0 ? "active" : "archived",
    unit_price: 100 + i * 10,
    unit_cost: 40,
    margin: 60 + i * 10,
    currency: "USD",
    product_description: "Desc",
    product_type: "Subscription",
    product_folder: "Software",
    billing_frequency: "Monthly",
    url: "https://example.com",
    product_image_url: null,
    owner_id: null,
    owner: null,
    custom_fields: {},
    created_at: "2026-06-01T10:00:00.000Z",
    updated_at: "2026-06-01T10:00:00.000Z",
    version: `v-${i}`,
  })),
  error: null,
  meta: {
    page: 1,
    limit: 25,
    total,
    view_total: total,
    workspace_total: total,
    counts: {
      all: total,
      active: Math.ceil(total / 2),
      archived: Math.floor(total / 2),
      no_sku: 1,
      duplicates: 2,
    },
  },
})

beforeEach(() => {
  localStorage.clear()
  state.onRealtimeChange = null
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
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  state.getAll.mockReset().mockResolvedValue(makeListResponse("item", 25, 40))
  state.update.mockReset().mockResolvedValue({ data: { id: "item-0" }, error: null })
  state.delete.mockReset().mockResolvedValue({ error: null })
  state.bulk.mockReset().mockResolvedValue({ data: { results: [], succeeded: 2, failed: 0 }, error: null })
  state.export.mockReset().mockResolvedValue({
    data: { file_name: "products.csv", csv: "name,sku\nItem,SKU-0", count: 1 },
    error: null,
  })
  state.toastError.mockReset()
  state.toastSuccess.mockReset()

  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const mount = async () => {
  await act(async () => {
    root.render(<ProductsPage />)
  })
}

it("requests server page 2 when Next is clicked", async () => {
  await mount()
  const next = [...container.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Next")
  expect(next).toBeTruthy()
  await act(async () => next!.click())
  expect(state.getAll).toHaveBeenLastCalledWith(
    expect.objectContaining({ baseView: "all" }),
    expect.objectContaining({ page: 2, limit: 25 })
  )
})

it("sends baseView and summary filters to the server when tabs or summary stats are clicked", async () => {
  await mount()
  const activeTabBtn = [...container.querySelectorAll('[role="tab"]')].find((b) =>
    b.textContent?.includes("Active")
  ) as HTMLElement | undefined
  expect(activeTabBtn).toBeTruthy()
  await act(async () => activeTabBtn!.click())
  expect(state.getAll).toHaveBeenLastCalledWith(
    expect.objectContaining({ baseView: "active" }),
    expect.objectContaining({ page: 1 })
  )

  const noSkuBtn = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("No SKU"))
  expect(noSkuBtn).toBeTruthy()
  await act(async () => noSkuBtn!.click())
  expect(state.getAll).toHaveBeenLastCalledWith(
    expect.objectContaining({ baseView: "active", summary: "no_sku" }),
    expect.objectContaining({ page: 1 })
  )
})

it("passes per-row versions to bulk delete and surfaces partial bulk failures honestly", async () => {
  state.getAll.mockResolvedValue(makeListResponse("prod", 2, 2))
  state.bulk.mockResolvedValueOnce({
    data: {
      results: [
        { id: "prod-0", ok: true, code: null },
        { id: "prod-1", ok: false, code: "version_conflict" },
      ],
      succeeded: 1,
      failed: 1,
    },
    error: null,
  })
  await mount()

  const selectAll = container.querySelector<HTMLButtonElement>('button[aria-label="Select all"]')
  expect(selectAll).toBeTruthy()
  await act(async () => selectAll!.click())

  const deleteBtn = [...container.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Delete")
  expect(deleteBtn).toBeTruthy()
  await act(async () => deleteBtn!.click())

  const confirmDelete = [...document.querySelectorAll("button")].find((b) =>
    b.textContent?.includes("Delete 2")
  )
  if (confirmDelete) {
    await act(async () => confirmDelete.click())
  }

  expect(state.bulk).toHaveBeenCalledWith("delete", ["prod-0", "prod-1"], {
    versions: { "prod-0": "v-0", "prod-1": "v-1" },
  })
  expect(state.toastSuccess).toHaveBeenCalledWith("Deleted 1 product(s)")
  expect(state.toastError).toHaveBeenCalledWith("Failed to delete 1 product(s)")
})

it("refetches products when SignalR realtime notification fires", async () => {
  await mount()
  const callsBefore = state.getAll.mock.calls.length
  expect(state.onRealtimeChange).toBeTypeOf("function")
  await act(async () => {
    state.onRealtimeChange!()
  })
  expect(state.getAll.mock.calls.length).toBeGreaterThan(callsBefore)
})
