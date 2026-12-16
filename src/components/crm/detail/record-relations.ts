import { api } from "@/lib/api"

/**
 * Shared relation loader + History builders used by every record detail page.
 *
 * The contacts page was the first to show "when did this record gain a
 * relation?" in its timeline and to offer a pill per Related card. Every other
 * detail page now runs through these helpers so the cards, the History pills
 * and the section counts stay identical across objects.
 *
 * Notes and activities stay in the page: every object scopes them with its own
 * foreign key, while associations are resolved here through the id graph.
 */

export interface RelatedOrder {
  id: string
  order_number?: string | null
  title?: string | null
  status?: string | null
  amount?: number | null
  contact_id?: string | null
  company_id?: string | null
  metadata?: { deal_id?: string | null } | null
  created_at?: string | null
  updated_at?: string | null
}

export interface RelatedDocument {
  id: string
  name: string
  type?: string | null
  related_type?: string | null
  related_id?: string | null
  file_url?: string | null
  file_size?: number | null
  created_at?: string | null
  updated_at?: string | null
}

export interface RelatedProduct {
  id: string
  name: string
  sku?: string | null
  price?: number | null
  unit_price?: number | null
  created_at?: string | null
}

export interface RelatedLineItem {
  id: string
  deal_id?: string | null
  product_id?: string | null
  quantity?: number | null
  unit_price?: number | null
  total_price?: number | null
  created_at?: string | null
  updated_at?: string | null
}

/** Shape of a row in the `audit-log` collection. */
export interface AuditEntry {
  id: string
  action?: string | null
  subcategory?: string | null
  change_type?: 'added' | 'updated' | 'removed'
  date_of_change?: string | null
  created_at?: string | null
  target_name?: string | null
  modified_by_name?: string | null
}

/** The section a History entry belongs to – mirrors the Related rail cards. */
export type HistoryEventType = 'company' | 'deal' | 'order' | 'document' | 'product' | 'change'

export interface HistoryEvent {
  id: string
  feedType: 'related' | 'change'
  type: HistoryEventType
  event: 'added' | 'updated' | 'removed'
  title: string
  description?: string | null
  created_at: string
  author_name?: string | null
}

/** Record types accepted by `GET /api/v1/audit-log?record_type=`. */
export type AuditRecordType =
  | "contact"
  | "company"
  | "deal"
  | "product"
  | "task"
  | "note"
  | "ticket"
  | "call"

/** Which ids the record is linked to. Everything is optional – a page passes
 * only what it knows, and the loader picks the collections it needs. */
export interface RelationQuery {
  /** Id of the record being viewed – documents and the audit trail key off it. */
  selfId?: string | null
  /** Optional explicit record type for the audit log; inferred from selfId seed membership when omitted. */
  recordType?: AuditRecordType
  contactIds?: string[]
  companyIds?: string[]
  dealIds?: string[]
  ticketIds?: string[]
  orderIds?: string[]
  /**
   * One-hop expansions the page opts into for its cards. Each record page
   * declares only what its Related rail actually renders, so a company page
   * never inherits "every deal of every contact" by accident.
   */
  includeCompanyContacts?: boolean
  includeContactDeals?: boolean
  includeCompanyDeals?: boolean
  includeContactTickets?: boolean
  includeContactOrders?: boolean
  includeCompanyOrders?: boolean
  includeDealOrders?: boolean
}

export interface RecordRelations {
  contacts: any[]
  companies: any[]
  deals: any[]
  tickets: any[]
  orders: RelatedOrder[]
  documents: RelatedDocument[]
  /** Products reachable through a line item of one of the linked deals. */
  products: Array<{ product: RelatedProduct; item: RelatedLineItem }>
  auditEntries: AuditEntry[]
  /** The record's change log could not be read: an empty auditEntries then means "unknown", not "none". */
  auditFailed?: boolean
}

export const EMPTY_RELATIONS: RecordRelations = {
  contacts: [],
  companies: [],
  deals: [],
  tickets: [],
  orders: [],
  documents: [],
  products: [],
  auditEntries: [],
}

/** One mock list request. Never throws – a missing collection just reads empty. */
async function listAll<T>(path: string, limit = 500): Promise<T[]> {
  try {
    const { data, error } = await api.get<{ data: T[] }>(path, { limit, page: 1 })
    if (error) return []
    return data?.data ?? []
  } catch {
    return []
  }
}

function setOf(ids?: string[]): Set<string> {
  return new Set((ids || []).filter(Boolean))
}

function hasAny(set: Set<string>, ...values: Array<string | null | undefined>): boolean {
  return values.some((value) => !!value && set.has(value))
}

