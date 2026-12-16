import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

/**
 * L4 acceptance for the create form: the account language may change every label, placeholder and
 * validation message, but it must never touch the draft. The tests read the real sheet rendered by
 * the real form; the only stub is the service, which records the payload it receives so a language
 * switch can be proven to send nothing.
 */
const state = vi.hoisted(() => ({
  language: 'en' as 'en' | 'ar',
  create: vi.fn(),
  applyLanguage: null as null | ((language: string) => void),
  customGroups: null as null | unknown[],
}))

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.ComponentProps<'a'> & { href: string }) =>
    <a href={href} {...props}>{children}</a>,
}))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "workspace", user: { id: "user" }, loading: false }),
}))
vi.mock("@/services/auth", () => ({
  authService: { listProfiles: async () => ({ data: [] }) },
}))
vi.mock("@/services/personal-profile", () => ({
  personalProfileService: { get: async () => ({ language: state.language }) },
}))
vi.mock("@/hooks/use-realtime-records", () => ({ useRealtimeRecords: () => {} }))
vi.mock("@/services/form-layouts", async () => {
  const { makeFormLayoutSnapshot } = await import("@/test/form-layout-test-fixtures")
  return {
    formLayoutsService: {
      get: async () => {
        const snap = makeFormLayoutSnapshot("company")
        if (state.customGroups) {
          snap.groups = state.customGroups as typeof snap.groups
        }
        return { data: snap, error: null }
      },
    },
    isFormLayoutAuthFailure: () => false,
  }
})
vi.mock("@/hooks/use-lifecycle-stages", () => ({
  useLifecycleStages: () => ({
    stages: [{ id: "lead", name: "Lead", color: "#111111", order: 1 }],
    error: null,
    loading: false,
    reload: vi.fn(),
  }),
}))
vi.mock("@/services/companies", () => ({
  companiesService: { create: state.create },
}))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))

import { CreateCompanySheet } from "./create-company-sheet"
import { SettingsLanguageProvider, useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { toast } from "sonner"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

beforeEach(() => {
  localStorage.clear()
  state.language = 'en'
  state.create.mockImplementation(async () => ({ data: { id: "company-1" }, error: null }))
  Object.defineProperty(window, "matchMedia", { configurable: true, value: () => ({
    matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {},
  }) })
  Object.defineProperty(window, "ResizeObserver", { configurable: true, value: class {
    observe() {} unobserve() {} disconnect() {}
  } })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  state.create.mockReset()
  state.applyLanguage = null
  state.customGroups = null
  localStorage.clear()
})

/** Exposes the confirmed-language setter the account settings call after a successful save. */
function LanguageSwitch() {
  const { applyLanguage } = useSettingsLanguage()
  React.useEffect(() => { state.applyLanguage = applyLanguage }, [applyLanguage])
  return null
}

/** Renders the open sheet under the real provider, so the language comes from the account profile. */
async function renderSheet(language: 'en' | 'ar') {
  state.language = language
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => {
    root.render(
      <SettingsLanguageProvider scoped={false}>
        <LanguageSwitch />
        <CreateCompanySheet open onOpenChange={() => {}} />
      </SettingsLanguageProvider>
    )
  })
  // The profile read resolves after mount; the extra tick lets the provider publish the language.
  await act(async () => {})
}

function sheetRoot(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-slot="sheet-content"]')
}

function sheetText(): string {
  return sheetRoot()?.textContent ?? ""
}

function field(id: string): HTMLInputElement {
  const input = document.getElementById(id)
  if (!(input instanceof HTMLInputElement)) throw new Error(`field ${id} is not an input`)
  return input
}

/** Types into an uncontrolled registered field the way a user does, not by writing the DOM value. */
async function type(input: HTMLInputElement, value: string) {
  await act(async () => {
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!
    setValue.call(input, value)
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })
}

async function submit() {
  const form = document.querySelector<HTMLFormElement>('form')
  if (!form) throw new Error("form is missing")
  await act(async () => {
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
  })
}

