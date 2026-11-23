import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({
  list: vi.fn(),
  folders: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  deleteFolder: vi.fn(),
  bulk: vi.fn(),
}))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }))
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ workspaceId: "workspace-a", loading: false }) }))
vi.mock("@/hooks/use-panel-cards", () => ({
  usePanelCards: () => ({ tableSettings: { pagination: 25 }, saveTableSettings: vi.fn() }),
}))
vi.mock("@/hooks/use-realtime-records", () => ({ useRealtimeRecords: () => {} }))
vi.mock("@/services/documents", () => ({
  documentsService: {
    getAll: state.list,
    getFolders: state.folders,
    update: state.update,
    delete: state.delete,
    deleteFolder: state.deleteFolder,
    bulk: state.bulk,
  },
}))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))
vi.mock("@/components/documents/UploadDocumentSheet", () => ({ UploadDocumentSheet: () => null }))
vi.mock("@/components/documents/CreateFolderModal", () => ({ CreateFolderModal: () => null }))
vi.mock("@/components/crm/ExportSlideOver", () => ({ ExportSlideOver: () => null }))
vi.mock("@/components/crm/CrmFilterSidebar", () => ({ CrmFilterSidebar: () => null }))
vi.mock("@/components/crm/CrmTabs", () => ({ CrmTabs: () => null }))
vi.mock("@/components/crm/SummaryStatsBar", () => ({
  SummaryStatsBar: ({ onFilterChange }: any) => (
    <button data-testid="folders" onClick={() => onFilterChange("folders")}>
      Folders
    </button>
  ),
}))
vi.mock("@/components/crm/CrmFilterBar", () => ({
  CrmFilterBar: ({ activeFilters, onSearchChange }: any) => (
    <>
      <button
        data-testid="last-seven"
        onClick={() => activeFilters.find((f: any) => f.id === "createDate").onChange("last_7_days")}
      >
        Last seven days
      </button>
      <button
        data-testid="last-thirty"
        onClick={() => activeFilters.find((f: any) => f.id === "createDate").onChange("last_30_days")}
      >
        Last thirty days
      </button>
      <button
        data-testid="last-ninety"
        onClick={() => activeFilters.find((f: any) => f.id === "createDate").onChange("last_90_days")}
      >
        Last ninety days
      </button>
      <button
        data-testid="date"
        onClick={() => activeFilters.find((f: any) => f.id === "createDate").onChange("today")}
      >
        Today
      </button>
      <button data-testid="search" onClick={() => onSearchChange("new")}>
        Search new
      </button>
    </>
  ),
}))

import DocumentsPage from "@/app/documents/page"

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true
let root: Root
let container: HTMLDivElement

const result = (name: string, count = 1) => ({
  data: Array.from({ length: count }, (_, i) => ({
    id: `${name}-${i}`,
    name: `${name}-${i}`,
    type: "General",
    size: 10,
    created_at: "2026-01-01T00:00:00Z",
    version: "AAAAAAAAAAA=",
  })),
  error: null,
  meta: {
    page: 1,
    limit: 50,
    total: count === 50 ? 51 : count,
    counts: {
      documents: count === 50 ? 51 : count,
      folders: 0,
      no_type: 0,
      duplicates: 0,
      proposal: 0,
      contract: 0,
    },
  },
})

beforeEach(() => {
  localStorage.clear()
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
  state.list.mockReset().mockResolvedValue(result("document", 50))
  state.folders.mockReset().mockResolvedValue({ data: [], error: null })
  state.update.mockReset().mockResolvedValue({ data: { id: "document-0" }, error: null })
  state.delete.mockReset().mockResolvedValue({ data: null, error: null })
  state.deleteFolder.mockReset().mockResolvedValue({ data: null, error: null })
  state.bulk.mockReset().mockResolvedValue({ data: { results: [], succeeded: 0, failed: 0 }, error: null })
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.useRealTimers()
})

const mount = async () => {
  await act(async () => {
    root.render(<DocumentsPage />)
  })
}

const click = async (selector: string) => {
  await act(async () => {
    container.querySelector<HTMLButtonElement>(selector)!.click()
  })
}