async function fetchAllDocumentsForTarget(params: {
  contact_id?: string
  company_id?: string
  deal_id?: string
}): Promise<RelatedDocument[]> {
  const result: RelatedDocument[] = []
  let page = 1
  let total = Infinity

  while (result.length < total) {
    const res = await api.get<{
      data: Array<{
        id: string
        name: string
        document_type?: string
        type?: string
        created_at: string
        size: number
      }>
      meta?: { total?: number }
    }>("/documents", { ...params, limit: 100, page })

    if (res.error) {
      throw new Error(
        typeof res.error === "string"
          ? res.error
          : (res.error as any).message || "Failed to fetch related documents"
      )
    }

    const items = res.data?.data ?? []
    if (items.length === 0) break

    for (const d of items) {
      result.push({
        id: d.id,
        name: d.name,
        type: d.document_type || d.type || "file",
        created_at: d.created_at,
        file_size: d.size,
      })
    }

    total = res.data?.meta?.total ?? items.length
    page++
  }

  return result
}

async function listRelatedDocuments(query: RelationQuery): Promise<RelatedDocument[]> {
  const targetParams: Array<{ contact_id?: string; company_id?: string; deal_id?: string }> = []
  for (const id of query.contactIds || []) targetParams.push({ contact_id: id })
  for (const id of query.companyIds || []) targetParams.push({ company_id: id })
  for (const id of query.dealIds || []) targetParams.push({ deal_id: id })

  if (targetParams.length === 0 && query.selfId) {
    targetParams.push({ contact_id: query.selfId })
    targetParams.push({ company_id: query.selfId })
    targetParams.push({ deal_id: query.selfId })
  }

  if (targetParams.length === 0) return []

  const fetched = await Promise.all(targetParams.map(fetchAllDocumentsForTarget))
  const map = new Map<string, RelatedDocument>()
  for (const list of fetched) {
    for (const d of list) {
      if (!map.has(d.id)) {
        map.set(d.id, d)
      }
    }
  }
  return Array.from(map.values())
}

function inferAuditRecordType(
  query: RelationQuery,
  seeds: {
    contacts: Set<string>
    companies: Set<string>
    deals: Set<string>
    tickets: Set<string>
  }
): AuditRecordType | undefined {
  if (query.recordType) return query.recordType
  const selfId = query.selfId
  if (!selfId) return undefined
  if (seeds.contacts.has(selfId)) return "contact"
  if (seeds.companies.has(selfId)) return "company"
  if (seeds.deals.has(selfId)) return "deal"
  if (seeds.tickets.has(selfId)) return "ticket"
  return undefined
}

/**
 * Load the associations a record's Related rail and History timeline need.
 *
 * The mock API can only filter by a single equality, so each collection is
 * fetched once and grouped client-side by the id sets the page passes in.
 */
export async function fetchRecordRelations(query: RelationQuery): Promise<RecordRelations> {
  const seedContacts = setOf(query.contactIds)
  const seedCompanies = setOf(query.companyIds)
  const seedDeals = setOf(query.dealIds)
  const seedTickets = setOf(query.ticketIds)
  const seedOrders = setOf(query.orderIds)
  const auditRecordType = inferAuditRecordType(query, {
    contacts: seedContacts,
    companies: seedCompanies,
    deals: seedDeals,
    tickets: seedTickets,
  })

  const [rawContacts, rawCompanies, rawDeals, rawTickets, rawOrders, rawDocuments, lineItems, rawProducts, auditRes] =
    await Promise.all([
      listAll<any>("/contacts"),
      listAll<any>("/companies"),
      listAll<any>("/deals"),
      listAll<any>("/tickets"),
      listAll<RelatedOrder>("/orders"),
      listRelatedDocuments(query),
      listAll<RelatedLineItem>("/line-items", 1000),
      listAll<RelatedProduct>("/products", 100),
      query.selfId
        ? api
            .get<{ data: AuditEntry[] }>(
              "/audit-log",
              auditRecordType
                ? { record_id: query.selfId, record_type: auditRecordType, limit: 200 }
                : { record_id: query.selfId, limit: 200 }
            )
            .catch(() => ({ data: null, error: "unavailable" }))
        : Promise.resolve({ data: null, error: "no-record" }),
    ])

  // Contacts: the explicit association list, plus (optionally) everything that
  // hangs off one of the given companies.
  const contactList = rawContacts.filter(
    (contact: any) =>
      seedContacts.has(contact.id) ||
      (!!query.includeCompanyContacts && hasAny(seedCompanies, contact.company_id))
  )
  const contactIds = new Set<string>(contactList.map((contact: any) => contact.id))

  // Companies: the explicit list, plus the company behind a linked contact.
  const companyIds = new Set<string>(seedCompanies)
  contactList.forEach((contact: any) => {
    if (contact.company_id) companyIds.add(contact.company_id)
  })
  const companyList = rawCompanies.filter((row: any) => companyIds.has(row.id))

  // Deals: the explicit list, plus (optionally) the deals of a linked contact
  // or company. Never both implicitly – that is what turns a company page into
  // "every deal in the workspace".
  const dealIds = new Set<string>(seedDeals)
  if (query.includeContactDeals) {
    rawDeals.forEach((deal: any) => {
      if (hasAny(seedContacts, deal.contact_id) && deal.id) dealIds.add(deal.id)
    })
  }
  if (query.includeCompanyDeals) {
    rawDeals.forEach((deal: any) => {
      if (hasAny(seedCompanies, deal.company_id) && deal.id) dealIds.add(deal.id)
    })
  }
  const dealList = rawDeals.filter((deal: any) => dealIds.has(deal.id))
  dealList.forEach((deal: any) => {
    if (deal.company_id) companyIds.add(deal.company_id)
    if (deal.contact_id) contactIds.add(deal.contact_id)
  })
  const resolvedCompanyList = rawCompanies.filter((row: any) => companyIds.has(row.id))
  const resolvedContactList = rawContacts.filter((row: any) => contactIds.has(row.id))

  const ticketList = rawTickets.filter(
    (ticket: any) =>
      seedTickets.has(ticket.id) ||
      (!!query.includeContactTickets && hasAny(contactIds, ticket.contact_id))
  )

  const orderList = rawOrders.filter(
    (order) =>
      seedOrders.has(order.id) ||
      (!!query.includeContactOrders && hasAny(contactIds, order.contact_id)) ||
      (!!query.includeCompanyOrders && hasAny(companyIds, order.company_id)) ||
      (!!query.includeDealOrders && hasAny(dealIds, order.metadata?.deal_id))
  )

  // Every id in the graph is a legal `documents.related_id` target.
  const linkable = new Set<string>([
    ...contactIds,
    ...companyIds,
    ...dealIds,
    ...seedTickets,
    ...seedOrders,
    ...(query.selfId ? [query.selfId] : []),
  ])
  const documentList = rawDocuments

  const dealLineItems = lineItems.filter((item) => hasAny(dealIds, item.deal_id))
  const productById = new Map(rawProducts.map((product) => [product.id, product]))
  const productList = dealLineItems
    .filter((item) => !!item.product_id && productById.has(item.product_id))
    .map((item) => ({
      product: productById.get(item.product_id as string) as RelatedProduct,
      item,
    }))

  const auditEntries = (auditRes.data as { data?: AuditEntry[] } | null)?.data || []
  const auditFailed = Boolean(query.selfId) && Boolean(auditRes.error)

  return {
    contacts: resolvedContactList,
    companies: resolvedCompanyList,
    deals: dealList,
    tickets: ticketList,
    orders: orderList,
    documents: documentList,
    products: productList,
    auditEntries,
    auditFailed,
  }
}

