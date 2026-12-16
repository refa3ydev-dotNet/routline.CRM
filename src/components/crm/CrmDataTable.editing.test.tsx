import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import type { ColumnDef } from "@tanstack/react-table"
import { CrmDataTable } from "./CrmDataTable"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/**
 * The cell editor addresses its record by id, so re-reading the rows (a Reload after a refused save)
 * cannot move a draft onto another record. A refused save keeps the draft in the cell with the reason
 * the page gave, is not sent again because focus left it, and shows what is stored now when someone
 * saved meanwhile.
 */

type Row = { id: string; name: string; industry: string }

const A: Row = { id: "A", name: "Alpha", industry: "Retail" }
const B: Row = { id: "B", name: "Bravo", industry: "Energy" }

const columns: ColumnDef<Row, unknown>[] = [
  { id: "select", header: "", cell: () => null, enableSorting: false },
  { accessorKey: "name", header: "Name" },
  { accessorKey: "industry", header: "Industry", meta: { editable: true } },
]

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  // Radix primitives measure and observe; jsdom provides neither.
  if (!window.matchMedia) {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }),
    })
  }
  if (!("ResizeObserver" in window)) {
    Object.defineProperty(window, "ResizeObserver", {
      writable: true,
      value: class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    })
  }
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

type Save = (row: Row, columnId: string, value: string | number | boolean | null) => Promise<void>

async function renderTable(rows: Row[], onUpdateCell: Save, canEditRow?: (row: Row) => boolean) {
  await act(async () => {
    root.render(<CrmDataTable columns={columns} data={rows} onUpdateCell={onUpdateCell} canEditRow={canEditRow} entityName="company" hideRowActions />)
  })
}

function rowOf(name: string): HTMLTableRowElement {
  const row = [...container.querySelectorAll("tbody tr")].find(tr => tr.textContent?.includes(name))
  if (!row) throw new Error(`no row for ${name}`)
  return row as HTMLTableRowElement
}

const editor = () => container.querySelector<HTMLInputElement>("tbody input")

async function openIndustry(name: string) {
  await act(async () => { rowOf(name).querySelectorAll("td")[2].querySelector("button")!.click() })
}

async function type(value: string) {
  const input = editor()!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value)
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })
}

async function press(key: string) {
  await act(async () => { editor()!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })) })
}

async function blur() {
  await act(async () => { editor()!.dispatchEvent(new FocusEvent("focusout", { bubbles: true })) })
}

describe("CrmDataTable cell editor", () => {
  it("offers no editor on a row the member may not edit, and keeps it on the rows they may", async () => {
    const save = vi.fn<Save>().mockResolvedValue(undefined)
    // An "own" edit scope: Alpha belongs to someone else, Bravo to the member.
    await renderTable([A, B], save, row => row.id === "B")

    expect(rowOf("Alpha").querySelectorAll("td")[2].querySelector("button")).toBeNull()
    expect(rowOf("Bravo").querySelectorAll("td")[2].querySelector("button")).not.toBeNull()

    // The permission matrix arriving later (every row allowed) brings the editor back.
    await renderTable([A, B], save, () => true)
    expect(rowOf("Alpha").querySelectorAll("td")[2].querySelector("button")).not.toBeNull()
    expect(save).not.toHaveBeenCalled()
  })

  it("keeps a refused value in the cell with its reason and sends it again only on Enter", async () => {
    const save = vi.fn<Save>().mockRejectedValueOnce(new Error("Industry must be uppercase.")).mockResolvedValue(undefined)
    await renderTable([A, B], save)
    await openIndustry("Alpha")
    await type("retail")
    await press("Enter")

    expect(save).toHaveBeenCalledWith(A, "industry", "retail")
    expect(editor()?.value).toBe("retail")
    expect(editor()?.getAttribute("aria-invalid")).toBe("true")
    expect(document.body.textContent).toContain("Industry must be uppercase.")
    expect(document.body.textContent).toContain("Press Enter to try again or Esc to discard.")

    // Leaving the refused draft does not send it again.
    await blur()
    expect(save).toHaveBeenCalledTimes(1)
    expect(editor()?.value).toBe("retail")

    await type("RETAIL")
    await press("Enter")
    expect(save).toHaveBeenCalledTimes(2)
    expect(save).toHaveBeenLastCalledWith(A, "industry", "RETAIL")
    expect(editor()).toBeNull()
  })

  it("follows its record when the rows come back in another order and shows the value stored now", async () => {
    const save = vi.fn<Save>().mockRejectedValue(new Error("The record changed. Reload it before saving."))
    await renderTable([A, B], save)
    await openIndustry("Alpha")
    await type("Draft")
    await press("Enter")

    // Reload: someone saved "Media" on Alpha, and Alpha moved below Bravo.
    const reloaded = { ...A, industry: "Media" }
    await renderTable([B, reloaded], save)
    expect(rowOf("Alpha").querySelector("input")?.value).toBe("Draft")
    expect(rowOf("Bravo").querySelector("input")).toBeNull()
    expect(document.body.textContent).toContain("Saved value is now: Media")

    // Saving again is a choice made with the newer value in view, and it carries the re-read row.
    save.mockResolvedValueOnce(undefined)
    await press("Enter")
    expect(save).toHaveBeenLastCalledWith(reloaded, "industry", "Draft")
    expect(editor()).toBeNull()
  })

  it("closes the editor when its record leaves the rows", async () => {
    const save = vi.fn<Save>().mockRejectedValue(new Error("Refused."))
    await renderTable([A, B], save)
    await openIndustry("Alpha")
    await type("Draft")
    await press("Enter")
    await renderTable([B], save)
    expect(editor()).toBeNull()
  })

  it("discards a refused draft on Escape", async () => {
    const save = vi.fn<Save>().mockRejectedValue(new Error("Refused."))
    await renderTable([A, B], save)
    await openIndustry("Alpha")
    await type("Draft")
    await press("Enter")
    await press("Escape")
    expect(editor()).toBeNull()
    expect(rowOf("Alpha").textContent).toContain("Retail")
  })
})
