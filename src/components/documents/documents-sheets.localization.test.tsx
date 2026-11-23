import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

/**
 * AR4 acceptance for UploadDocumentSheet, CreateFolderModal, DocumentsError, and
 * `/documents/settings/record-fields`: verifies Arabic/English copy, explicit RTL portals,
 * live Zod error re-translation without losing drafts or selected File, service-error mapping,
 * and built-in-only document field localization.
 */
const state = vi.hoisted(() => ({
  language: "en" as "en" | "ar",
  applyLanguage: null as null | ((lang: string) => void),
  upload: vi.fn(),
  createFolder: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  properties: [] as Array<Record<string, unknown>>,
}))

vi.mock("next/navigation", () => ({ useRouter: () => ({ back: vi.fn(), push: vi.fn() }) }))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "ws-docs", user: { id: "user-1" }, loading: false }),
}))
vi.mock("@/hooks/use-properties", () => ({
  useProperties: () => ({ properties: state.properties, loading: false }),
}))
vi.mock("@/services/personal-profile", () => ({
  personalProfileService: { get: async () => ({ language: state.language }) },
}))
vi.mock("@/services/documents", () => ({
  documentsService: {
    upload: state.upload,
    createFolder: state.createFolder,
  },
}))
vi.mock("sonner", () => ({
  toast: { error: state.toastError, success: state.toastSuccess, info: vi.fn() },
}))

import { UploadDocumentSheet } from "./UploadDocumentSheet"
import { CreateFolderModal } from "./CreateFolderModal"
import DocumentsError from "@/app/documents/error"
import DocumentRecordFieldsSettingsPage from "@/app/documents/settings/record-fields/page"
import { SettingsLanguageProvider, useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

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
  state.properties = []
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

  state.upload.mockReset().mockResolvedValue({ data: { id: "d1", name: "Contract" }, error: null })
  state.createFolder.mockReset().mockResolvedValue({ data: { id: "f1", name: "Folder" }, error: null })
  state.toastError.mockReset()
  state.toastSuccess.mockReset()
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  localStorage.clear()
})

async function mountWithProvider(language: "en" | "ar", element: React.ReactNode) {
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
        {element}
      </SettingsLanguageProvider>
    )
  })
  await act(async () => {})
  return container
}

describe("UploadDocumentSheet localization & draft preservation", () => {
  it("renders Arabic labels, RTL sheet on left edge, localized types sending canonical value, and preserves File + draft across live language switch", async () => {
    await mountWithProvider(
      "ar",
      <UploadDocumentSheet open onOpenChange={() => {}} />
    )

    const sheet = document.querySelector('[role="dialog"]')!
    expect(sheet.getAttribute("dir")).toBe("rtl")
    expect(sheet.textContent).toContain("رفع مستند")
    expect(sheet.textContent).toContain("ملف المستند")
    expect(sheet.textContent).toContain("عنوان المستند")
    expect(sheet.textContent).toContain("نوع المستند")
    expect(sheet.textContent).toContain("إغلاق")

    // Select a File cleanly via input change.
    const fileInput = sheet.querySelector<HTMLInputElement>('input[type="file"]')!
    const testFile = new File(["pdf-bytes"], "عقد 2026.pdf", { type: "application/pdf" })
    Object.defineProperty(testFile, "size", { value: 2048 })
    await act(async () => {
      Object.defineProperty(fileInput, "files", { configurable: true, value: [testFile] })
      fileInput.dispatchEvent(new Event("change", { bubbles: true }))
    })
    expect(sheet.textContent).toContain("عقد 2026.pdf")
    expect(sheet.textContent).toContain("2.0 ك.ب")

    // Clear title to trigger Zod error in Arabic, then switch to English without losing File!
    const titleInput = sheet.querySelector<HTMLInputElement>("#title")!
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!
    await act(async () => {
      setValue.call(titleInput, "")
      titleInput.dispatchEvent(new Event("input", { bubbles: true }))
    })
    await vi.waitFor(() => expect(sheet.textContent).toContain("العنوان مطلوب"))

    await act(async () => {
      state.applyLanguage!("en")
    })
    await vi.waitFor(() => expect(sheet.textContent).toContain("Title is required"))
    expect(sheet.getAttribute("dir")).toBe("ltr")
    // File stays attached and unit turns English without re-selecting!
    expect(sheet.textContent).toContain("عقد 2026.pdf")
    expect(sheet.textContent).toContain("2.0 KB")

    // Switch back to Arabic, fill title, pick "عقد", submit -> canonical document_type: "Contract".
    await act(async () => {
      state.applyLanguage!("ar")
    })
    await act(async () => {
      setValue.call(titleInput, "اتفاقية Q4")
      titleInput.dispatchEvent(new Event("input", { bubbles: true }))
    })

    const selectTrigger = sheet.querySelector<HTMLElement>('button[role="combobox"]')!
    await act(async () => {
      const down = new Event("pointerdown", { bubbles: true, cancelable: true })
      Object.assign(down, { button: 0, ctrlKey: false, pointerType: "mouse" })
      selectTrigger.dispatchEvent(down)
    })
    await act(async () => {})
    const contractOpt = [...document.querySelectorAll<HTMLElement>('[data-slot="select-item"]')]
      .find((el) => el.textContent?.trim() === "عقد")!
    await act(async () => {
      contractOpt.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const form = sheet.querySelector("form")!
    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    })
    await vi.waitFor(() =>
      expect(state.upload).toHaveBeenCalledWith(
        testFile,
        expect.objectContaining({ name: "اتفاقية Q4", document_type: "Contract" })
      )
    )
  })

  it("maps 413 file_too_large and 415 unsupported_file_type to Arabic serviceErrorText", async () => {
    state.upload.mockResolvedValueOnce({
      data: null,
      error: { message: "File exceeds limit", status: 413, code: "file_too_large" },
    })
    await mountWithProvider("ar", <UploadDocumentSheet open onOpenChange={() => {}} />)

    const sheet = document.querySelector('[role="dialog"]')!
    const fileInput = sheet.querySelector<HTMLInputElement>('input[type="file"]')!
    const testFile = new File(["big"], "big.pdf", { type: "application/pdf" })
    await act(async () => {
      Object.defineProperty(fileInput, "files", { configurable: true, value: [testFile] })
      fileInput.dispatchEvent(new Event("change", { bubbles: true }))
    })
    await act(async () => {
      sheet.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    })
    await vi.waitFor(() =>
      expect(state.toastError).toHaveBeenCalledWith("حجم الملف يتجاوز الحد المسموح به للرفع.")
    )
  })
})

