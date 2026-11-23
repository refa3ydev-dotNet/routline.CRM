import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

/**
 * L4 acceptance for the lead status and legal basis selects: opening the real select must show the
 * option words (Arabic in Arabic, the original English words in English) while the code sent to the
 * API stays the same. Passing the code straight to the dictionary printed `lead status.New`.
 */
const state = vi.hoisted(() => ({
  language: 'en' as 'en' | 'ar',
  create: vi.fn(),
}))

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.ComponentProps<'a'> & { href: string }) =>
    <a href={href} {...props}>{children}</a>,
}))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({
    workspaceId: "workspace",
    user: { id: "user" },
    activeWorkspace: { clerk_org_id: "org" },
  }),
}))
vi.mock("@/services/personal-profile", () => ({
  personalProfileService: { get: async () => ({ language: state.language }) },
}))
vi.mock("@/services/auth", () => ({
  authService: { listProfiles: async () => ({ data: [] }) },
}))
vi.mock("@/services/contacts", () => ({ contactsService: { create: state.create } }))
vi.mock("@/hooks/use-realtime-records", () => ({ useRealtimeRecords: () => {} }))
vi.mock("@/services/form-layouts", async () => {
  const { makeFormLayoutSnapshot } = await import("@/test/form-layout-test-fixtures")
  return {
    formLayoutsService: {
      get: async () => ({ data: makeFormLayoutSnapshot("contact"), error: null }),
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
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))

import { CreateContactSheet } from "./create-contact-sheet"
import { SettingsLanguageProvider } from "@/components/settings/SettingsLanguageProvider"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

beforeEach(() => {
  state.language = 'en'
  state.create.mockImplementation(async () => ({ data: { id: "contact-1" }, error: null }))
  Object.defineProperty(window, "matchMedia", { configurable: true, value: () => ({
    matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {},
  }) })
  Object.defineProperty(window, "ResizeObserver", { configurable: true, value: class {
    observe() {} unobserve() {} disconnect() {}
  } })
  // Radix checks pointer capture and scrolling while it moves focus into the open select.
  Object.defineProperty(Element.prototype, "hasPointerCapture", { configurable: true, value: () => false })
  Object.defineProperty(Element.prototype, "setPointerCapture", { configurable: true, value: () => {} })
  Object.defineProperty(Element.prototype, "releasePointerCapture", { configurable: true, value: () => {} })
  Object.defineProperty(Element.prototype, "scrollIntoView", { configurable: true, value: () => {} })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  state.create.mockReset()
})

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
        <CreateContactSheet open onOpenChange={() => {}} />
      </SettingsLanguageProvider>
    )
  })
  // The profile read resolves after mount; the extra tick lets the provider publish the language.
  await act(async () => {})
}

/** Radix opens the list on a mouse pointerdown; `pointerType` decides which branch runs. */
async function openSelect(id: string) {
  const trigger = document.getElementById(id)
  if (!trigger) throw new Error(`select ${id} is missing`)
  await act(async () => {
    const down = new Event("pointerdown", { bubbles: true, cancelable: true })
    Object.assign(down, { button: 0, ctrlKey: false, pointerType: "mouse" })
    trigger.dispatchEvent(down)
  })
  await act(async () => {})
}

function optionTexts(): string[] {
  return [...document.querySelectorAll('[data-slot="select-item"]')]
    .map(node => (node.textContent ?? "").trim())
}

/** The open list only: the trigger's own placeholder is not an option. */
function openListText(): string {
  return document.querySelector('[data-slot="select-content"]')?.textContent ?? ""
}

/** Picks a visible option by its rendered word, exactly as a user would. */
async function chooseOption(label: string) {
  const item = [...document.querySelectorAll<HTMLElement>('[data-slot="select-item"]')]
    .find(node => (node.textContent ?? "").trim() === label)
  if (!item) throw new Error(`option "${label}" is missing from ${optionTexts().join(", ")}`)
  await act(async () => { item.dispatchEvent(new MouseEvent("click", { bubbles: true })) })
  await act(async () => {})
}

async function type(input: HTMLElement, value: string) {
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
  await act(async () => {})
}

describe("create contact sheet option labels", () => {
  it("shows the original English words, not dictionary keys", async () => {
    await renderSheet('en')

    await openSelect("lead_status")
    expect(optionTexts()).toEqual([
      "New", "Open", "In Progress", "Open Deal",
      "Unqualified", "Attempted to Contact", "Connected", "Bad Timing",
    ])
    expect(openListText()).not.toContain("lead status.")

    await openSelect("legal_basis")
    expect(optionTexts()).toEqual(["Legitimate interest", "Consent", "Contract"])
    expect(openListText()).not.toContain("legal basis.")
  })

  it("shows the Arabic words in Arabic", async () => {
    await renderSheet('ar')

    await openSelect("lead_status")
    expect(optionTexts()).toEqual([
      "جديد", "مفتوح", "قيد التنفيذ", "صفقة مفتوحة",
      "غير مؤهل", "تمت محاولة التواصل", "متواصل", "توقيت غير مناسب",
    ])

    await openSelect("legal_basis")
    expect(optionTexts()).toEqual(["مصلحة مشروعة", "موافقة", "عقد"])
  })

  it("sends the same codes when the Arabic words are picked", async () => {
    await renderSheet('ar')
    await type(document.getElementById("first_name")!, "Layla")

    await openSelect("lead_status")
    await chooseOption("جديد")
    // The account preference changed, never the stored value: the trigger echoes the Arabic word.
    expect(document.getElementById("lead_status")?.textContent).toContain("جديد")

    await openSelect("legal_basis")
    await chooseOption("موافقة")

    await submit()

    expect(state.create).toHaveBeenCalledTimes(1)
    const [payload] = state.create.mock.calls[0]
    expect(payload).toMatchObject({
      first_name: "Layla",
      lead_status: "new",
      gdpr_legal_basis: "consent",
    })
  })
})
