import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { makeFormLayoutSnapshot } from "@/test/form-layout-test-fixtures"
import type { FormLayoutSnapshot } from "@/services/form-layouts"

const state = vi.hoisted(() => ({
  contactCreate: vi.fn(),
  orderCreate: vi.fn(),
  getLayout: vi.fn(),
}))

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.ComponentProps<"a"> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "ws-1", user: { id: "u-1", profileId: "m-1" } }),
}))
vi.mock("@/hooks/use-realtime-records", () => ({
  useRealtimeRecords: () => {},
}))
vi.mock("@/hooks/use-lifecycle-stages", () => ({
  useLifecycleStages: () => ({
    stages: [{ id: "lead", name: "Lead", color: "#111111", order: 1 }],
    error: null,
    loading: false,
    reload: vi.fn(),
  }),
}))
vi.mock("@/services/personal-profile", () => ({
  personalProfileService: { get: async () => ({ language: "en" }) },
}))
vi.mock("@/services/auth", () => ({
  authService: { listProfiles: async () => ({ data: [], error: null }) },
}))
vi.mock("@/services/contacts", () => ({
  contactsService: { create: state.contactCreate, getAll: async () => ({ data: [], error: null }) },
}))
vi.mock("@/services/companies", () => ({
  companiesService: { getAll: async () => ({ data: [], error: null }) },
}))
vi.mock("@/services/deals", () => ({
  dealsService: { getAll: async () => ({ data: [], error: null }) },
}))
vi.mock("@/services/products", () => ({
  productsService: { getAll: async () => ({ data: [], error: null }) },
}))
vi.mock("@/services/orders", () => ({
  ordersService: { create: state.orderCreate },
}))
vi.mock("@/services/account-defaults", () => ({
  accountDefaultsService: { get: async () => ({ currency: "USD" }) },
}))
vi.mock("@/services/currencies", () => ({
  currenciesService: { list: async () => [{ code: "USD", name: "US Dollar", symbol: "$" }] },
}))
vi.mock("@/services/form-layouts", () => ({
  formLayoutsService: {
    get: state.getLayout,
  },
  isFormLayoutAuthFailure: (err: { status?: number } | null | undefined) =>
    err?.status === 401 || err?.status === 403,
}))
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}))

import { CreateContactSheet } from "@/app/contacts/create-contact-sheet"
import { CreateOrderSheet } from "@/components/orders/CreateOrderSheet"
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
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
})

async function setValue(id: string, value: string) {
  await act(async () => {
    const input = document.getElementById(id) as HTMLInputElement
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value)
    input.dispatchEvent(new Event("input", { bubbles: true }))
    input.dispatchEvent(new Event("change", { bubbles: true }))
  })
}

describe("Create sheets configured layout integration", () => {
  it("hides Edit form for non-managers, excludes hidden fields, sends custom fields (including 0), and recovers from 409 preserving draft", async () => {
    const seatsId = "11111111-1111-1111-1111-111111111111"
    const initialSnap: FormLayoutSnapshot = makeFormLayoutSnapshot("contact", {
      can_manage: false,
      version: "v1",
      source: "saved",
      groups: [
        {
          id: "first_name",
          label: "First name",
          field_type: "text",
          payload_key: "first_name",
          storage_kind: "system",
          required: true,
          locked_required: true,
          selected: true,
          supported: true,
          unsupported_reason: null,
          property_id: null,
          group_name: "general",
          configuration: null,
        },
        {
          id: `custom_property:${seatsId}`,
          label: "Seats Count",
          field_type: "number",
          payload_key: "seats_count",
          storage_kind: "custom_field",
          required: true,
          locked_required: false,
          selected: true,
          supported: true,
          unsupported_reason: null,
          property_id: seatsId,
          group_name: "general",
          configuration: null,
        },
      ],
    })
    const updatedSnap: FormLayoutSnapshot = makeFormLayoutSnapshot("contact", {
      can_manage: false,
      version: "v2",
      source: "saved",
      groups: [
        ...initialSnap.groups,
        {
          id: "email",
          label: "Email",
          field_type: "email",
          payload_key: "email",
          storage_kind: "system",
          required: true,
          locked_required: false,
          selected: true,
          supported: true,
          unsupported_reason: null,
          property_id: null,
          group_name: "general",
          configuration: null,
        },
      ],
    })

    state.getLayout.mockResolvedValueOnce({ data: initialSnap, error: null })
    state.contactCreate.mockResolvedValueOnce({
      data: null,
      error: { message: "Form layout changed", code: "form_layout_changed", status: 409 },
    })

    await act(async () => {
      root.render(
        <SettingsLanguageProvider scoped={false}>
          <CreateContactSheet open onOpenChange={vi.fn()} />
        </SettingsLanguageProvider>
      )
    })
    await act(async () => {})

    // Edit form link must be hidden when can_manage is false
    expect(document.body.textContent).not.toContain("Edit form")
    expect(document.getElementById("email")).toBeNull()

    await setValue("first_name", "Salma")
    await setValue(`custom_property:${seatsId}`, "0")

    // Mock v2 refresh on 409 form_layout_changed
    state.getLayout.mockResolvedValueOnce({ data: updatedSnap, error: null })
    await act(async () => {
      document.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    })
    await act(async () => {})

    expect(state.contactCreate).toHaveBeenCalledTimes(1)
    const sent = state.contactCreate.mock.calls[0][0]
    expect(sent).toMatchObject({
      first_name: "Salma",
      form_layout_version: "v1",
      custom_fields: { seats_count: 0 },
    })
    // Removed fields such as lead_status / marketing_status / email must not leak into payload
    expect("lead_status" in sent).toBe(false)
    expect("marketing_status" in sent).toBe(false)

    // Draft values stay intact after 409 and newly required email field appears
    expect((document.getElementById("first_name") as HTMLInputElement).value).toBe("Salma")
    expect(document.getElementById("email")).not.toBeNull()
  })

  it("wires CreateOrderSheet to configured order layout with custom fields", async () => {
    const poFieldId = "22222222-2222-2222-2222-222222222222"
    const orderSnap = makeFormLayoutSnapshot("order", {
      can_manage: true,
      version: "ov1",
      source: "saved",
      groups: [
        ...makeFormLayoutSnapshot("order").groups.slice(0, 3),
        {
          id: `custom_property:${poFieldId}`,
          label: "PO Reference",
          field_type: "text",
          payload_key: "po_reference",
          storage_kind: "custom_field",
          required: true,
          locked_required: false,
          selected: true,
          supported: true,
          unsupported_reason: null,
          property_id: poFieldId,
          group_name: "general",
          configuration: null,
        },
      ],
    })
    state.getLayout.mockResolvedValue({ data: orderSnap, error: null })
    state.orderCreate.mockResolvedValue({ data: { id: "ord-1" }, error: null })

    await act(async () => {
      root.render(
        <SettingsLanguageProvider scoped={false}>
          <CreateOrderSheet isOpen onClose={vi.fn()} />
        </SettingsLanguageProvider>
      )
    })
    await act(async () => {})

    await setValue("order-title", "Enterprise Renewal")
    await setValue(`custom_property:${poFieldId}`, "PO-9981")

    await act(async () => {
      document.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    })
    await act(async () => {})

    expect(state.orderCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Enterprise Renewal",
        form_layout_version: "ov1",
        custom_fields: { po_reference: "PO-9981" },
      })
    )
  })
})