it("requests another server page when the reader presses Next", async () => {
  await mount()
  const next = [...container.querySelectorAll("button")].find((button) => button.textContent?.trim() === "Next")!
  expect(next).toBeTruthy()
  await act(async () => next.click())
  expect(state.list.mock.calls.some(([options]) => options.page > 1)).toBe(true)
})

it("sends the selected upload date to the server", async () => {
  await mount()
  await click('[data-testid="date"]')
  const sent = state.list.mock.calls.at(-1)![0]
  expect(sent.uploaded_from).toBeDefined()
  expect(sent.uploaded_to).toBeDefined()
})

it("keeps the newest search result when an older response arrives last", async () => {
  let finishOld!: (value: any) => void
  state.list
    .mockReset()
    .mockImplementationOnce(() => new Promise((resolve) => {
      finishOld = resolve
    }))
    .mockResolvedValue(result("new-result"))
  await mount()
  await click('[data-testid="search"]')
  expect(container.textContent).toContain("new-result")
  await act(async () => {
    finishOld(result("old-result"))
  })
  expect(container.textContent).toContain("new-result")
  expect(container.textContent).not.toContain("old-result")
})

it("paginates 30 folders with page size 25: page 1 shows 25, page 2 shows 5 without repeating", async () => {
  state.list.mockResolvedValue(result("none", 0))
  const sampleFolders = Array.from({ length: 30 }, (_, i) => ({
    id: `folder-${i}`,
    name: `Folder ${i.toString().padStart(2, "0")}`,
    document_count: i,
    created_at: "2026-01-01T00:00:00Z",
    version: "AAAAAAAAAAA=",
  }))
  state.folders.mockResolvedValue({ data: sampleFolders, error: null })
  await mount()
  await click('[data-testid="folders"]')

  // Page 1: 25 rows
  const page1Rows = container.querySelectorAll("tbody tr")
  expect(page1Rows).toHaveLength(25)
  expect(container.textContent).toContain("Folder 00")
  expect(container.textContent).toContain("Folder 24")
  expect(container.textContent).not.toContain("Folder 25")

  // Click Next button to go to Page 2
  const next = [...container.querySelectorAll("button")].find((button) => button.textContent?.trim() === "Next")!
  expect(next).toBeTruthy()
  await act(async () => next.click())

  // Page 2: remaining 5 rows
  const page2Rows = container.querySelectorAll("tbody tr")
  expect(page2Rows).toHaveLength(5)
  expect(container.textContent).toContain("Folder 25")
  expect(container.textContent).toContain("Folder 29")
  expect(container.textContent).not.toContain("Folder 00")
})

it("calculates last 7, 30, and 90 day bounds covering exact calendar days including today", async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date("2026-06-15T12:00:00.000Z"))

  await mount()

  // Last 7 days
  await click('[data-testid="last-seven"]')
  const opt7 = state.list.mock.calls.at(-1)![0]
  expect(opt7.uploaded_to).toBe("2026-06-15")
  expect(opt7.uploaded_from).toBe("2026-06-09")
  const days7 = Math.round((Date.parse(opt7.uploaded_to) - Date.parse(opt7.uploaded_from)) / 86400000) + 1
  expect(days7).toBe(7)

  // Last 30 days
  await click('[data-testid="last-thirty"]')
  const opt30 = state.list.mock.calls.at(-1)![0]
  expect(opt30.uploaded_to).toBe("2026-06-15")
  expect(opt30.uploaded_from).toBe("2026-05-17")
  const days30 = Math.round((Date.parse(opt30.uploaded_to) - Date.parse(opt30.uploaded_from)) / 86400000) + 1
  expect(days30).toBe(30)

  // Last 90 days
  await click('[data-testid="last-ninety"]')
  const opt90 = state.list.mock.calls.at(-1)![0]
  expect(opt90.uploaded_to).toBe("2026-06-15")
  expect(opt90.uploaded_from).toBe("2026-03-18")
  const days90 = Math.round((Date.parse(opt90.uploaded_to) - Date.parse(opt90.uploaded_from)) / 86400000) + 1
  expect(days90).toBe(90)
})

