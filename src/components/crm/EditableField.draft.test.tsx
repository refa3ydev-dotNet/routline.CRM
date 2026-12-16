import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { EditableField, type EditableFieldProps } from "./EditableField"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/**
 * `keepDraftOnError`: a refused typed value stays in the field with the thrown reason, is not sent
 * again because focus left it, and shows what is stored now when the record was re-read meanwhile.
 * Without the option the field returns to its stored value, as every other page expects.
 */

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  container = document.createElement("div")
  document.body.append(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

type Save = EditableFieldProps["onSave"]

async function render(props: Partial<EditableFieldProps> & { onSave: Save }) {
  await act(async () => { root.render(<EditableField type="text" value="OLD" editable {...props} />) })
}

const input = () => container.querySelector<HTMLInputElement>("input")

async function startEditing() {
  await act(async () => { container.querySelector("button")!.click() })
}

async function type(value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), value)
    input()!.dispatchEvent(new Event("input", { bubbles: true }))
  })
}

async function press(key: string) {
  await act(async () => { input()!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })) })
}

async function blur() {
  await act(async () => { input()!.dispatchEvent(new FocusEvent("focusout", { bubbles: true })) })
}

describe("EditableField keepDraftOnError", () => {
  it("keeps the refused value with its reason and retries only on Enter", async () => {
    const save = vi.fn<Save>().mockRejectedValueOnce(new Error("Code must be uppercase.")).mockResolvedValue(undefined)
    await render({ onSave: save, keepDraftOnError: true })
    await startEditing()
    await type("lower")
    await press("Enter")

    expect(save).toHaveBeenCalledWith("lower")
    expect(input()?.value).toBe("lower")
    expect(input()?.getAttribute("aria-invalid")).toBe("true")
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("Code must be uppercase.")
    expect(container.textContent).toContain("Press Enter to try again or Esc to discard.")

    await blur()
    expect(save).toHaveBeenCalledTimes(1)

    await type("UPPER")
    await press("Enter")
    expect(save).toHaveBeenLastCalledWith("UPPER")
    expect(input()).toBeNull()
  })

  it("shows the value stored now when the record was re-read under the draft", async () => {
    const save = vi.fn<Save>().mockRejectedValue(new Error("The record changed. Reload it before saving."))
    await render({ onSave: save, keepDraftOnError: true })
    await startEditing()
    await type("Mine")
    await press("Enter")
    // Reload brought someone else's value.
    await render({ onSave: save, keepDraftOnError: true, value: "THEIRS" })
    expect(input()?.value).toBe("Mine")
    expect(container.textContent).toContain("Saved value is now: THEIRS")
  })

  it("says it in Arabic", async () => {
    const save = vi.fn<Save>().mockRejectedValue(new Error("«Code» يجب أن يُكتب بأحرف كبيرة."))
    await render({ onSave: save, keepDraftOnError: true, language: "ar", dir: "rtl" })
    await startEditing()
    await type("lower")
    await press("Enter")
    await render({ onSave: save, keepDraftOnError: true, language: "ar", dir: "rtl", value: "NEW" })
    expect(container.textContent).toContain("«Code» يجب أن يُكتب بأحرف كبيرة.")
    expect(container.textContent).toContain("القيمة المحفوظة الآن: NEW")
    expect(container.textContent).toContain("اضغط Enter لإعادة المحاولة أو Esc للتراجع.")
  })

  it("discards the draft on Escape", async () => {
    const save = vi.fn<Save>().mockRejectedValue(new Error("Refused."))
    await render({ onSave: save, keepDraftOnError: true })
    await startEditing()
    await type("lower")
    await press("Enter")
    await press("Escape")
    expect(input()).toBeNull()
    expect(container.textContent).toContain("OLD")
  })

  it("returns to the stored value without the option", async () => {
    const save = vi.fn<Save>().mockRejectedValue(new Error("Refused."))
    await render({ onSave: save })
    await startEditing()
    await type("lower")
    await press("Enter")
    expect(input()).toBeNull()
    expect(container.textContent).toContain("OLD")
    expect(container.textContent).not.toContain("Refused.")
  })
})
