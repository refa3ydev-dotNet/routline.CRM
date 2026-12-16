import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, expect, it } from "vitest"
import {
  TaskListCard,
  CallListCard,
  OrderListCard,
  DocumentListCard,
  ProductListCard,
} from "./RelatedListCards"

/**
 * L4 acceptance for the association cards shared by every record page: the language is a prop, so a
 * localized page can show Arabic cards while Deals, Tickets, Orders and Documents keep English.
 */

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

afterEach(async () => {
  await dispose?.()
  dispose = undefined
})

async function render(element: React.ReactNode) {
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => root.render(element))
  return container.textContent ?? ""
}

const tasks = [{ id: "t1", title: "Call back", due_date: "2026-03-04T00:00:00.000Z" }]

it("renders the card titles and empty states in Arabic", async () => {
  const content = await render(
    <>
      <TaskListCard tasks={[]} language="ar" dir="rtl" />
      <CallListCard calls={[]} language="ar" dir="rtl" />
      <OrderListCard orders={[]} language="ar" dir="rtl" />
      <DocumentListCard documents={[]} language="ar" dir="rtl" />
      <ProductListCard products={[]} language="ar" dir="rtl" />
    </>
  )

  expect(content).toContain('المهام')
  expect(content).toContain('لا توجد مهام بعد.')
  expect(content).toContain('المكالمات')
  expect(content).toContain('لا توجد مكالمات مسجّلة.')
  expect(content).toContain('الطلبات')
  expect(content).toContain('المستندات')
  expect(content).toContain('المنتجات')
  expect(content).not.toContain('No tasks yet.')
})

it("formats a task's due date in the account language, not only its label", async () => {
  const arabic = await render(<TaskListCard tasks={tasks} language="ar" dir="rtl" />)
  // The record's own text is data; the date and the chip around it follow the language.
  expect(arabic).toContain('Call back')
  expect(arabic).toContain('مفتوح')
  expect(arabic).toContain('مارس')
  expect(arabic).not.toContain('Mar 4, 2026')

  const english = await render(<TaskListCard tasks={tasks} language="en" dir="ltr" />)
  expect(english).toContain('Due')
  expect(english).toContain('Mar 4, 2026')
})

it("keeps the previous English / LTR rendering when no language is passed", async () => {
  const content = await render(
    <>
      <TaskListCard tasks={[]} />
      <OrderListCard orders={[]} />
    </>
  )

  expect(content).toContain('No tasks yet.')
  expect(content).toContain('No orders yet.')
})

it("offers to log a call only when the page passes onLogCall, in the page's language", async () => {
  let logged = 0
  await render(<CallListCard calls={[]} onLogCall={() => { logged += 1 }} language="ar" dir="rtl" />)
  const buttons = Array.from(document.body.querySelectorAll("button"))
  const add = buttons.find((button) => button.getAttribute("aria-label") === "تسجيل مكالمة")
  const empty = buttons.find((button) => button.textContent === "+ تسجيل مكالمة")
  expect(add).toBeDefined()
  expect(empty).toBeDefined()
  await act(async () => { add!.click() })
  await act(async () => { empty!.click() })
  expect(logged).toBe(2)
  await dispose?.()
  dispose = undefined

  await render(<CallListCard calls={[]} language="ar" dir="rtl" />)
  expect(document.body.querySelector('button[aria-label="تسجيل مكالمة"]')).toBeNull()
  expect(document.body.textContent).not.toContain("+ تسجيل مكالمة")
})