it("opens the selected folders documents from the folders summary view", async () => {
  state.folders.mockResolvedValue({
    data: [
      {
        id: "folder-a",
        name: "Contracts Folder",
        document_count: 1,
        created_at: "2026-01-01T00:00:00Z",
        version: "AAAAAAAAAAA=",
      },
    ],
    error: null,
  })
  state.list.mockImplementation(async (options: any) =>
    options.folder_id ? result("Inside selected folder") : result("Root document")
  )
  await mount()
  await click('[data-testid="folders"]')
  const folderName = [...container.querySelectorAll("tbody span")].find(
    (span) => span.textContent === "Contracts Folder"
  )!
  expect(folderName).toBeTruthy()
  await act(async () => (folderName as HTMLElement).click())
  expect(state.list.mock.calls.at(-1)![0].folder_id).toBe("folder-a")
  expect(state.list.mock.calls.at(-1)![0].page).toBe(1)
  expect(container.textContent).toContain("Inside selected folder")
  expect(container.querySelector("tbody")?.textContent).not.toContain("Contracts Folder")
})

it("moves a document into a selected folder via the Move to folder menu with If-Match", async () => {
  state.list.mockResolvedValue(result("contract", 1))
  state.folders.mockResolvedValue({
    data: [
      {
        id: "folder-target",
        name: "Contracts Folder",
        document_count: 0,
        created_at: "2026-01-01T00:00:00Z",
        version: "AAAAAAAAAAA=",
      },
    ],
    error: null,
  })
  await mount()

  const moveButton = container.querySelector<HTMLButtonElement>('button[aria-label="Move to folder"]')!
  expect(moveButton).toBeTruthy()
  await act(async () => {
    moveButton.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
  })

  const folderItem = [...document.body.querySelectorAll('[role="menuitem"]')].find(
    (item) => item.textContent?.trim() === "Contracts Folder"
  ) as HTMLElement | undefined
  expect(folderItem).toBeTruthy()
  await act(async () => {
    folderItem!.click()
  })

  expect(state.update).toHaveBeenCalledWith(
    "contract-0",
    { folder_id: "folder-target" },
    { ifMatch: '"AAAAAAAAAAA="' }
  )
})

it("opens the confirmation modal instead of window.confirm when deleting a document", async () => {
  state.list.mockResolvedValue(result("contract", 1))
  await mount()

  const rowDeleteButton = container.querySelector<HTMLButtonElement>('button[title="Delete"]')!
  expect(rowDeleteButton).toBeTruthy()
  await act(async () => {
    rowDeleteButton.click()
  })

  expect(state.delete).not.toHaveBeenCalled()
  const dialog = container.querySelector('[role="dialog"]')
  expect(dialog).toBeTruthy()
  expect(dialog?.textContent).toContain('Are you sure you want to delete "contract-0"?')

  const cancelBtn = [...dialog!.querySelectorAll("button")].find(
    (btn) => btn.textContent?.trim() === "Cancel"
  )!
  await act(async () => {
    cancelBtn.click()
  })
  expect(state.delete).not.toHaveBeenCalled()
  expect(container.querySelector('[role="dialog"]')).toBeNull()

  await act(async () => {
    rowDeleteButton.click()
  })
  const confirmDialog = container.querySelector('[role="dialog"]')!
  const confirmDeleteBtn = [...confirmDialog.querySelectorAll("button")].find(
    (btn) => btn.textContent?.trim() === "Delete"
  )!
  await act(async () => {
    confirmDeleteBtn.click()
  })

  expect(state.delete).toHaveBeenCalledWith("contract-0", { ifMatch: '"AAAAAAAAAAA="' })
  expect(container.querySelector('[role="dialog"]')).toBeNull()
})

