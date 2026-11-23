import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Document as CrmDocument } from "@/lib/types/crm"

/**
 * AR4 acceptance for RecordDetailRail (objectType="document"), useRecordFields DB size formatter
 * preservation, and NoteEditorSheet standalone (omitted language vs Arabic RTL).
 */
const state = vi.hoisted(() => ({
  properties: [] as Array<Record<string, unknown>>,
  createActivity: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock("next/dynamic", () => ({
  default: () => ({ content, onChange, placeholder }: { content: string; onChange: (value: string) => void; placeholder?: string }) => (
    <textarea
      aria-label={placeholder}
      placeholder={placeholder}
      value={content}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}))
vi.mock("@/hooks/use-properties", () => ({
  useProperties: () => ({ properties: state.properties, loading: false }),
}))
vi.mock("@/services/activities", () => ({
  activitiesService: { create: state.createActivity },
}))
vi.mock("sonner", () => ({
  toast: { error: state.toastError, success: state.toastSuccess, info: vi.fn() },
}))

import { RecordDetailRail } from "./RecordDetailRail"
import { NoteEditorSheet } from "@/components/activities/NoteEditorSheet"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

beforeEach(() => {
  localStorage.clear()
  state.properties = []
  state.createActivity.mockReset().mockResolvedValue({ data: { id: "a1" }, error: null })
  state.toastError.mockReset()
  state.toastSuccess.mockReset()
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
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  localStorage.clear()
})

async function render(el: React.ReactNode) {
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => {
    await act(async () => root.unmount())
    container.remove()
  }
  await act(async () => {
    root.render(el)
  })
  return container
}

describe("RecordDetailRail with objectType=document", () => {
  it("translates built-in document labels, formats DB-backed size cleanly, and saves canonical English type value on Arabic selection", async () => {
    state.properties = [
      {
        id: "prop-size",
        name: "size",
        label: "Size",
        field_type: "number",
        group_name: "File information",
        is_archived: false,
      },
    ]

    const doc: CrmDocument = {
      id: "doc-1",
      workspace_id: "ws-docs",
      name: "عقد_2026.pdf",
      type: "Contract",
      document_type: "Contract",
      size: 1572864,
      folder_id: null,
      url: "https://example.test/doc.pdf",
      owner_id: null,
      views_count: 5,
      links_count: 2,
      created_at: "2026-06-15T10:00:00.000Z",
      updated_at: "2026-06-15T10:00:00.000Z",
    }
    const onUpdate = vi.fn().mockResolvedValue(undefined)

    const container = await render(
      <RecordDetailRail
        objectType="document"
        record={doc}
        ownerName="غير مسند"
        ownerOptions={[{ label: "غير مسند", value: "" }]}
        onUpdate={onUpdate}
        settingsHref="/documents/settings/record-fields"
        relatedCount={0}
        language="ar"
        dir="rtl"
      >
        <div />
      </RecordDetailRail>
    )

    const text = container.textContent ?? ""
    expect(container.querySelector('[aria-label="نوع الملف"]')).not.toBeNull()
    expect(container.querySelector('[aria-label="الحجم"]')).not.toBeNull()
    expect(text).toContain("عقد")
    expect(text).toContain("1.5 م.ب")

    // Expand the Details collapsible section (the second button labeled التفاصيل, after the tab bar)
    const detailsToggle = [...container.querySelectorAll<HTMLButtonElement>("button")]
      .filter((b) => b.textContent?.trim() === "التفاصيل")
      .at(-1)!
    await act(async () => {
      detailsToggle.click()
    })
    expect(container.textContent).toContain("معلومات الملف")
    expect(container.textContent).toContain("اسم الملف")

    // Edit File type inline and choose "فاتورة" -> sends { type: "Invoice" }.
    const typeDisplay = [...container.querySelectorAll<HTMLElement>("button, [role='button']")]
      .find((el) => el.textContent?.trim() === "عقد")!
    expect(typeDisplay).toBeTruthy()
    await act(async () => {
      typeDisplay.click()
    })

    const combobox = container.querySelector<HTMLElement>('button[role="combobox"]')!
    await act(async () => {
      const down = new Event("pointerdown", { bubbles: true, cancelable: true })
      Object.assign(down, { button: 0, ctrlKey: false, pointerType: "mouse" })
      combobox.dispatchEvent(down)
    })
    await act(async () => {})

    const optionLabels = [...document.querySelectorAll<HTMLElement>('[data-slot="select-item"]')]
      .map((el) => el.textContent?.trim())
    expect(optionLabels).toEqual(["عرض سعر", "عقد", "فاتورة", "عام"])

    const invoiceOpt = [...document.querySelectorAll<HTMLElement>('[data-slot="select-item"]')]
      .find((el) => el.textContent?.trim() === "فاتورة")!
    await act(async () => {
      invoiceOpt.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    await vi.waitFor(() => expect(onUpdate).toHaveBeenCalledWith({ type: "Invoice" }))
  })
})

describe("NoteEditorSheet localization & default fallback", () => {
  it("keeps English LTR copy untouched when language prop is omitted", async () => {
    await render(
      <NoteEditorSheet open onClose={() => {}} onSaved={() => {}} entityType="document" entityId="d1" workspaceId="ws" />
    )
    const sheet = document.querySelector('[role="dialog"]')!
    expect(sheet.getAttribute("dir")).toBe("ltr")
    expect(sheet.textContent).toContain("Note")
    expect(sheet.textContent).toContain("Associated with 1 record")
    expect(sheet.textContent).toContain("In 3 business days (Thursday)")
    expect(sheet.textContent).toContain("Create note")
  })

  it("localizes NoteEditorSheet into Arabic RTL with localized weekday and safe error mapping when passed", async () => {
    state.createActivity.mockResolvedValueOnce({
      data: null,
      error: { message: "Forbidden", status: 403, code: "permission_denied" },
    })

    await render(
      <NoteEditorSheet
        open
        onClose={() => {}}
        onSaved={() => {}}
        entityType="document"
        entityId="d1"
        workspaceId="ws"
        language="ar"
        dir="rtl"
      />
    )
    const sheet = document.querySelector('[role="dialog"]')!
    expect(sheet.getAttribute("dir")).toBe("rtl")
    expect(sheet.textContent).toContain("ملاحظة")
    expect(sheet.textContent).toContain("لـ")
    expect(sheet.textContent).toContain("مستند")
    expect(sheet.textContent).toContain("مرتبطة بسجل واحد")
    expect(sheet.textContent).toContain("خلال 3 أيام عمل")
    expect(sheet.textContent).toContain("إنشاء ملاحظة")

    const editor = sheet.querySelector<HTMLTextAreaElement>("textarea")!
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!
      setter.call(editor, "ملاحظة تجريبية")
      editor.dispatchEvent(new Event("input", { bubbles: true }))
    })
    const saveBtn = [...sheet.querySelectorAll<HTMLButtonElement>("button")].find((b) =>
      b.textContent?.includes("إنشاء ملاحظة")
    )!
    await act(async () => {
      saveBtn.click()
    })
    await vi.waitFor(() =>
      expect(state.toastError).toHaveBeenCalledWith("لا تملك صلاحية لهذا الإجراء.")
    )
  })
})
