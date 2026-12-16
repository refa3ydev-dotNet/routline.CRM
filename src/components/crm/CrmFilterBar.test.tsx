import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { CrmFilterBar, type MoreFilterCategory } from "./CrmFilterBar"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: () => ({
      matches: false,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
    }),
  })
  Object.defineProperty(window, "ResizeObserver", {
    configurable: true,
    value: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
})

async function renderBar(element: React.ReactNode) {
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => {
    await act(async () => root.unmount())
    container.remove()
  }
  await act(async () => root.render(element))
  return container
}

const sampleMoreGroups: MoreFilterCategory[] = [
  {
    category: "Company activity",
    items: [
      {
        id: "last-logged-outgoing-email-date",
        name: "Last Logged Outgoing Email Date",
        type: "date",
        available: false,
        reason: "Calls, meetings, tasks and sequences are not stored yet.",
      },
      {
        id: "last-modified-date",
        name: "Last modified date",
        type: "date",
        available: true,
        reason: null,
      },
    ],
  },
  {
    category: "Company information",
    items: [
      {
        id: "city",
        name: "City",
        type: "text",
        available: true,
        reason: null,
      },
      {
        id: "days-to-close",
        name: "Days to Close",
        type: "number",
        available: false,
        reason: "This field has no query data source yet.",
      },
    ],
  },
]

it("renders available More items as clickable and unavailable items as disabled with server reasons", async () => {
  const onAdd = vi.fn()
  const onAdvanced = vi.fn()
  const container = await renderBar(
    <CrmFilterBar
      activeFilters={[]}
      pinnedFilterIds={[]}
      onAddPinnedFilter={onAdd}
      onAdvancedFilterClick={onAdvanced}
      moreFilters={sampleMoreGroups}
      enableMoreFilters
      capabilityAwareMoreMenu
    />
  )

  const moreButton = [...container.querySelectorAll("button")].find(b => b.textContent?.includes("More"))!
  expect(moreButton).toBeDefined()
  await act(async () => moreButton.click())

  const popover = document.querySelector('[data-slot="popover-content"]')
  expect(popover).not.toBeNull()

  // Unavailable items must render disabled with their exact server reason and must never fire onAdd.
  const disabledButtons = [...popover!.querySelectorAll("button[disabled]")] as HTMLButtonElement[]
  const emailBtn = disabledButtons.find(b => b.textContent?.includes("Last Logged Outgoing Email Date"))
  expect(emailBtn).toBeDefined()
  expect(emailBtn?.getAttribute("aria-disabled")).toBe("true")
  expect(emailBtn?.textContent).toContain("Calls, meetings, tasks and sequences are not stored yet.")
  expect(emailBtn?.textContent).toContain("Unavailable")

  const daysBtn = disabledButtons.find(b => b.textContent?.includes("Days to Close"))
  expect(daysBtn).toBeDefined()
  expect(daysBtn?.textContent).toContain("This field has no query data source yet.")

  await act(async () => emailBtn!.click())
  expect(onAdd).not.toHaveBeenCalled()

  // Available items pin cleanly when clicked.
  const cityBtn = (
    [...popover!.querySelectorAll("button:not([disabled])")].find(b => b.textContent?.trim() === "AbcCity")
    ?? [...popover!.querySelectorAll("button:not([disabled])")].find(b => b.textContent?.includes("City"))
  ) as HTMLButtonElement | undefined
  expect(cityBtn).toBeDefined()
  await act(async () => cityBtn!.click())
  expect(onAdd).toHaveBeenCalledExactlyOnceWith("city", "City")
})

it("opens the Advanced filters sidebar from the More menu entry", async () => {
  const onAdvanced = vi.fn()
  const container = await renderBar(
    <CrmFilterBar
      activeFilters={[]}
      pinnedFilterIds={[]}
      onAdvancedFilterClick={onAdvanced}
      moreFilters={sampleMoreGroups}
      enableMoreFilters
      capabilityAwareMoreMenu
    />
  )

  const moreButton = [...container.querySelectorAll("button")].find(b => b.textContent?.includes("More"))!
  await act(async () => moreButton.click())

  const popover = document.querySelector('[data-slot="popover-content"]')!
  const advBtn = [...popover.querySelectorAll("button")].find(b => b.textContent?.includes("Advanced filters"))
  expect(advBtn).toBeDefined()
  await act(async () => advBtn!.click())

  expect(onAdvanced).toHaveBeenCalledTimes(1)
})

it("localizes the capability-aware More menu in Arabic with RTL direction", async () => {
  const container = await renderBar(
    <CrmFilterBar
      activeFilters={[]}
      pinnedFilterIds={[]}
      onAdvancedFilterClick={vi.fn()}
      moreFilters={[
        {
          category: "نشاط الشركة",
          items: [
            {
              id: "last-contacted",
              name: "Last contacted",
              type: "date",
              available: false,
              reason: "الاجتماعات والحجوزات والتسلسلات وتتبع البريد الإلكتروني غير مخزنة بعد.",
            },
          ],
        },
      ]}
      enableMoreFilters
      capabilityAwareMoreMenu
      language="ar"
      dir="rtl"
    />
  )

  const moreButton = [...container.querySelectorAll("button")].find(b => b.textContent?.includes("المزيد"))!
  expect(moreButton).toBeDefined()
  await act(async () => moreButton.click())

  const popover = document.querySelector('[data-slot="popover-content"]')!
  expect(popover.getAttribute("dir")).toBe("rtl")
  expect(popover.textContent).toContain("غير متاح")
  expect(popover.textContent).toContain("الاجتماعات والحجوزات والتسلسلات وتتبع البريد الإلكتروني غير مخزنة بعد.")
  expect(popover.textContent).toContain("عوامل التصفية المتقدمة")
})

it("keeps legacy behavior for pages that do not opt into capabilityAwareMoreMenu", async () => {
  const onAdd = vi.fn()
  const container = await renderBar(
    <CrmFilterBar
      activeFilters={[]}
      pinnedFilterIds={[]}
      onAddPinnedFilter={onAdd}
      moreFilters={[{ category: "Group", items: [{ id: "city", name: "City", type: "text" }] }]}
      enableMoreFilters
    />
  )

  const moreButton = [...container.querySelectorAll("button")].find(b => b.textContent?.includes("More"))!
  await act(async () => moreButton.click())

  const popover = document.querySelector('[data-slot="popover-content"]')!
  expect(popover.textContent).toContain("City")
  // Legacy CrmFilterChipRow does not render the Advanced filters footer button.
  expect(popover.textContent).not.toContain("Advanced filters")
})

it("displays the formatted custom date range label on a quick filter date chip", async () => {
  const container = await renderBar(
    <CrmFilterBar
      activeFilters={[
        {
          id: "createDate",
          label: "Create date",
          type: "date",
          value: "custom",
          options: [{ value: "custom", label: "From 2026-05-01 to 2026-05-10" }],
          onChange: vi.fn(),
        },
      ]}
      pinnedFilterIds={["createDate"]}
      capabilityAwareMoreMenu
      enableMoreFilters
    />
  )

  const chip = [...container.querySelectorAll("button")].find(b => b.textContent?.includes("Create date"))
  expect(chip).toBeDefined()
  expect(chip?.textContent).toContain("From 2026-05-01 to 2026-05-10")
})
