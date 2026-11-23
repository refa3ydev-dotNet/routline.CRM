import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"
import { LayoutRailCards } from "./LayoutDrivenCards"
import type { RecordPageLayoutRegion } from "@/services/record-page-layouts"

let dispose: (() => Promise<void>) | undefined

afterEach(async () => {
  await dispose?.()
  dispose = undefined
})

function render(regions: RecordPageLayoutRegion[] | null, cardIds: string[]) {
  const host = document.createElement("div")
  document.body.append(host)
  const root = createRoot(host)
  dispose = async () => { root.unmount(); host.remove() }
  act(() => {
    root.render(
      <LayoutRailCards regions={regions} regionId="related" cardIds={cardIds}>
        <span data-card="notes">Notes</span>
        <span data-card="deals">Deals</span>
        <span data-card="tickets">Tickets</span>
      </LayoutRailCards>
    )
  })
  return host
}

describe("record edit guard", () => {
  it("reports unsaved record editing while a field has focus and clears it on blur", async () => {
    const onChange = vi.fn()
    const host = document.createElement("div")
    document.body.append(host)
    const root = createRoot(host)
    const disposeRoot = () => { root.unmount(); host.remove() }

    act(() => {
      root.render(
        <LayoutRailCards
          regions={[{ id: "related", cards: [{ id: "notes", enabled: true }] }]}
          regionId="related"
          cardIds={["notes"]}
          status="loaded"
          onEditingChange={onChange}
        >
          <div><input aria-label="note-field" /><input aria-label="other-field" /></div>
        </LayoutRailCards>
      )
    })

    const inputs = [...host.querySelectorAll("input")]
    await act(async () => { inputs[0].dispatchEvent(new FocusEvent("focusin", { bubbles: true })) })
    expect(onChange).toHaveBeenLastCalledWith(true)

    // Moving between two editors in the same card is one continuous edit.
    await act(async () => {
      inputs[0].dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: inputs[1] }))
      inputs[1].dispatchEvent(new FocusEvent("focusin", { bubbles: true }))
    })
    expect(onChange).toHaveBeenLastCalledWith(true)

    await act(async () => { inputs[1].dispatchEvent(new FocusEvent("focusout", { bubbles: true })) })
    expect(onChange).toHaveBeenLastCalledWith(false)
    disposeRoot()
  })
})

describe("LayoutRailCards", () => {
  it("renders only enabled cards, in the stored order", () => {
    const host = render([
      { id: "related", cards: [
        { id: "tickets", enabled: true },
        { id: "notes", enabled: false },
        { id: "deals", enabled: true },
      ] },
    ], ["notes", "deals", "tickets"])

    expect([...host.querySelectorAll("[data-card]")].map((node) => node.getAttribute("data-card")))
      .toEqual(["tickets", "deals"])
  })

  it("mounts nothing while the layout is not loaded or the region is missing", () => {
    const unloaded = render(null, ["notes", "deals", "tickets"])
    expect(unloaded.querySelectorAll("[data-card]").length).toBe(0)
    dispose?.(); dispose = undefined
    const missing = render([{ id: "details", cards: [] }], ["notes", "deals", "tickets"])
    expect(missing.querySelectorAll("[data-card]").length).toBe(0)
  })
})
