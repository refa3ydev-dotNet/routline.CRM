import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

/**
 * L4 part 3 acceptance for the three sheets the contact page opens.
 *
 * Each sheet takes `language`/`dir` as optional props, so the contract checked here is twofold: the
 * Arabic account gets Arabic words, and a caller that passes nothing keeps exactly the English sheet
 * it rendered before — the Deals module mounts the ticket sheet without either prop.
 */
vi.mock("@/services/companies", () => ({
  companiesService: {
    getAll: async () => ({ data: [], error: null }),
    create: async () => ({ data: null, error: null }),
  },
}))
vi.mock("@/services/contacts", () => ({
  contactsService: { update: async () => ({ error: null }) },
}))
vi.mock("@/services/deals", () => ({
  dealsService: {
    searchAll: async () => ({ data: [] }),
    associateContact: async () => undefined,
    create: async () => ({ error: null }),
  },
}))
vi.mock("@/services/tickets", () => ({
  ticketsService: {
    getAll: async () => ({ data: [] }),
    update: async () => undefined,
    create: createTicket,
  },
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
      get: async (objectType: "company" | "deal" | "ticket") => ({
        data: makeFormLayoutSnapshot(objectType),
        error: null,
      }),
    },
    isFormLayoutAuthFailure: () => false,
  }
})
// The ticket sheet reads its field layout through this client; returning no groups keeps the
// built-in `INITIAL_GROUPS` order and skips a network round trip.
vi.mock("@/lib/api", () => ({
  api: {
    get: async () => ({ data: null }),
    put: async () => ({ error: null }),
    post: async () => ({}),
  },
}))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))

/** The ticket form is the one sheet with a real submit, so its payload is asserted below. */
const createTicket = vi.hoisted(() => vi.fn())

import { AddCompanySheet } from "./add-company-sheet"
import { AddDealSheet } from "./add-deal-sheet"
import { AddTicketSheet } from "./add-ticket-sheet"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

