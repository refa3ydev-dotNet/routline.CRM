import { afterEach, beforeEach, describe, expect, it } from "vitest"
import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import type { ColumnDef } from "@tanstack/react-table"
import { CrmDataTable } from "./CrmDataTable"

// React only batches and flushes effects inside act() when the environment says it is a test one.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/**
 * The table owns an index-keyed selection while the page owns record ids. Applying the page's
 * selection must never look like a click, or `onToggleOne` toggles rows the user never touched:
 * a mount with a selection, or new data for the same rows in a different order, would both report.
 */

type Row = { id: string; name: string }

const A: Row = { id: "A", name: "Alpha" }
const B: Row = { id: "B", name: "Bravo" }

const columns: ColumnDef<Row, unknown>[] = [
  {
    id: "select",
    header: "",
    cell: ({ row }) => (
      <button
        type="button"
        role="checkbox"
        aria-label={`select ${row.original.name}`}
        aria-checked={row.getIsSelected()}
        onClick={row.getToggleSelectedHandler()}
      />
    ),
    enableSorting: false,
  },
  { accessorKey: "name", header: "Name" },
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

type TableProps = {
  rows: Row[]
  selectedIds: Set<string>
  reported: string[]
}

async function renderTable({ rows, selectedIds, reported }: TableProps) {
  await act(async () => {
    root.render(
      <CrmDataTable
        columns={columns}
        data={rows}
        selectedIds={selectedIds}
        onToggleOne={(id) => reported.push(id)}
        entityName="contact"
        hideRowActions
      />
    )
  })
}

function checkbox(name: string): HTMLElement {
  const element = container.querySelector(`[aria-label="select ${name}"]`)
  if (!element) throw new Error(`no checkbox for ${name}`)
  return element as HTMLElement
}

function isChecked(name: string): boolean {
  return checkbox(name).getAttribute("aria-checked") === "true"
}

async function clickCheckbox(name: string) {
  await act(async () => {
    checkbox(name).click()
  })
}

describe("CrmDataTable selection sync", () => {
  it("mounts with an external selection without reporting a toggle", async () => {
    const reported: string[] = []
    await renderTable({ rows: [A, B], selectedIds: new Set([A.id]), reported })

    expect(reported).toEqual([])
    expect(isChecked("Alpha")).toBe(true)
    expect(isChecked("Bravo")).toBe(false)
  })

  it("keeps the same row selected when the rows come back in another order", async () => {
    const reported: string[] = []
    await renderTable({ rows: [A, B], selectedIds: new Set([A.id]), reported })

    // Same selection, new order: A moves from index 0 to index 1.
    await renderTable({ rows: [B, A], selectedIds: new Set([A.id]), reported })

    expect(reported).toEqual([])
    expect(isChecked("Alpha")).toBe(true)
    expect(isChecked("Bravo")).toBe(false)
  })

  it("reports a click on an unselected row once", async () => {
    const reported: string[] = []
    await renderTable({ rows: [A, B], selectedIds: new Set([A.id]), reported })

    await clickCheckbox("Bravo")

    expect(reported).toEqual([B.id])
    expect(isChecked("Bravo")).toBe(true)
  })

  it("reports clearing an externally selected row once", async () => {
    const reported: string[] = []
    await renderTable({ rows: [A, B], selectedIds: new Set([A.id]), reported })

    await clickCheckbox("Alpha")

    expect(reported).toEqual([A.id])
    expect(isChecked("Alpha")).toBe(false)
  })

  it("reports nothing when the owner repeats the same selection after new rows", async () => {
    const reported: string[] = []
    await renderTable({ rows: [A, B], selectedIds: new Set(), reported })

    // A refresh that adds a row must not turn into a click either.
    const C: Row = { id: "C", name: "Charlie" }
    await renderTable({ rows: [A, B, C], selectedIds: new Set(), reported })

    expect(reported).toEqual([])
    expect(isChecked("Alpha")).toBe(false)
    expect(isChecked("Charlie")).toBe(false)
  })
})
