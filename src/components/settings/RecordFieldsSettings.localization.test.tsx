import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { RecordField } from "@/hooks/use-record-fields"

/**
 * L4 part 4 acceptance for the record fields screen. The hook is mocked so the assertions are about
 * the words the screen prints — the section names, the sentence around the module noun, and the
 * empty state of each group — never about the workspace's own property labels.
 */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const { fields, reset } = vi.hoisted(() => {
  const make = (key: string, label: string, group: string): RecordField => ({
    key,
    label,
    group,
    type: "text",
    editable: true,
  })
  return {
    fields: [
      make("email", "Correo de trabajo", "Contact information"),
      make("created_at", "Created", "Record"),
      make("job_title", "Job title", "Contact information"),
    ] as RecordField[],
    reset: () => {},
  }
})

vi.mock("@/hooks/use-record-fields", () => ({
  useRecordFields: () => ({
    fields,
    summaryFields: [fields[0]],
    detailGroups: [{ title: "Contact information", fields: [fields[2]] }],
    layout: { summary: ["email"], details: ["job_title"], hidden: ["created_at"] },
    ready: true,
    setSection: () => {},
    move: () => {},
    reset,
  }),
}))

vi.mock("next/navigation", () => ({ useRouter: () => ({ back: () => {}, push: () => {} }) }))

import { RecordFieldsSettings } from "./RecordFieldsSettings"

let dispose: (() => Promise<void>) | undefined

afterEach(async () => {
  await dispose?.()
  dispose = undefined
})

async function renderSettings(props: { language?: string; noun?: string }) {
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => {
    root.render(
      <RecordFieldsSettings objectType="contact" noun={props.noun ?? "contact"} language={props.language} />
    )
  })
  return container
}

describe("record fields settings localization", () => {
  it("names the sections and frames the sentence in Arabic", async () => {
    const container = await renderSettings({ language: "ar" })
    expect(container.querySelector("[dir]")?.getAttribute("dir")).toBe("rtl")
    expect(container.textContent).toContain("حقول السجل")
    expect(container.textContent).toContain("رجوع")
    expect(container.textContent).toContain("الملخص")
    expect(container.textContent).toContain("التفاصيل")
    expect(container.textContent).toContain("مخفي")
    // The module word is itself a catalog key, so the sentence reads "في سجل جهة الاتصال".
    expect(container.textContent).toContain("اختر ما يظهر في قسمي الملخص والتفاصيل في سجل جهة الاتصال")
    expect(container.textContent).not.toContain("Record fields")
  })

  it("leaves a workspace property label exactly as it was typed", async () => {
    const container = await renderSettings({ language: "ar" })
    expect(container.textContent).toContain("Correo de trabajo")
    expect(container.textContent).toContain("Job title")
  })

  it("uses the module noun it is given rather than a hard-coded one", async () => {
    const container = await renderSettings({ language: "ar", noun: "company" })
    expect(container.textContent).toContain("في سجل الشركة")
  })

  it("prints the English screen unchanged for English", async () => {
    const container = await renderSettings({ language: "en" })
    expect(container.querySelector("[dir]")?.getAttribute("dir")).toBe("ltr")
    expect(container.textContent).toContain("Record fields")
    expect(container.textContent).toContain("Summary")
    expect(container.textContent).toContain("Details")
    expect(container.textContent).toContain("Hidden")
    expect(container.textContent).toContain("in the contact record's Summary and Details sections")
    expect(container.textContent).not.toMatch(/[\u0600-\u06FF]/)
  })

  it("stays English for a module that passes no language", async () => {
    const container = await renderSettings({})
    expect(container.textContent).toContain("Record fields")
    expect(container.textContent).not.toMatch(/[\u0600-\u06FF]/)
  })
})