it("opens the confirmation modal when deleting a folder and calls deleteFolder on confirm", async () => {
  state.list.mockResolvedValue(result("none", 0))
  state.folders.mockResolvedValue({
    data: [
      {
        id: "folder-a",
        name: "Contracts Folder",
        document_count: 2,
        created_at: "2026-01-01T00:00:00Z",
        version: "AAAAAAAAAAA=",
      },
    ],
    error: null,
  })
  await mount()
  await click('[data-testid="folders"]')

  const folderDeleteButton = container.querySelector<HTMLButtonElement>('button[title="Delete"]')!
  await act(async () => {
    folderDeleteButton.click()
  })

  expect(state.deleteFolder).not.toHaveBeenCalled()
  const dialog = container.querySelector('[role="dialog"]')!
  expect(dialog).toBeTruthy()
  expect(dialog.textContent).toContain('Delete folder "Contracts Folder"?')

  const confirmDeleteBtn = [...dialog.querySelectorAll("button")].find(
    (btn) => btn.textContent?.trim() === "Delete"
  )!
  await act(async () => {
    confirmDeleteBtn.click()
  })

  expect(state.deleteFolder).toHaveBeenCalledWith("folder-a", { ifMatch: '"AAAAAAAAAAA="' })
})

it("supports multi-selection bulk move to folder and bulk delete, and clears selection in folders view", async () => {
  state.list.mockResolvedValue(result("contract", 2))
  state.folders.mockResolvedValue({
    data: [
      {
        id: "folder-target",
        name: "Contracts Folder",
        document_count: 0,
        created_at: "2026-01-01T00:00:00Z",
        version: "AAAAAAAAAAA=",
      },
    ],
    error: null,
  })
  state.bulk.mockResolvedValue({
    data: {
      results: [
        { id: "contract-0", ok: true, code: null },
        { id: "contract-1", ok: true, code: null },
      ],
      succeeded: 2,
      failed: 0,
    },
    error: null,
  })
  await mount()

  const selectAll = container.querySelector<HTMLButtonElement>('[aria-label="Select all"]')!
  expect(selectAll).toBeTruthy()
  await act(async () => {
    selectAll.click()
  })

  const toolbar = container.querySelector('[role="toolbar"]')!
  expect(toolbar).toBeTruthy()
  expect(toolbar.textContent).toContain("2 documents selected")

  // Bulk move to folder via toolbar dropdown
  const moveTrigger = [...toolbar.querySelectorAll("button")].find(
    (b) => b.textContent?.includes("Move to folder")
  )!
  await act(async () => {
    moveTrigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
  })
  const folderItem = [...document.body.querySelectorAll('[role="menuitem"]')].find(
    (item) => item.textContent?.trim() === "Contracts Folder"
  ) as HTMLElement
  await act(async () => {
    folderItem.click()
  })

  expect(state.bulk).toHaveBeenCalledWith(
    "update",
    expect.arrayContaining([
      expect.objectContaining({ id: "contract-0" }),
      expect.objectContaining({ id: "contract-1" }),
    ]),
    { fields: { folder_id: "folder-target" } }
  )

  // Reselect via row checkboxes and test bulk delete confirmation
  const rowBoxes = [...container.querySelectorAll<HTMLButtonElement>('[aria-label="Select row"]')]
  expect(rowBoxes).toHaveLength(2)
  await act(async () => {
    rowBoxes[0].click()
  })
  expect(container.querySelector('[role="toolbar"]')?.textContent).toContain("1 document selected")

  const deleteTrigger = [...container.querySelector('[role="toolbar"]')!.querySelectorAll("button")].find(
    (b) => b.textContent?.trim() === "Delete"
  )!
  await act(async () => {
    deleteTrigger.click()
  })

  const confirmDialog = document.body.querySelector('[role="alertdialog"]')!
  expect(confirmDialog).toBeTruthy()
  const confirmDelete = [...confirmDialog.querySelectorAll("button")].find(
    (b) => b.textContent?.includes("Delete")
  )!
  await act(async () => {
    confirmDelete.click()
  })

  expect(state.bulk).toHaveBeenCalledWith(
    "delete",
    [expect.objectContaining({ id: "contract-0" })]
  )

  // Switching to folders view hides checkboxes and bulk toolbar
  await act(async () => {
    container.querySelector<HTMLButtonElement>('[aria-label="Select all"]')!.click()
  })
  expect(container.querySelector('[role="toolbar"]')).toBeTruthy()
  await click('[data-testid="folders"]')
  expect(container.querySelector('[aria-label="Select all"]')).toBeNull()
  expect(container.querySelector('[role="toolbar"]')).toBeNull()
})

