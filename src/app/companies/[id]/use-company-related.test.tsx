import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, expect, it, vi } from "vitest"

/**
 * C6: a company's contacts and deals are read by company_id with paging, and their count is the
 * server total; link candidates are searched on the server and never include this company's own.
 */
const state = vi.hoisted(() => ({ contacts: vi.fn(), deals: vi.fn(), tickets: vi.fn(), orders: vi.fn() }))
vi.mock("@/services/contacts", () => ({ contactsService: { getAll: state.contacts } }))
vi.mock("@/services/deals", () => ({ dealsService: { getAll: state.deals } }))
vi.mock("@/services/tickets", () => ({ ticketsService: { getAll: state.tickets } }))
vi.mock("@/services/orders", () => ({ ordersService: { getAll: state.orders } }))

import { RELATED_PAGE_SIZE, useCompanyLinkCandidates, useCompanyOpenDeals, useCompanyRelated } from "./use-company-related"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined
afterEach(async () => {
  await dispose?.(); dispose = undefined
  state.contacts.mockReset(); state.deals.mockReset(); state.tickets.mockReset(); state.orders.mockReset()
})

async function mount<T>(hook: () => T) {
  const box: { current: T | null } = { current: null }
  function Probe() { box.current = hook(); return null }
  const root = createRoot(document.createElement("div"))
  dispose = async () => { await act(async () => root.unmount()) }
  await act(async () => { root.render(<Probe />) })
  return box
}

const contact = (id: string, company_id: string | null = "co-1") => ({ id, first_name: id, company_id })

it("reads the company's contacts by company_id a page at a time and counts the server total", async () => {
  state.contacts.mockImplementation(async (query: { page: number }) => ({
    data: query.page === 1 ? [contact("a"), contact("b")] : [contact("c")],
    error: null, meta: { total: 25, page: query.page, limit: RELATED_PAGE_SIZE },
  }))
  const hook = await mount(() => useCompanyRelated("contacts", "co-1", "ws-1"))
  await vi.waitFor(() => expect(hook.current!.ready).toBe(true))
  expect(state.contacts).toHaveBeenCalledWith(expect.objectContaining({ workspace_id: "ws-1", companyId: "co-1", page: 1, limit: RELATED_PAGE_SIZE }))
  expect(hook.current!.total).toBe(25)
  expect(hook.current!.hasMore).toBe(true)
  await act(async () => { await hook.current!.loadMore() })
  expect(state.contacts).toHaveBeenLastCalledWith(expect.objectContaining({ companyId: "co-1", page: 2 }))
  expect(hook.current!.items.map(row => row.id)).toEqual(["a", "b", "c"])
})

it("reads deals through the deal list's company filter", async () => {
  state.deals.mockResolvedValue({ data: [{ id: "d1", title: "Deal", company_id: "co-1" }], error: null, meta: { total: 1, page: 1, limit: 10 } })
  const hook = await mount(() => useCompanyRelated("deals", "co-1", "ws-1"))
  await vi.waitFor(() => expect(hook.current!.ready).toBe(true))
  expect(state.deals).toHaveBeenCalledWith(expect.objectContaining({ companyId: "co-1" }),
    expect.objectContaining({ workspace_id: "ws-1", page: 1, limit: RELATED_PAGE_SIZE }))
  expect(hook.current!.hasMore).toBe(false)
})

it("searches link candidates on the server and leaves out the company's own records", async () => {
  state.contacts.mockResolvedValue({ data: [contact("mine"), contact("other", null)], error: null, meta: { total: 2, page: 1, limit: 10 } })
  const hook = await mount(() => useCompanyLinkCandidates("contacts", "co-1", "ws-1", "ali", true))
  await vi.waitFor(() => expect(hook.current!.ready).toBe(true))
  expect(state.contacts).toHaveBeenCalledWith(expect.objectContaining({ search: "ali", page: 1 }))
  expect(state.contacts.mock.calls[0][0].companyId).toBeFalsy()
  expect(hook.current!.items.map(row => row.id)).toEqual(["other"])
})

it("reads the company's tickets and orders by company_id with their whole counts", async () => {
  state.tickets.mockResolvedValue({ data: [{ id: "t1", company_id: "co-1" }], error: null, meta: { total: 31, page: 1, limit: 10 } })
  state.orders.mockResolvedValue({ data: [{ id: "o1", company_id: "co-1" }], error: null, meta: { total: 12, page: 1, limit: 10 } })
  const hook = await mount(() => ({
    tickets: useCompanyRelated("tickets", "co-1", "ws-1"),
    orders: useCompanyRelated("orders", "co-1", "ws-1"),
  }))
  await vi.waitFor(() => expect(hook.current!.tickets.ready && hook.current!.orders.ready).toBe(true))
  expect(state.tickets).toHaveBeenCalledWith(expect.objectContaining({ companyId: "co-1" }),
    expect.objectContaining({ workspace_id: "ws-1", page: 1, limit: RELATED_PAGE_SIZE }))
  expect(state.orders).toHaveBeenCalledWith(expect.objectContaining({ company_id: "co-1", page: 1, limit: RELATED_PAGE_SIZE }))
  expect(hook.current!.tickets.total).toBe(31)
  expect(hook.current!.orders.total).toBe(12)
})

it("counts open deals and their amount per currency from the server's totals, not loaded rows", async () => {
  state.deals.mockResolvedValue({ data: [], error: null, meta: { total: 7, page: 1, limit: 1 },
    summary: { count: 7, totals_by_currency: [{ currency: "USD", amount: 1500, weighted: 0 }, { currency: "EGP", amount: 900, weighted: 0 }],
      no_close_date: 0, duplicates: 0, unassigned: 0 } })
  const hook = await mount(() => useCompanyOpenDeals("co-1", "ws-1"))
  await vi.waitFor(() => expect(hook.current!.ready).toBe(true))
  expect(state.deals).toHaveBeenCalledWith(expect.objectContaining({ companyId: "co-1", stageCategory: "open", summary: "totals" }),
    expect.objectContaining({ workspace_id: "ws-1", limit: 1 }))
  expect(hook.current!.count).toBe(7)
  expect(hook.current!.totals.map(total => total.currency)).toEqual(["USD", "EGP"])
})
