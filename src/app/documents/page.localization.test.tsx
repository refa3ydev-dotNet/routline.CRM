import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Document, DocumentFolder } from "@/lib/types/crm"

/**
 * AR4 acceptance for `/documents`: verifies Arabic/English rendering, RTL/LTR roots and portals,
 * untouched workspace filenames/folder names/custom tabs, in-place language switching without
 * resetting pagination/filters/search/selection or refetching, root vs `no_folder` semantics,
 * service error codes, and bulk edit/move/delete canonical payloads & partial failures.
 */
const state = vi.hoisted(() => ({
  language: "en" as "en" | "ar",
  applyLanguage: null as null | ((lang: string) => void),
  getAll: vi.fn(),
  getFolders: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  updateFolder: vi.fn(),
  deleteFolder: vi.fn(),
  bulk: vi.fn(),
  getDownloadUrl: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  toastInfo: vi.fn(),
}))

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "ws-docs", user: { id: "user-1" }, loading: false }),
}))
vi.mock("@/hooks/use-panel-cards", () => ({
  usePanelCards: () => ({ tableSettings: { pagination: 25 }, saveTableSettings: vi.fn() }),
}))
vi.mock("@/hooks/use-realtime-records", () => ({ useRealtimeRecords: () => {} }))
vi.mock("@/services/personal-profile", () => ({
  personalProfileService: { get: async () => ({ language: state.language }) },
}))
vi.mock("@/services/documents", () => ({
  documentsService: {
    getAll: state.getAll,
    getFolders: state.getFolders,
    update: state.update,
    delete: state.delete,
    updateFolder: state.updateFolder,
    deleteFolder: state.deleteFolder,
    bulk: state.bulk,
    getDownloadUrl: state.getDownloadUrl,
  },
}))
vi.mock("sonner", () => ({
  toast: {
    error: state.toastError,
    success: state.toastSuccess,
    info: state.toastInfo,
  },
}))

import DocumentsPage from "./page"
import { SettingsLanguageProvider, useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

const sampleDocs: Document[] = [
  {
    id: "doc-1",
    workspace_id: "ws-docs",
    name: "عقد توريد Q4.pdf",
    type: "Contract",
    document_type: "Contract",
    size: 1572864, // 1.5 MB
    folder_id: "folder-1",
    url: "https://example.test/1.pdf",
    owner_id: null,
    views_count: 2,
    links_count: 1,
    created_at: "2026-06-15T10:00:00.000Z",
    updated_at: "2026-06-15T10:00:00.000Z",
    version: "v1",
  },
  {
    id: "doc-2",
    workspace_id: "ws-docs",
    name: "Proposal_2026.docx",
    type: "Proposal",
    document_type: "Proposal",
    size: 2048, // 2.0 KB
    folder_id: null,
    url: "https://example.test/2.docx",
    owner_id: null,
    views_count: 0,
    links_count: 0,
    created_at: "2026-06-14T10:00:00.000Z",
    updated_at: "2026-06-14T10:00:00.000Z",
    version: "v2",
  },
]

const sampleFolders: DocumentFolder[] = [
  {
    id: "folder-1",
    name: "مجلد العقود Q4",
    document_count: 2,
    created_at: "2026-06-01T10:00:00.000Z",
    updated_at: "2026-06-01T10:00:00.000Z",
    version: "fv1",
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
    data: sampleDocs,
    error: null,
    meta: {
      page: 1,
      limit: 25,
      total: sampleDocs.length,
      counts: {
        documents: 2,
        folders: 1,
        no_type: 0,
        duplicates: 0,
        proposal: 1,
        contract: 1,
      },
    },
  })
  state.getFolders.mockReset().mockResolvedValue({ data: sampleFolders, error: null })
  state.update.mockReset().mockResolvedValue({ data: sampleDocs[0], error: null })
  state.delete.mockReset().mockResolvedValue({ data: null, error: null })
  state.updateFolder.mockReset().mockResolvedValue({ data: sampleFolders[0], error: null })
  state.deleteFolder.mockReset().mockResolvedValue({ data: null, error: null })
  state.bulk.mockReset().mockResolvedValue({ data: { results: [], succeeded: 1, failed: 0 }, error: null })
  state.getDownloadUrl.mockReset().mockResolvedValue({ data: { url: "https://example.test/signed" }, error: null })
  state.toastError.mockReset()
  state.toastSuccess.mockReset()
  state.toastInfo.mockReset()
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
        <DocumentsPage />
      </SettingsLanguageProvider>
    )
  })
  await vi.waitFor(() => expect(state.getAll).toHaveBeenCalled())
  const expectedTitle = language === "ar" ? "المستندات" : "Documents"
  await vi.waitFor(() => expect(container.querySelector("h1")?.textContent).toBe(expectedTitle))
  await vi.waitFor(() => expect(container.querySelector("table")).not.toBeNull())
  return container
}

