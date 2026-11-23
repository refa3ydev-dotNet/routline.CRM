import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

/**
 * L4 part 4 acceptance for the record page layout editor. The shell, the card rows and the
 * customization tab are asserted in Arabic, in English, and with no language at all. Card labels
 * come from the server catalog as data, so the test also proves the editor prints the translated
 * label while the card list keeps its own ids and order.
 */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, back: () => {} }) }))

const mocked = vi.hoisted(() => ({ layout: null as unknown }))
vi.mock("@/hooks/use-record-page-layout", () => ({
  useRecordPageLayout: () => mocked.layout,
}))

import { RecordPageLayoutEditor } from "./RecordPageLayoutEditor"

const catalog = [
  { id: "about", label: "About this company", type: "property", region: "details", locked: true, supported: true, default_enabled: true },
  { id: "assoc", label: "Association card", type: "association", region: "related", locked: false, supported: true, default_enabled: true },
]

const regions = [
  { id: "details", cards: [{ id: "about", enabled: true }] },
  { id: "related", cards: [{ id: "assoc", enabled: true }] },
]

function layoutValue(overrides: Record<string, unknown> = {}) {
  mocked.layout = {
    snapshot: {
      object_type: "company",
      layout: { regions },
      default_layout: { regions },
      catalog,
      version: "11111111-1111-1111-1111-111111111111",
      source: "custom",
      can_manage: true,
      authorization_revision: 3,
    },
    draft: regions,
    setDraft: () => {},
    loading: false,
    saving: false,
    hasChanges: false,
    save: async () => true,
    reset: () => true,
    retry: () => {},
    loadError: null,
    saveError: null,
    conflict: false,
    blocked: false,
    canManage: true,
    catalog,
    defaultLayout: { regions },
    version: "11111111-1111-1111-1111-111111111111",
    ...overrides,
  }
}

let dispose: (() => Promise<void>) | undefined

afterEach(async () => {
  await dispose?.()
  dispose = undefined
})

async function renderEditor(props: { language?: string; dir?: "ltr" | "rtl"; moduleName?: string; overrides?: Record<string, unknown> }) {
  layoutValue(props.overrides)
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => {
    root.render(
      <RecordPageLayoutEditor
        objectType="company"
        moduleName={props.moduleName ?? "Company"}
        backHref="/companies"
        language={props.language}
        dir={props.dir}
      />
    )
  })
  return container
}

async function openSettingsTab(container: HTMLElement) {
  const tab = [...container.querySelectorAll("button")].find((b) => b.textContent?.trim() === "الإعدادات")
  if (!tab) throw new Error("settings tab not found")
  await act(async () => { tab.dispatchEvent(new MouseEvent("click", { bubbles: true })) })
}

describe("record page layout editor localization", () => {
  it("translates the shell and the card rows into Arabic", async () => {
    const container = await renderEditor({ language: "ar" })
    expect(container.querySelector("[dir]")?.getAttribute("dir")).toBe("rtl")
    expect(container.textContent).toContain("صفحة سجل الشركة")
    expect(container.textContent).toContain("العرض الافتراضي")
    expect(container.textContent).toContain("تعديل التخطيط")
    expect(container.textContent).toContain("الإعدادات")
    expect(container.textContent).toContain("حفظ وخروج")
    // A card label is catalog data; only its printed form is translated.
    expect(container.textContent).toContain("عن هذه الشركة")
    expect(container.textContent).toContain("قالب عن هذه الشركة")
    expect(container.textContent).toContain("بطاقة ارتباط")
    expect(container.textContent).toContain("السجل")
    expect(container.textContent).toContain("الخط الزمني لنشاط عملائك.")
    expect(container.textContent).not.toContain("Default view")
  })

  it("translates the customization tab when it is opened", async () => {
    const container = await renderEditor({ language: "ar" })
    await openSettingsTab(container)
    expect(container.textContent).toContain("تخصيص المستخدم")
    expect(container.textContent).toContain("حدّد أين يُسمح للمستخدمين بإعادة ترتيب البطاقات")
    expect(container.textContent).toContain("الشريط الجانبي الأيسر")
    expect(container.textContent).toContain("الشريط الجانبي الأيمن")
    expect(container.textContent).toContain("ستظهر أي بطاقات جديدة تُضاف إلى هذا العرض")
    expect(container.textContent).toContain("التخصيص لكل مستخدم غير متاح في هذا الإصدار")
  })

  it("keeps the English editor identical for English", async () => {
    const container = await renderEditor({ language: "en" })
    expect(container.querySelector("[dir]")?.getAttribute("dir")).toBe("ltr")
    expect(container.textContent).toContain("Company record page")
    expect(container.textContent).toContain("Default view")
    expect(container.textContent).toContain("About this company")
    expect(container.textContent).toContain("About this company · template")
    expect(container.textContent).not.toMatch(/[\u0600-\u06FF]/)
  })

  it("stays English for a module that passes no language", async () => {
    const container = await renderEditor({})
    expect(container.textContent).toContain("Company record page")
    expect(container.textContent).toContain("Edit layout")
    expect(container.textContent).not.toMatch(/[\u0600-\u06FF]/)
  })

  it("honours an explicit direction even when the language is English", async () => {
    const container = await renderEditor({ language: "en", dir: "rtl" })
    expect(container.querySelector("[dir]")?.getAttribute("dir")).toBe("rtl")
    expect(container.textContent).toContain("Company record page")
  })

  it("renders region names and a conflict banner from the server catalog", async () => {
    const container = await renderEditor({ language: "en", overrides: { conflict: true } })
    expect(container.textContent).toContain("Details")
    expect(container.textContent).toContain("Related")
    expect(container.textContent).toContain("This layout changed in another session")
  })
})
