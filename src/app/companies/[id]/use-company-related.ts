"use client"

import * as React from "react"
import { contactsService } from "@/services/contacts"
import { dealsService, type DealCurrencyTotals } from "@/services/deals"
import { ticketsService } from "@/services/tickets"
import { ordersService } from "@/services/orders"
import type { Contact, Deal, ServiceError, Ticket } from "@/lib/types/crm"
import type { Order } from "@/lib/types/orders"

/** Related rows per request; the count is always the server's total, not the rows loaded. */
export const RELATED_PAGE_SIZE = 10

type Kind = "contacts" | "deals" | "tickets" | "orders"
type Row<K extends Kind> = K extends "contacts" ? Contact : K extends "deals" ? Deal : K extends "tickets" ? Ticket : Order
type AnyRow = Contact | Deal | Ticket | Order

interface RelatedState<T> {
  key: string
  items: T[]
  total: number
  page: number
  error: ServiceError | null
}

async function readPage(kind: Kind, workspaceId: string, companyId: string, page: number, search?: string) {
  if (kind === "contacts") {
    const { data, error, meta } = await contactsService.getAll({
      workspace_id: workspaceId, companyId, search, page, limit: RELATED_PAGE_SIZE, sortBy: "created_at", sortDir: "desc",
    })
    return { rows: data as AnyRow[], total: meta.total, error }
  }
  if (kind === "tickets") {
    // Tickets linked to this company (`company_id`), as the ticket list filters them.
    const { data, error, meta } = await ticketsService.getAll({ companyId },
      { workspace_id: workspaceId, page, limit: RELATED_PAGE_SIZE })
    return { rows: data as AnyRow[], total: meta.total, error }
  }
  if (kind === "orders") {
    const { data, error, meta } = await ordersService.getAll({ company_id: companyId, page, limit: RELATED_PAGE_SIZE })
    return { rows: data as AnyRow[], total: meta.total, error }
  }
  const { data, error, meta } = await dealsService.getAll({ companyId, search },
    { workspace_id: workspaceId, page, limit: RELATED_PAGE_SIZE, sortBy: "created_at", sortDir: "desc" })
  return { rows: data as AnyRow[], total: meta.total, error }
}

/**
 * The contacts or deals of one company, from the server (C6, plan §10): filtered by company_id,
 * paged, and counted under the member's read scope, instead of one general page filtered in the
 * browser. `loadMore` appends the next page; `reload` reads the first page again after a link,
 * an unlink or a realtime change.
 */
export function useCompanyRelated<K extends Kind>(kind: K, companyId: string | null, workspaceId: string | null,
  /** Changes whenever the page reads the company again, so the first page is read with it. */
  refresh?: unknown) {
  const key = companyId && workspaceId ? `${workspaceId}:${companyId}` : ""
  const [state, setState] = React.useState<RelatedState<Row<K>> | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [attempt, setAttempt] = React.useState(0)
  const request = React.useRef(0)

  React.useEffect(() => {
    if (!companyId || !workspaceId) return
    const current = ++request.current
    queueMicrotask(() => { if (current === request.current) setLoading(true) })
    readPage(kind, workspaceId, companyId, 1).then(({ rows, total, error }) => {
      if (current !== request.current) return
      setState({ key: `${workspaceId}:${companyId}`, items: error ? [] : rows as unknown as Row<K>[], total: error ? 0 : total, page: 1, error })
      setLoading(false)
    }, () => {
      if (current !== request.current) return
      setState({ key: `${workspaceId}:${companyId}`, items: [], total: 0, page: 1,
        error: { message: "The related records could not be loaded." } as ServiceError })
      setLoading(false)
    })
  }, [kind, companyId, workspaceId, attempt, refresh])

  const own = state && state.key === key ? state : null

  const loadMore = React.useCallback(async () => {
    if (!own || !companyId || !workspaceId || own.items.length >= own.total || loading) return
    const current = request.current
    setLoading(true)
    try {
      const { rows, total, error } = await readPage(kind, workspaceId, companyId, own.page + 1)
      if (current !== request.current) return
      if (error) { setState({ ...own, error }); return }
      setState({ ...own, total, page: own.page + 1, error: null,
        items: [...own.items, ...(rows as unknown as Row<K>[]).filter(row => !own.items.some(item => item.id === row.id))] })
    } finally {
      if (current === request.current) setLoading(false)
    }
  }, [own, kind, companyId, workspaceId, loading])

  return {
    items: own?.items ?? [],
    total: own?.total ?? 0,
    ready: !key || !!own,
    loading,
    error: own?.error ?? null,
    hasMore: !!own && own.items.length < own.total,
    loadMore,
    reload: React.useCallback(() => setAttempt(value => value + 1), []),
  }
}

/**
 * Link candidates for one company, searched on the server: the workspace's readable contacts or
 * deals matching the text, without those already linked to this company.
 */
export function useCompanyLinkCandidates<K extends Kind>(kind: K, companyId: string | null, workspaceId: string | null,
  search: string, enabled: boolean) {
  const [state, setState] = React.useState<{ query: string; items: Row<K>[]; error: ServiceError | null } | null>(null)
  const [debounced, setDebounced] = React.useState(search)
  const request = React.useRef(0)

  React.useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250)
    return () => clearTimeout(timer)
  }, [search])

  React.useEffect(() => {
    if (!enabled || !companyId || !workspaceId) return
    const current = ++request.current
    const query = `${kind}:${companyId}:${debounced}`
    readPage(kind, workspaceId, "", 1, debounced || undefined).then(({ rows, error }) => {
      if (current !== request.current) return
      setState({ query, error, items: (rows as unknown as Row<K>[]).filter(row => row.company_id !== companyId) })
    }, () => {
      if (current === request.current)
        setState({ query, items: [], error: { message: "The records could not be searched." } as ServiceError })
    })
  }, [kind, companyId, workspaceId, debounced, enabled])

  const own = state && state.query === `${kind}:${companyId}:${debounced}` ? state : null
  return { items: own?.items ?? [], error: own?.error ?? null, ready: !!own }
}

/**
 * The company's open deals for the summary tile: their count and amount per currency, from the
 * deal list's own `stage_category=open` filter and `totals` summary, not the first rows loaded.
 */
export function useCompanyOpenDeals(companyId: string | null, workspaceId: string | null, refresh?: unknown) {
  const [state, setState] = React.useState<{ key: string; count: number; totals: DealCurrencyTotals[] } | null>(null)
  const key = companyId && workspaceId ? `${workspaceId}:${companyId}` : ""
  React.useEffect(() => {
    if (!companyId || !workspaceId) return
    let live = true
    dealsService.getAll({ companyId, stageCategory: "open", summary: "totals" }, { workspace_id: workspaceId, page: 1, limit: 1 })
      .then(({ error, meta, summary }) => {
        if (!live || error) return
        setState({ key: `${workspaceId}:${companyId}`, count: summary?.count ?? meta.total, totals: summary?.totals_by_currency ?? [] })
      }, () => {})
    return () => { live = false }
  }, [companyId, workspaceId, refresh])
  const own = state && state.key === key ? state : null
  return { ready: !!own, count: own?.count ?? 0, totals: own?.totals ?? [] }
}