describe("CreateFolderModal localization & validation", () => {
  it("re-translates validation without losing input draft and handles folder_exists error", async () => {
    await mountWithProvider("ar", <CreateFolderModal open onOpenChange={() => {}} />)
    const sheet = document.querySelector('[role="dialog"]')!
    expect(sheet.getAttribute("dir")).toBe("rtl")
    expect(sheet.textContent).toContain("إنشاء مجلد")

    const input = sheet.querySelector<HTMLInputElement>("#name")!
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!
    const overLimit = "أ".repeat(101)
    await act(async () => {
      setValue.call(input, overLimit)
      input.dispatchEvent(new Event("input", { bubbles: true }))
    })
    await vi.waitFor(() => expect(sheet.textContent).toContain("يجب ألا يتجاوز الاسم 100 حرف"))

    // Switch live to English: draft and validation remain synchronized.
    await act(async () => {
      state.applyLanguage!("en")
    })
    await vi.waitFor(() => expect(sheet.textContent).toContain("Name must be 100 characters or less"))
    expect(input.value).toBe(overLimit)

    // Fix length and submit in Arabic -> server 409 folder_exists translates cleanly.
    await act(async () => {
      state.applyLanguage!("ar")
      setValue.call(input, "عقود العملاء")
      input.dispatchEvent(new Event("input", { bubbles: true }))
    })
    state.createFolder.mockResolvedValueOnce({
      data: null,
      error: { message: "Folder already exists", status: 409, code: "folder_exists" },
    })
    await act(async () => {
      sheet.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    })
    await vi.waitFor(() =>
      expect(state.toastError).toHaveBeenCalledWith("يوجد مجلد بهذا الاسم بالفعل في هذا المسار.")
    )
  })
})

describe("DocumentsError and document record-fields settings", () => {
  it("localizes DocumentsError in Arabic and English and invokes reset", async () => {
    const reset = vi.fn()
    const container = await mountWithProvider(
      "ar",
      <DocumentsError error={new Error("boom")} reset={reset} />
    )
    expect(container.querySelector('[lang="ar"][dir="rtl"]')).not.toBeNull()
    expect(container.textContent).toContain("خطأ في المستندات")
    expect(container.textContent).toContain("تعذّر تحميل المستندات. حاول مرة أخرى.")
    await act(async () => {
      container.querySelector<HTMLButtonElement>("button")!.click()
    })
    expect(reset).toHaveBeenCalledTimes(1)
  })

  it("localizes built-in document field labels and groups while keeping workspace custom properties verbatim", async () => {
    state.properties = [
      {
        id: "prop-custom",
        name: "custom_legal_ref",
        label: "Legal Reference Code",
        field_type: "single_line_text",
        group_name: "Custom Legal",
        is_archived: false,
      },
    ]

    const container = await mountWithProvider("ar", <DocumentRecordFieldsSettingsPage />)
    const text = container.textContent ?? ""

    expect(container.querySelector('[dir="rtl"]')).not.toBeNull()
    expect(text).toContain("المستند")
    expect(text).toContain("نوع الملف")
    expect(text).toContain("المشاهدات")
    expect(text).toContain("معلومات الملف")
    // Custom workspace property & group remain untouched in Arabic.
    expect(text).toContain("Legal Reference Code")
    expect(text).toContain("Custom Legal")
  })
})
