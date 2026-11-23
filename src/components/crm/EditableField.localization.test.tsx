import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { format } from "date-fns"
import { ar as arabicLocale } from "date-fns/locale"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { EditableField, type EditableFieldProps } from "./EditableField"

/**
 * L4 acceptance for the date editor: the read-only value was already Arabic, but the editor opened
 * in English inside a portal with no direction. These tests open the real picker from a real
 * `EditableField` and read the portal, so the props actually reaching `DatePicker` are what is
 * asserted — not the wrapper's own state.
 */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", { configurable: true, value: () => ({
    matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {},
  }) })
  Object.defineProperty(window, "ResizeObserver", { configurable: true, value: class {
    observe() {} unobserve() {} disconnect() {}
  } })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
})

async function renderField(props: Partial<EditableFieldProps> & Pick<EditableFieldProps, "onSave">) {
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => {
    root.render(<EditableField type="date" value="2026-01-02" editable {...props} />)
  })
  return container
}

async function click(element: Element) {
  await act(async () => { element.dispatchEvent(new MouseEvent("click", { bubbles: true })) })
}

/** Enters edit mode, then opens the calendar from the date input. */
async function openCalendar(container: HTMLElement) {
  const trigger = container.querySelector("button")
  if (!trigger) throw new Error("the read-only date trigger is missing")
  await click(trigger)

  // The Radix trigger is the wrapping div; the typed date lives in the input inside it.
  const input = container.querySelector<HTMLInputElement>('input[aria-haspopup="dialog"]')
  if (!input) throw new Error("the date picker input is missing")
  await click(input)
  await act(async () => {})
  return input
}

function popover(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-slot="popover-content"]')
}

/** The month the calendar opens on is today, so the expected caption is built the same way. */
function currentMonth(locale?: typeof arabicLocale): string {
  return format(new Date(), "LLLL", locale ? { locale } : undefined)
}

describe("editable date field localization", () => {
  it("opens the Arabic calendar with an explicit direction and keeps the value", async () => {
    const onSave = vi.fn()
    const container = await renderField({ onSave, language: "ar", dir: "rtl" })

    // The read-only value was already Arabic; it must not change while the editor opens.
    expect(container.textContent).toContain("يناير")

    const input = await openCalendar(container)
    expect(input.value).toBe("01/02/2026")

    expect(popover()?.getAttribute("dir")).toBe("rtl")
    expect(popover()?.textContent).toContain(currentMonth(arabicLocale))
    expect(popover()?.textContent).toMatch(/[\u0600-\u06FF]/)
    // Opening the editor is not an edit.
    expect(onSave).not.toHaveBeenCalled()
  })

  it("keeps the English calendar exactly as it was", async () => {
    const onSave = vi.fn()
    const container = await renderField({ onSave, language: "en", dir: "ltr" })

    expect(container.textContent).toContain("Jan 2, 2026")

    const input = await openCalendar(container)
    expect(input.value).toBe("01/02/2026")

    expect(popover()?.getAttribute("dir")).toBe("ltr")
    expect(popover()?.textContent).toContain(currentMonth())
    expect(popover()?.textContent).not.toMatch(/[\u0600-\u06FF]/)
    expect(onSave).not.toHaveBeenCalled()
  })
})