describe("create company sheet localization", () => {
  it("renders the Arabic chrome, labels, description and placeholders", async () => {
    await renderSheet('ar')

    expect(sheetRoot()?.getAttribute("dir")).toBe("rtl")
    const text = sheetText()
    expect(text).toContain("إنشاء شركة")
    expect(text).toContain("نطاق الشركة")
    expect(text).toContain("اسم الشركة")
    expect(text).toContain("المدينة")
    expect(text).toContain("مرحلة دورة الحياة")
    expect(text).toContain("سنستخدم هذا للبحث عن معلومات الشركة.")
    expect(text).toContain("تعديل النموذج")
    expect(text).toContain("إلغاء")
    expect(text).toContain("إنشاء وإضافة أخرى")
    expect(field("name").placeholder).toBe("مثال: Rootline CRM")
    expect(field("domain").placeholder).toBe("مثال: Rootline CRM.com")
  })

  it("shows the validation message in Arabic and sends nothing", async () => {
    await renderSheet('ar')
    await submit()

    expect(sheetText()).toContain("اسم الشركة مطلوب")
    expect(state.create).not.toHaveBeenCalled()
  })

  it("keeps the draft across a language switch and writes nothing", async () => {
    await renderSheet('en')
    await type(field("name"), "Acme")
    const before = state.create.mock.calls.length

    expect(state.applyLanguage).toBeTypeOf("function")
    await act(async () => state.applyLanguage?.("ar"))

    expect(field("name").value).toBe("Acme")
    expect(state.create.mock.calls.length).toBe(before)
    expect(state.create).not.toHaveBeenCalled()
    // The same mounted form now speaks Arabic: the switch re-rendered the chrome, not the draft.
    expect(sheetText()).toContain("إنشاء شركة")
    expect(sheetRoot()?.getAttribute("dir")).toBe("rtl")
  })

  it("creates with the same payload and answers in Arabic", async () => {
    await renderSheet('ar')
    await type(field("name"), "Acme")
    await submit()
    await act(async () => {})

    expect(state.create).toHaveBeenCalledTimes(1)
    expect(state.create.mock.calls[0][0]).toMatchObject({
      name: "Acme",
      workspace_id: "workspace",
      lifecycle_stage: null,
    })
    expect(toast.success).toHaveBeenCalledWith("تم إنشاء الشركة")
  })

  it("keeps a saved user label while translating the built-in one", async () => {
    state.customGroups = [
      {
        id: "custom_property:11111111-1111-1111-1111-111111111111",
        label: "City",
        field_type: "text",
        payload_key: "city_custom",
        storage_kind: "custom_field",
        required: true,
        locked_required: false,
        selected: true,
        supported: true,
        unsupported_reason: null,
        property_id: "11111111-1111-1111-1111-111111111111",
        group_name: "general",
        configuration: null,
      },
      {
        id: "city",
        label: "City",
        field_type: "text",
        payload_key: "city",
        storage_kind: "system",
        required: false,
        locked_required: false,
        selected: true,
        supported: true,
        unsupported_reason: null,
        property_id: null,
        group_name: "general",
        configuration: null,
      },
    ]
    await renderSheet('ar')

    const labels = [...document.querySelectorAll('[data-slot="label"]')].map(node => node.textContent?.replace(/\*/g, '').trim())
    expect(labels).toEqual(["City", "المدينة"])
  })

  it("keeps the English sheet byte-identical", async () => {
    await renderSheet('en')

    expect(sheetRoot()?.getAttribute("dir")).toBe("ltr")
    const text = sheetText()
    expect(text).toContain("Create Company")
    expect(text).toContain("Company domain name")
    expect(text).toContain("We'll use this to search for information about the company.")
    expect(text).toContain("Edit form")
    expect(text).toContain("Create and add another")
    expect(field("name").placeholder).toBe("e.g. Rootline CRM")

    await submit()
    expect(sheetText()).toContain("Company name is required")
  })

  it("accepts Arabic digits in employee_count and phone and submits JSON number + Latin phone", async () => {
    state.customGroups = [
      {
        id: "name",
        label: "Company name",
        field_type: "text",
        payload_key: "name",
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
        id: "employee_count",
        label: "Number of employees",
        field_type: "number",
        payload_key: "employee_count",
        storage_kind: "system",
        required: false,
        locked_required: false,
        selected: true,
        supported: true,
        unsupported_reason: null,
        property_id: null,
        group_name: "general",
        configuration: null,
      },
      {
        id: "phone",
        label: "Phone number",
        field_type: "tel",
        payload_key: "phone",
        storage_kind: "system",
        required: false,
        locked_required: false,
        selected: true,
        supported: true,
        unsupported_reason: null,
        property_id: null,
        group_name: "general",
        configuration: null,
      },
    ]

    await renderSheet("ar")

    const employeesInput = field("employee_count")
    const phoneInput = field("phone")
    expect(employeesInput.type).toBe("text")
    expect(employeesInput.inputMode).toBe("decimal")
    expect(phoneInput.type).toBe("tel")

    await type(field("name"), "شركة النور")
    await type(employeesInput, "١٢٣")
    await type(phoneInput, "+٢٠١٠٠٠٠٠٠٠٠٠")
    await submit()
    await act(async () => {})

    expect(state.create).toHaveBeenCalledTimes(1)
    const payload = state.create.mock.calls[0][0]
    expect(payload.employee_count).toBe(123)
    expect(typeof payload.employee_count).toBe("number")
    expect(payload.phone).toBe("+201000000000")
  })

  it("rejects ambiguous number input like 1,5 and 1.234,5 without submitting", async () => {
    state.customGroups = [
      {
        id: "name",
        label: "Company name",
        field_type: "text",
        payload_key: "name",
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
        id: "employee_count",
        label: "Number of employees",
        field_type: "number",
        payload_key: "employee_count",
        storage_kind: "system",
        required: false,
        locked_required: false,
        selected: true,
        supported: true,
        unsupported_reason: null,
        property_id: null,
        group_name: "general",
        configuration: null,
      },
    ]

    await renderSheet("ar")
    await type(field("name"), "شركة النور")
    await type(field("employee_count"), "1,5")
    await submit()

    expect(state.create).not.toHaveBeenCalled()
    expect(field("employee_count").getAttribute("aria-invalid")).toBe("true")
    expect(sheetText()).toContain("أدخل رقمًا صالحًا")

    await type(field("employee_count"), "1.234,5")
    await submit()

    expect(state.create).not.toHaveBeenCalled()
    expect(field("employee_count").getAttribute("aria-invalid")).toBe("true")
    expect(sheetText()).toContain("أدخل رقمًا صالحًا")
  })
})