beforeEach(() => {
  createTicket.mockReset()
  createTicket.mockResolvedValue({ error: null })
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
  // Radix moves focus and captures the pointer when a select or sheet opens.
  Object.defineProperty(Element.prototype, "hasPointerCapture", { configurable: true, value: () => false })
  Object.defineProperty(Element.prototype, "setPointerCapture", { configurable: true, value: () => {} })
  Object.defineProperty(Element.prototype, "releasePointerCapture", { configurable: true, value: () => {} })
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
  // The ticket sheet reads its form layout and the deal search resolves after mount.
  await act(async () => {})
  await act(async () => {})
}

function bodyText(): string {
  return document.body.textContent ?? ""
}

/** The hand-rolled slide-over of the company, deal and contact sheets. */
function slideOver(): HTMLElement | null {
  return [...document.querySelectorAll<HTMLElement>("div")].find(node =>
    node.className.includes("inset-y-0") && node.className.includes("z-50")) ?? null
}

describe("add company sheet", () => {
  it("prints Arabic words and starts the panel from the inline-start edge", async () => {
    await render(
      <AddCompanySheet open onClose={() => {}} contactId="contact-1" workspaceId="ws" language="ar" dir="rtl" onSuccess={() => {}} />
    )

    expect(bodyText()).toContain("إنشاء شركة")
    expect(bodyText()).toContain("إنشاء جديد")
    expect(bodyText()).toContain("إضافة موجود")
    expect(bodyText()).toContain("اسم الشركة")
    expect(bodyText()).toContain("نطاق الشركة")
    expect(bodyText()).toContain("القطاع")
    expect(document.querySelector('input[placeholder="مثال: شركة أكمي"]')).not.toBeNull()
    // The panel is not portalled, but it states its direction so the motion offset matches the edge.
    expect(slideOver()?.getAttribute("dir")).toBe("rtl")
  })

  it("keeps the English words when the page passes English", async () => {
    await render(
      <AddCompanySheet open onClose={() => {}} contactId="contact-1" workspaceId="ws" language="en" dir="ltr" onSuccess={() => {}} />
    )

    expect(bodyText()).toContain("Create Company")
    expect(bodyText()).toContain("Create new")
    expect(bodyText()).toContain("Add existing")
    expect(bodyText()).toContain("Company name")
    expect(document.querySelector('input[placeholder="e.g. Acme Corp"]')).not.toBeNull()
    expect(slideOver()?.getAttribute("dir")).toBe("ltr")
  })

  it("keeps the English sheet, with no forced direction, when nothing is passed", async () => {
    await render(<AddCompanySheet open onClose={() => {}} contactId="contact-1" workspaceId="ws" onSuccess={() => {}} />)

    expect(bodyText()).toContain("Create Company")
    expect(bodyText()).toContain("Company name")
    expect(slideOver()?.getAttribute("dir")).toBeNull()
  })
})

describe("add deal sheet", () => {
  it("prints the Arabic words of the inline deal form", async () => {
    await render(
      <AddDealSheet
        open onClose={() => {}} contactId="contact-1" contactName="Layla" workspaceId="ws"
        language="ar" dir="rtl" onSuccess={() => {}}
      />
    )

    expect(bodyText()).toContain("إنشاء صفقة")
    expect(bodyText()).toContain("اسم الصفقة")
    expect(bodyText()).toContain("مسار العمل")
    expect(bodyText()).toContain("مرحلة الصفقة")
    expect(bodyText()).toContain("المبلغ")
    expect(bodyText()).toContain("تاريخ الإغلاق")
    // "Contact" is the record chip word shared with the timeline, not a literal.
    expect(bodyText()).toContain("جهة اتصال")
    expect(slideOver()?.getAttribute("dir")).toBe("rtl")
  })

  it("keeps the English words when nothing is passed", async () => {
    await render(
      <AddDealSheet open onClose={() => {}} contactId="contact-1" contactName="Layla" workspaceId="ws" onSuccess={() => {}} />
    )

    expect(bodyText()).toContain("Create Deal")
    expect(bodyText()).toContain("Deal name")
    expect(bodyText()).toContain("Deal stage")
    expect(slideOver()?.getAttribute("dir")).toBeNull()
  })
})

describe("add ticket sheet", () => {
  it("prints Arabic field labels, placeholders and the banner", async () => {
    await render(
      <AddTicketSheet
        open onClose={() => {}} contactId="contact-1" contactName="Layla" workspaceId="ws"
        language="ar" dir="rtl" onSuccess={() => {}}
      />
    )

    expect(bodyText()).toContain("تذكرة")
    expect(bodyText()).toContain("إنشاء جديد")
    expect(bodyText()).toContain("اسم التذكرة")
    expect(bodyText()).toContain("حالة التذكرة")
    expect(bodyText()).toContain("مرتبطة بجهة الاتصال:")
    // Each select prints its option label: the default pipeline, status and priority are set, so the
    // trigger shows the word for the stored code while the source select is still empty.
    expect(bodyText()).toContain("مسار عمل الدعم")
    expect(bodyText()).toContain("مفتوح")
    expect(bodyText()).toContain("متوسطة")
    expect(bodyText()).toContain("اختر المصدر...")
    // The sheet's own close button carries the visually hidden label.
    expect(bodyText()).toContain("إغلاق")
    // The sheet is portalled, so the direction has to travel with the content itself.
    expect(document.querySelector('[data-slot="sheet-content"]')?.getAttribute("dir")).toBe("rtl")
  })

  it("keeps the English sheet when nothing is passed", async () => {
    await render(
      <AddTicketSheet open onClose={() => {}} contactId="contact-1" contactName="Layla" workspaceId="ws" onSuccess={() => {}} />
    )

    expect(bodyText()).toContain("Ticket name")
    expect(bodyText()).toContain("Associated with contact:")
    expect(document.querySelector('[data-slot="sheet-content"]')?.getAttribute("dir")).toBeNull()
  })

  it("sends the stored codes even though the visible words are Arabic", async () => {
    await render(
      <AddTicketSheet
        open onClose={() => {}} contactId="contact-1" contactName="Layla" workspaceId="ws"
        language="ar" dir="rtl" onSuccess={() => {}}
      />
    )

    const subject = document.getElementById("subject")
    if (!subject) throw new Error("subject input is missing")
    await act(async () => {
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!
      setValue.call(subject, "Printer on fire")
      subject.dispatchEvent(new Event("input", { bubbles: true }))
    })
    await act(async () => {})

    const form = document.querySelector("form")
    if (!form) throw new Error("form is missing")
    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    })
    await act(async () => {})
    await act(async () => {})

    expect(createTicket).toHaveBeenCalledTimes(1)
    // `مفتوح` and `متوسطة` are printed; `open` and `medium` are what the API receives.
    expect(createTicket.mock.calls[0][0]).toMatchObject({
      subject: "Printer on fire",
      status: "open",
      priority: "medium",
      contact_id: "contact-1",
      workspace_id: "ws",
    })
  })
})
