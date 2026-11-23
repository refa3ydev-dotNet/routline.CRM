import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

/**
 * L4 part 3 acceptance for the sheet the company page opens to attach a contact. It carries the
 * same optional `language`/`dir` contract as the contact page's sheets: Arabic in Arabic, the
 * original English everywhere else.
 */
vi.mock("@/services/contacts", () => ({
  contactsService: {
    getAll: async () => ({ data: [], error: null }),
    create: async () => ({ data: null, error: null }),
  },
}))
vi.mock("@/services/companies", () => ({
  companiesService: { update: async () => ({ error: null }) },
}))
vi.mock("@/services/auth", () => ({
  authService: { listProfiles: async () => ({ data: [] }) },
}))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "ws", user: { id: "u-1" } }),
}))
vi.mock("@/hooks/use-realtime-records", () => ({ useRealtimeRecords: () => {} }))
vi.mock("@/hooks/use-lifecycle-stages", () => ({
  useLifecycleStages: () => ({
    stages: [{ id: "lead", name: "Lead", color: "#111111", order: 1 }],
    error: null,
    loading: false,
    reload: vi.fn(),
  }),
}))
vi.mock("@/services/form-layouts", async () => {
  const { makeFormLayoutSnapshot } = await import("@/test/form-layout-test-fixtures")
  return {
    formLayoutsService: {
      get: async () => ({ data: makeFormLayoutSnapshot("contact"), error: null }),
    },
    isFormLayoutAuthFailure: () => false,
  }
})
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))

import { AddContactSheet } from "./add-contact-sheet"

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
  await act(async () => {})
}

function bodyText(): string {
  return document.body.textContent ?? ""
}

function slideOver(): HTMLElement | null {
  return [...document.querySelectorAll<HTMLElement>("div")].find(node =>
    node.className.includes("inset-y-0") && node.className.includes("z-50")) ?? null
}

describe("add contact sheet", () => {
  it("prints Arabic words and starts the panel from the inline-start edge", async () => {
    await render(
      <AddContactSheet open onClose={() => {}} companyId="company-1" workspaceId="ws" language="ar" dir="rtl" onSuccess={() => {}} />
    )

    expect(bodyText()).toContain("إنشاء جهة اتصال")
    expect(bodyText()).toContain("إنشاء جديد")
    expect(bodyText()).toContain("إضافة موجود")
    expect(bodyText()).toContain("الاسم الأول")
    expect(bodyText()).toContain("اسم العائلة")
    expect(document.querySelector('input[placeholder="مثال: أحمد"]')).not.toBeNull()
    expect(slideOver()?.getAttribute("dir")).toBe("rtl")
  })

  it("keeps the English words when the page passes English", async () => {
    await render(
      <AddContactSheet open onClose={() => {}} companyId="company-1" workspaceId="ws" language="en" dir="ltr" onSuccess={() => {}} />
    )

    expect(bodyText()).toContain("Create Contact")
    expect(bodyText()).toContain("First name")
    expect(bodyText()).toContain("Last name")
    expect(document.querySelector('input[placeholder="e.g. John"]')).not.toBeNull()
    expect(slideOver()?.getAttribute("dir")).toBe("ltr")
  })

  it("keeps the English sheet, with no forced direction, when nothing is passed", async () => {
    await render(<AddContactSheet open onClose={() => {}} companyId="company-1" workspaceId="ws" onSuccess={() => {}} />)

    expect(bodyText()).toContain("Create Contact")
    expect(bodyText()).toContain("First name")
    expect(slideOver()?.getAttribute("dir")).toBeNull()
  })
})
