import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it } from "vitest"

import { CrmDateCell } from "./CrmDateCell"

/**
 * L5 acceptance for dates and relative time, the cell that §6.1 names explicitly: Arabic reads
 * `ar-EG` with Latin digits, English keeps date-fns, and a cell rendered without a language — the
 * Deals/Products consumers — stays English. The two dictionary states are read as text, not as keys.
 */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const HOUR = 60 * 60 * 1000
/** Long enough that the cell leaves relative time for an absolute date (the cut-off is seven days). */
const OLD = new Date("2026-09-22T10:00:00Z")

let dispose: (() => Promise<void>) | undefined

afterEach(async () => {
  await dispose?.()
  dispose = undefined
})

async function renderCell(props: { date: string | Date | null; language?: string }) {
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => { root.render(<CrmDateCell {...props} />) })
  return container
}

const ARABIC = /[\u0600-\u06FF]/
const ARABIC_INDIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/

describe("crm date cell localization", () => {
  it("reads a recent date in Arabic with Latin digits instead of 'ago'", async () => {
    const container = await renderCell({ date: new Date(Date.now() - 3 * HOUR), language: "ar" })
    const text = container.textContent ?? ""

    expect(text).toMatch(ARABIC)
    expect(text).toMatch(/[0-9]/)
    expect(text).not.toMatch(ARABIC_INDIC_DIGITS)
    expect(text).not.toContain("ago")
  })

  it("reads an old date as an Arabic calendar date and keeps the full stamp in the tooltip", async () => {
    const container = await renderCell({ date: OLD, language: "ar" })
    const text = container.textContent ?? ""
    const tooltip = container.querySelector("[title]")?.getAttribute("title") ?? ""

    expect(text).toMatch(ARABIC)
    expect(text).not.toMatch(/Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec/)
    expect(tooltip).toMatch(ARABIC)
  })

  it("localizes the empty and invalid states instead of printing their keys", async () => {
    const empty = await renderCell({ date: null, language: "ar" })
    expect(empty.textContent).toBe("لا تاريخ")

    const invalid = await renderCell({ date: "not-a-date", language: "ar" })
    expect(invalid.textContent).toBe("تاريخ غير صالح")
  })

  it("keeps the English cell byte for byte when a language is passed", async () => {
    const recent = await renderCell({ date: new Date(Date.now() - 3 * HOUR), language: "en" })
    expect(recent.textContent).toContain("about 3 hours ago")

    const old = await renderCell({ date: OLD, language: "en" })
    expect(old.textContent).toMatch(/Sep 2\d, 2026/)

    const empty = await renderCell({ date: null, language: "en" })
    expect(empty.textContent).toBe("No date")
  })

  it("stays English for a consumer that passes no language at all", async () => {
    const recent = await renderCell({ date: new Date(Date.now() - 3 * HOUR) })
    expect(recent.textContent).toContain("about 3 hours ago")

    const invalid = await renderCell({ date: "not-a-date" })
    expect(invalid.textContent).toBe("Invalid date")
    expect(invalid.textContent).not.toMatch(ARABIC)
  })
})
