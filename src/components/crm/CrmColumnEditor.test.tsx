import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { CrmColumnEditor, type ColumnItem } from "./CrmColumnEditor"

/**
 * The editor works on an unsaved draft. A language switch rebuilds the `columns` prop with new
 * labels while the sheet is open, and that must refresh the names only — never the draft's choices.
 */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined
let root: Root | undefined

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: () => ({
      matches: false, addListener() {}, removeListener() {},
      addEventListener() {}, removeEventListener() {},
    }),
  })
  Object.defineProperty(window, "ResizeObserver", {
    configurable: true,
    value: class {
      observe() {} unobserve() {} disconnect() {}
    },
  })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  root = undefined
})

const base = (email: string, phone: string): ColumnItem[] => ([
  { id: "email", label: email, visible: true },
  { id: "phone", label: phone, visible: true },
])

/** Renders into one root so a test can hand the editor a new prop set without losing its draft. */
async function mount(options: {
  columns: ColumnItem[]
  language: "en" | "ar"
  onSave: (columns: ColumnItem[], frozenCount: number) => void
  open?: boolean
}) {
  if (!root) {
    const container = document.createElement("div")
    document.body.append(container)
    root = createRoot(container)
    dispose = async () => { await act(async () => root?.unmount()); container.remove() }
  }
  await act(async () => root!.render(
    <CrmColumnEditor
      open={options.open ?? true}
      onOpenChange={() => {}}
      columns={options.columns}
      propertyGroups={[]}
      onSave={options.onSave}
      language={options.language}
      dir={options.language === "ar" ? "rtl" : "ltr"}
    />
  ))
}

const buttonNamed = (label: string) =>
  [...document.querySelectorAll("button")].find(button => button.textContent?.trim() === label)

it("keeps the unsaved choice when the language changes while the editor is open", async () => {
  const onSave = vi.fn()
  await mount({ columns: base("Email", "Phone"), language: "en", onSave })
  expect(document.body.textContent).toContain("Selected (2)")

  await act(async () => buttonNamed("Remove all columns")?.click())
  expect(document.body.textContent).toContain("Selected (0)")

  // The page rebuilds the columns with Arabic labels; the draft must survive that rebuild.
  await mount({ columns: base("البريد الإلكتروني", "الهاتف"), language: "ar", onSave })
  expect(document.body.textContent).toContain("المحددة (0)")

  await act(async () => buttonNamed("تطبيق")?.click())
  expect(onSave).toHaveBeenCalledTimes(1)
  const saved = onSave.mock.calls[0][0] as ColumnItem[]
  // Nothing reappears as visible, and the labels still follow the new language.
  expect(saved.every(column => column.visible === false)).toBe(true)
  expect(saved.map(column => column.label)).toEqual(["البريد الإلكتروني", "الهاتف"])
})

it("re-seeds the draft from the current columns on the next open", async () => {
  const onSave = vi.fn()
  await mount({ columns: base("Email", "Phone"), language: "en", onSave })
  await act(async () => buttonNamed("Remove all columns")?.click())
  expect(document.body.textContent).toContain("Selected (0)")

  await mount({ columns: base("Email", "Phone"), language: "en", onSave, open: false })
  await mount({ columns: base("Email", "Phone"), language: "en", onSave, open: true })

  expect(document.body.textContent).toContain("Selected (2)")
})
