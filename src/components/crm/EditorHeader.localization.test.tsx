import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it } from "vitest"

import { EditorHeader } from "./EditorHeader"

/**
 * L4 part 4 acceptance for the shared editor header. Every form editor route mounts it, so the words
 * on its bar are asserted here for Arabic, for English, and for a module that passes no language.
 */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

afterEach(async () => {
  await dispose?.()
  dispose = undefined
})

async function renderHeader(props: {
  title?: string
  language?: string
  dir?: "ltr" | "rtl"
  saving?: boolean
}) {
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => {
    root.render(
      <EditorHeader
        onClose={() => {}}
        onSave={() => {}}
        onReset={() => {}}
        saving={props.saving ?? false}
        hasChanges={false}
        title={props.title}
        language={props.language}
        dir={props.dir}
      />
    )
  })
  return container
}

describe("editor header localization", () => {
  it("prints the whole bar in Arabic and lays it out right to left", async () => {
    const container = await renderHeader({ title: "Edit Company form", language: "ar" })
    const header = container.querySelector("header")
    expect(header?.getAttribute("dir")).toBe("rtl")
    expect(container.textContent).toContain("رجوع")
    expect(container.textContent).toContain("تعديل نموذج الشركة")
    expect(container.textContent).toContain("حُفظت كل التغييرات")
    expect(container.textContent).toContain("إعادة تعيين")
    expect(container.textContent).toContain("حفظ وخروج")
    expect(container.textContent).not.toContain("All changes saved")
  })

  it("keeps the English bar when the language is English", async () => {
    const container = await renderHeader({ title: "Edit Company form", language: "en" })
    expect(container.querySelector("header")?.getAttribute("dir")).toBe("ltr")
    expect(container.textContent).toContain("Back")
    expect(container.textContent).toContain("Edit Company form")
    expect(container.textContent).toContain("All changes saved")
    expect(container.textContent).toContain("Save and exit")
    expect(container.textContent).not.toMatch(/[\u0600-\u06FF]/)
  })

  it("stays exactly as it was for a module that passes no language at all", async () => {
    const container = await renderHeader({})
    expect(container.querySelector("header")?.getAttribute("dir")).toBe("ltr")
    expect(container.textContent).toContain("Edit Contact form")
    expect(container.textContent).toContain("All changes saved")
    expect(container.textContent).not.toMatch(/[\u0600-\u06FF]/)
  })

  it("shows the saving word in the UI language", async () => {
    const arabic = await renderHeader({ language: "ar", saving: true })
    expect(arabic.textContent).toContain("جارٍ الحفظ...")
    const english = await renderHeader({ language: "en", saving: true })
    expect(english.textContent).toContain("Saving...")
  })
})