/** Sections a page can contribute to History (everything but the audit log). */
export type RelatedSectionType = Exclude<HistoryEventType, 'change'>

export interface RelatedSection {
  type: RelatedSectionType
  items: Array<{ title: string; record: { created_at?: string | null; updated_at?: string | null } }>
}

/**
 * When things happened to this record: related records contribute their own
 * created / updated stamps, the audit log contributes link / unlink / edit /
 * merge actions. Exports are deliberately left out – they change nothing.
 */
export function buildRelatedHistoryEvents(
  sections: RelatedSection[],
  auditEntries: AuditEntry[] | undefined,
  recordName: string
): HistoryEvent[] {
  const events: HistoryEvent[] = []
  let seq = 0

  const validStamp = (at?: string | null): string | null => {
    if (!at) return null
    return Number.isNaN(new Date(at).getTime()) ? null : at
  }

  sections.forEach((section) => {
    section.items.forEach(({ title, record }) => {
      const created = validStamp(record.created_at)
      if (created) {
        events.push({
          id: `hist_${seq++}`,
          feedType: "related",
          type: section.type,
          event: "added",
          title,
          created_at: created,
        })
      }
      const updated = validStamp(record.updated_at)
      if (updated && updated !== created) {
        events.push({
          id: `hist_${seq++}`,
          feedType: "related",
          type: section.type,
          event: "updated",
          title,
          created_at: updated,
        })
      }
    })
  })

  ;(auditEntries || [])
    .filter((entry) => entry.action !== "Export")
    .forEach((entry) => {
      const at = validStamp(entry.date_of_change || entry.created_at)
      if (!at) return
      events.push({
        id: `hist_${seq++}`,
        feedType: "change",
        type: "change",
        event:
          entry.change_type === "added" || entry.change_type === "removed"
            ? entry.change_type
            : "updated",
        title: entry.subcategory || entry.action || "Change",
        description: entry.target_name || recordName,
        created_at: at,
        author_name: entry.modified_by_name || null,
      })
    })

  return events.sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )
}

export interface HistorySectionCounts {
  companies: number
  deals: number
  orders: number
  documents: number
  products: number
  changes: number
}

/** Per-section tally behind the History pills. */
export function countHistorySections(events: HistoryEvent[]): HistorySectionCounts {
  const countOf = (type: RelatedSectionType) => events.filter((e) => e.type === type).length
  return {
    companies: countOf("company"),
    deals: countOf("deal"),
    orders: countOf("order"),
    documents: countOf("document"),
    products: countOf("product"),
    changes: events.filter((e) => e.feedType === "change").length,
  }
}