describe("documents list localization & contracts", () => {
  it("localizes header, built-in tabs, summary stats, columns, sizes, folders, and <bdi> while preserving custom tabs & user names", async () => {
    localStorage.setItem(
      "crm_document_tabs",
      JSON.stringify([
        { id: "all", label: "All documents", closable: false },
        { id: "proposal", label: "Proposals", closable: true },
        { id: "custom-view-1", label: "My Contracts View", closable: true },
      ])
    )

    const container = await openPage("ar")
    const text = container.textContent ?? ""

    expect(container.querySelector('[lang="ar"][dir="rtl"]')).not.toBeNull()
    expect(container.querySelector("h1")?.textContent).toBe("المستندات")
    expect(text).toContain("مجلد جديد")
    expect(text).toContain("رفع مستند")
    expect(text).toContain("كل المستندات")
    expect(text).toContain("عروض الأسعار")
    // User-created view keeps its original name in Arabic and never writes translated labels back to storage.
    expect(text).toContain("My Contracts View")
    expect(JSON.parse(localStorage.getItem("crm_document_tabs") || "[]")[0].label).toBe("All documents")

    // Summary stats use Arabic document labels (without colliding with Contacts 'مكرر').
    expect(text).toContain("مستندات")
    expect(text).toContain("مجلدات")
    expect(text).toContain("بدون نوع")
    expect(text).toContain("المكررات")

    // Folder strip shows Arabic count and user folder name isolated in <bdi>.
    expect(text).toContain("المجلدات (1)")
    expect(text).toContain("مجلد العقود Q4")

    // Table headers & document types/sizes are translated cleanly while file names remain verbatim in <bdi>.
    const headers = [...container.querySelectorAll("thead th")].map((th) => th.textContent?.trim())
    expect(headers).toContain("الاسم")
    expect(headers).toContain("النوع")
    expect(headers).toContain("الحجم")
    expect(headers).toContain("تاريخ الرفع")
    expect(text).toContain("عقد")
    expect(text).toContain("عرض سعر")
    expect(text).toContain("1.5 م.ب")
    expect(text).toContain("2.0 ك.ب")

    const bdiNames = [...container.querySelectorAll("bdi")].map((n) => n.textContent)
    expect(bdiNames).toContain("عقد توريد Q4.pdf")
    expect(bdiNames).toContain("Proposal_2026.docx")
    expect(bdiNames).toContain("مجلد العقود Q4")
  })

  it("keeps All documents without folder filter or no_folder=true and preserves English bytes/types in English mode", async () => {
    const container = await openPage("en")
    const lastOpts = state.getAll.mock.calls.at(-1)?.[0] ?? {}
    expect(lastOpts.folder_id).toBeUndefined()
    expect(lastOpts.no_folder).toBeUndefined()

    const text = container.textContent ?? ""
    expect(container.querySelector('[lang="en"][dir="ltr"]')).not.toBeNull()
    expect(text).toContain("All documents")
    expect(text).toContain("1.5 MB")
    expect(text).toContain("2.0 KB")
    expect(text).toContain("Contract")
    expect(text).toContain("Proposal")
  })

  it("switches language in place without refetching, resetting page, or losing search and multi-selection", async () => {
    state.getAll.mockResolvedValue({
      data: sampleDocs,
      error: null,
      meta: {
        page: 1,
        limit: 25,
        total: 51,
        counts: { documents: 51, folders: 1, no_type: 0, duplicates: 0, proposal: 1, contract: 1 },
      },
    })

    const container = await openPage("en")

    // Type search, advance to page 2, and select row 1.
    const searchInput = container.querySelector<HTMLInputElement>('input[placeholder="Search documents..."]')!
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!
      setter.call(searchInput, "Q4")
      searchInput.dispatchEvent(new Event("input", { bubbles: true }))
    })
    await vi.waitFor(() => expect(state.getAll).toHaveBeenCalledWith(expect.objectContaining({ q: "Q4" })))

    const nextBtn = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("Next"))!
    await act(async () => {
      nextBtn.click()
    })
    await vi.waitFor(() => expect(state.getAll).toHaveBeenCalledWith(expect.objectContaining({ page: 2, q: "Q4" })))

    const firstRowCheckbox = container.querySelector<HTMLElement>('tbody tr [role="checkbox"]')!
    await act(async () => {
      firstRowCheckbox.click()
    })
    await vi.waitFor(() => expect(container.textContent).toContain("1 document selected"))

    const callsBeforeSwitch = state.getAll.mock.calls.length

    await act(async () => {
      state.applyLanguage!("ar")
    })
    await vi.waitFor(() => expect(container.querySelector("h1")?.textContent).toBe("المستندات"))

    // Zero extra list fetches; page 2, search "Q4", and selected row remain intact.
    expect(state.getAll.mock.calls.length).toBe(callsBeforeSwitch)
    expect(container.querySelector<HTMLInputElement>('input[placeholder="ابحث في المستندات..."]')?.value).toBe("Q4")
    expect(container.textContent).toContain("تم تحديد 1")
    expect(container.querySelector('[role="checkbox"][aria-checked="true"]')).not.toBeNull()
  })

  it("localizes bulk edit labels and partial failures while sending canonical field values", async () => {
    const container = await openPage("ar")

    // Select both documents.
    const selectAll = container.querySelector<HTMLElement>('thead [role="checkbox"]')!
    await act(async () => {
      selectAll.click()
    })
    await vi.waitFor(() => expect(container.textContent).toContain("تم تحديد 2"))

    // Open BulkEditSheet via BulkActionToolbar's Edit button.
    const editBtn = [...container.querySelectorAll("button")].find((b) => b.textContent?.trim() === "تعديل")!
    await act(async () => {
      editBtn.click()
    })
    await vi.waitFor(() => expect(document.body.textContent).toContain("تعديل السجلات المحددة (2)"))

    // Choose Arabic label "عقد" in document_type select and verify it sends "Contract".
    const triggers = [...document.querySelectorAll<HTMLElement>('[role="dialog"] button[role="combobox"]')]
    expect(triggers.length).toBe(2)

    await act(async () => {
      const down = new Event("pointerdown", { bubbles: true, cancelable: true })
      Object.assign(down, { button: 0, ctrlKey: false, pointerType: "mouse" })
      triggers[0].dispatchEvent(down)
    })
    await act(async () => {})
    const contractItem = [...document.querySelectorAll<HTMLElement>('[data-slot="select-item"]')]
      .find((el) => el.textContent?.trim() === "عقد")!
    expect(contractItem).toBeTruthy()
    await act(async () => {
      contractItem.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    // Choose "الجذر (بدون مجلد)" for folder_id -> sends null!
    await act(async () => {
      const down = new Event("pointerdown", { bubbles: true, cancelable: true })
      Object.assign(down, { button: 0, ctrlKey: false, pointerType: "mouse" })
      triggers[1].dispatchEvent(down)
    })
    await act(async () => {})
    const rootItem = [...document.querySelectorAll<HTMLElement>('[data-slot="select-item"]')]
      .find((el) => el.textContent?.trim() === "الجذر (بدون مجلد)")!
    expect(rootItem).toBeTruthy()
    await act(async () => {
      rootItem.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    state.bulk.mockResolvedValueOnce({ data: { results: [], succeeded: 2, failed: 0 }, error: null })
    const saveBulkBtn = [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')]
      .find((b) => b.textContent?.includes("حفظ"))!
    await act(async () => {
      saveBulkBtn.click()
    })

    await vi.waitFor(() =>
      expect(state.bulk).toHaveBeenCalledWith(
        "update",
        expect.any(Array),
        { fields: { document_type: "Contract", folder_id: null } }
      )
    )

    // Partial failure on bulk delete must show both failure and success toasts, never full success alone.
    await act(async () => {
      const cb = container.querySelector<HTMLElement>('thead [role="checkbox"]')!
      cb.click()
    })
    await vi.waitFor(() => expect(container.textContent).toContain("تم تحديد 2"))
    const deleteToolbarBtn = [...container.querySelectorAll("button")].find((b) => b.textContent?.trim() === "حذف")!
    await act(async () => {
      deleteToolbarBtn.click()
    })
    state.bulk.mockResolvedValueOnce({ data: { results: [], succeeded: 1, failed: 1 }, error: null })
    const confirmBulkDelete = [...document.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button')]
      .find((b) => b.textContent?.includes("حذف"))!
    await act(async () => {
      confirmBulkDelete.click()
    })
    await vi.waitFor(() => expect(state.toastError).toHaveBeenCalledWith("تعذّر حذف 1 من المستندات"))
    expect(state.toastSuccess).toHaveBeenCalledWith("تم حذف 1 من المستندات")
  })

  it("renders Move to folder and Delete confirmation modal in RTL Arabic and translates service errors by code", async () => {
    const container = await openPage("ar")

    // Trigger a confirmed Arabic-mode refresh failure with 503 storage_unavailable.
    state.getAll.mockResolvedValueOnce({
      data: [],
      error: { message: "Object storage down.", status: 503, code: "storage_unavailable" },
      meta: { page: 1, limit: 25, total: 0 },
    })
    const proposalsTab = [...container.querySelectorAll<HTMLElement>("button, span")].find(
      (el) => el.textContent?.trim() === "عروض الأسعار"
    )!
    await act(async () => {
      proposalsTab.click()
    })
    await vi.waitFor(() =>
      expect(state.toastError).toHaveBeenCalledWith("خدمة تخزين الملفات غير متاحة حاليًا. أعد المحاولة بعد قليل.")
    )

    // Restore normal data on All documents tab and verify Move-to-folder menu + Delete modal in RTL.
    state.toastError.mockReset()
    const allTab = [...container.querySelectorAll<HTMLElement>("button, span")].find(
      (el) => el.textContent?.trim() === "كل المستندات"
    )!
    await act(async () => {
      allTab.click()
    })
    await vi.waitFor(() => expect(container.querySelectorAll("tbody tr").length).toBe(2))

    // Open Move to folder menu -> RTL & Arabic labels + user folder name.
    const moveBtn = container.querySelector<HTMLButtonElement>('button[aria-label="نقل إلى مجلد"]')!
    expect(moveBtn).toBeTruthy()
    await act(async () => {
      const down = new Event("pointerdown", { bubbles: true, cancelable: true })
      Object.assign(down, { button: 0, ctrlKey: false, pointerType: "mouse" })
      moveBtn.dispatchEvent(down)
    })
    await act(async () => {})
    const menuContent = document.querySelector('[role="menu"]')!
    expect(menuContent.getAttribute("dir")).toBe("rtl")
    expect(menuContent.textContent).toContain("نقل إلى مجلد")
    expect(menuContent.textContent).toContain("الجذر (بدون مجلد)")
    expect(menuContent.textContent).toContain("مجلد العقود Q4")

    // Open Delete Modal on document row
    const deleteBtn = container.querySelector<HTMLButtonElement>('button[title="حذف"]')!
    await act(async () => {
      deleteBtn.click()
    })
    const modalDialog = document.querySelector('[role="dialog"]')!
    expect(modalDialog.closest('[dir="rtl"]')).not.toBeNull()
    expect(modalDialog.textContent).toContain("حذف المستند")
    expect(modalDialog.textContent).toContain('هل أنت متأكد من حذف "عقد توريد Q4.pdf"؟')
    expect(modalDialog.textContent).toContain("لا يمكن التراجع عن هذا الإجراء.")
  })
})
