import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, expect, it } from "vitest"
import { CrmFilterChipRow } from "./CrmFilterChipRow"
import type { GenericActiveFilter } from "./CrmFilterBar"

/**
 * Each quick-filter editor opens its own portal, so the chip row has to hand the language and the
 * direction down: without them an Arabic row opens English pickers that render outside the page root.
 */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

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
})

const chip = (id: string, label: string, type: GenericActiveFilter["type"]): GenericActiveFilter => ({
  id, label, type, value: "", onChange: () => {},
})

async function renderRow(filters: GenericActiveFilter[], language: "en" | "ar") {
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => root.render(
    <CrmFilterChipRow
      activeFilters={filters}
      showMoreButton={false}
      language={language}
      dir={language === "ar" ? "rtl" : "ltr"}
    />
  ))
  return container
}

/** Clicks the chip and returns the portal it opened, which renders outside the row's own markup. */
async function openChip(label: string) {
  const trigger = [...document.querySelectorAll("button")].find(button => button.textContent?.trim() === label)
  expect(trigger).not.toBeUndefined()
  await act(async () => trigger?.click())
  return document.querySelector('[data-slot="popover-content"]')
}

it("opens the date presets in Arabic with an explicit direction", async () => {
  await renderRow([chip("createDate", "تاريخ الإنشاء", "date")], "ar")
  const popover = await openChip("تاريخ الإنشاء")

  expect(popover).not.toBeNull()
  expect(popover?.getAttribute("dir")).toBe("rtl")
  expect(popover?.textContent).toContain("اليوم")
  expect(popover?.textContent).toContain("آخر 7 أيام")
  expect(popover?.textContent).toContain("كل الوقت")
  expect(popover?.textContent).toContain("نطاق مخصص...")
  // A dictionary key that reaches the screen is the regression this guards against.
  expect(document.body.textContent).not.toContain("date preset.")
})

it("keeps the English date presets exactly as they were", async () => {
  await renderRow([chip("createDate", "Created", "date")], "en")
  const popover = await openChip("Created")

  expect(popover?.getAttribute("dir")).toBe("ltr")
  expect(popover?.textContent).toContain("Today")
  expect(popover?.textContent).toContain("Last 7 days")
  expect(popover?.textContent).toContain("All time")
  expect(popover?.textContent).toContain("Custom range...")
  expect(document.body.textContent).not.toContain("date preset.")
})

it("hands the language to the text editor as well", async () => {
  await renderRow([chip("city", "المدينة", "text")], "ar")
  const popover = await openChip("المدينة")

  expect(popover?.getAttribute("dir")).toBe("rtl")
  expect(popover?.textContent).toContain("تطبيق")
  expect(popover?.textContent).toContain("مسح")
})

it("hands the language to the searchable editor", async () => {
  await renderRow([chip("stage", "مرحلة دورة الحياة", "searchable-property")], "ar")
  const popover = await openChip("مرحلة دورة الحياة")

  expect(popover?.getAttribute("dir")).toBe("rtl")
  expect(popover?.querySelector("input")?.getAttribute("placeholder")).toBe("ابحث في مرحلة دورة الحياة...")
  expect(popover?.textContent).toContain("لا توجد خيارات")
})

it("hands the language to the number editor", async () => {
  await renderRow([chip("value", "قيمة الصفقة", "number")], "ar")
  const popover = await openChip("قيمة الصفقة")

  expect(popover?.getAttribute("dir")).toBe("rtl")
  expect(popover?.textContent).toContain("أدنى")
  expect(popover?.textContent).toContain("أقصى")
  expect(popover?.textContent).toContain("تطبيق")
})

it("hands the direction to the list editor, whose only text belongs to the workspace", async () => {
  await renderRow([chip("status", "حالة العميل المحتمل", "simple-property")], "ar")
  const popover = await openChip("حالة العميل المحتمل")

  expect(popover?.getAttribute("dir")).toBe("rtl")
})
