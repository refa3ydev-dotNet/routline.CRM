import { api } from '@/lib/api'
import { mockDb } from '@/mock/database'
import { Contact, PaginationMeta, ServiceResponse } from '@/lib/types/crm'
import { propertyHistoryService, getTrackedKeys } from './propertyHistory'
import { isMockMode } from '@/lib/api-mode'
import { thrownServiceError, toServiceError } from '@/lib/service-error'

/** The base tab scope. `all` is also the server default, so it is never sent as a value. */
export type ContactOwnerScope = 'all' | 'me' | 'unassigned'

/** Totals for the three base tabs, computed in SQL under the same filters. */
export interface ContactScopeCounts {
  all: number
  mine: number
  unassigned: number
}

export interface ContactListMeta extends PaginationMeta {
  /** Absent when the transport does not compute tab totals (mock fixture). */
  counts?: ContactScopeCounts
  /** Server aggregates over the filtered set, not over the loaded page. */
  summary?: ContactSummary
  workspaceVisibleTotal?: number
  filteredTotal?: number
}

/** One rule or one AND/OR group; the server validates every field and operator name. */
export interface ContactFilterRule {
  field: string
  operator: string
  value?: string | number | boolean | { from: string; to: string }
  values?: (string | number | boolean)[]
}

export interface ContactFilterGroup {
  op: 'and' | 'or'
  rules: ContactFilterNode[]
}

export type ContactFilterNode = ContactFilterRule | ContactFilterGroup

export interface ContactFilterField {
  key: string
  label: string
  group: string
  type: 'text' | 'number' | 'date' | 'boolean' | 'enum' | 'id' | 'array'
  operators: string[]
  available: boolean
  reason: string | null
  options?: { value: string; label: string }[] | null
}

export interface ContactFilterMetadata {
  fields: ContactFilterField[]
  unavailable_groups: { key: string; label: string; reason: string }[]
  date_presets: string[]
  time_zone: string
}

export type ContactSummaryFilter = 'all' | 'unassigned' | 'no_lifecycle' | 'duplicates'

export interface ContactQueryRequest {
  /** System tab key: all, my or unassigned. Saved views are loaded via /api/v1/saved-views. */
  view?: { kind?: 'system'; key?: ContactOwnerScope | 'my' }
  search?: string
  where?: ContactFilterNode | null
  sort?: { field: string; direction?: 'asc' | 'desc' }[]
  page?: { number?: number; size?: number }
  /** IANA zone the server resolves relative date presets in. */
  time_zone?: string
  /** Optional server-side summary filter applied across the full dataset. */
  summary?: ContactSummaryFilter
}

export interface ContactSummary {
  duplicate_emails: number
  without_lifecycle_stage: number
  unassigned?: number
  total?: number
}

export interface ContactBoardColumn {
  stage_id: string
  label: string
  color: string
  count: number
  items: Contact[]
  next_page: number | null
}

export interface ContactBoardRequest {
  query?: ContactQueryRequest
  items_limit?: number
  board_stages?: string[]
}

export type ContactBulkAction = 'update' | 'delete' | 'assign'

export interface ContactBulkItemResult {
  id: string
  ok: boolean
  code: string | null
}

export interface ContactBulkResult {
  results: ContactBulkItemResult[]
  succeeded: number
  failed: number
}

export interface ContactBulkOptions {
  fields?: Record<string, unknown>
  ownerId?: string | null
}

export interface ContactExportOptions {
  scope: 'all' | 'filtered' | 'selected'
  columns?: string[]
  ids?: string[]
  query?: ContactQueryRequest
  signal?: AbortSignal
}

export interface ContactExportResult {
  file_name: string
  content: string
  row_count: number
}

export interface ContactRequestOptions {
  ifMatch?: string
  signal?: AbortSignal
}

export interface ContactQueryMeta {
  page: number
  size: number
  total: number
  /** The same total today; kept apart so a workspace-wide total can be added later. */
  filtered_total: number
  workspace_visible_total?: number
  counts?: ContactScopeCounts
  summary?: ContactSummary
}

export interface ContactListQuery {
  workspace_id: string
  search?: string
  /** Base tab: every contact, only mine, or only the unassigned ones. */
  ownerScope?: ContactOwnerScope
  /** Explicit owner selection; it narrows the tab rather than replacing it. */
  ownerIds?: string[]
  lifecycleStages?: string[]
  /** Display labels or codes; both are normalized to the stored code. */
  leadStatuses?: string[]
  companyId?: string
  page?: number
  limit?: number
  sortBy?: string
  sortDir?: 'asc' | 'desc'
}

/**
 * Lead status is stored as a code (`in_progress`), while the pickers expose display
 * labels (`In progress`). Sending a label would silently match nothing.
 */
export const leadStatusParam = (value: string): string =>
  value.trim().toLowerCase().replace(/\s+/g, '_')

const joinValues = (values?: string[]): string | undefined =>
  values && values.length > 0 ? values.join(',') : undefined

export const getColumn = (columnId: string): string =>
  columnId
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[\s-]+/g, '_')
    .toLowerCase()

export const contactsService = {
  async filterMetadata(): Promise<ContactFilterMetadata> {
    if (isMockMode) return { fields: [], unavailable_groups: [], date_presets: [], time_zone: 'UTC' }
    const { data, error, status, code } = await api.get<{ data: ContactFilterMetadata }>('/contacts/filter-metadata')
    // This endpoint rejects with a problem body, not a result envelope: throw a failure that keeps its
    // status and code so the sheet translates it instead of printing the server's English sentence.
    if (error || !data?.data) throw thrownServiceError(error || 'Filter metadata could not be loaded.', status, code)
    return data.data
  },
  /**
   * One server-side list query: search, tab scope, owner/stage/status filters, real
   * sorting and paging. Sets are comma-joined because the transport sends scalar params.
   */
  async getAll({
    search,
    workspace_id,
    ownerScope = 'all',
    ownerIds,
    lifecycleStages,
    leadStatuses,
    companyId,
    page = 1,
    limit = 20,
    sortBy = 'created_at',
    sortDir = 'desc'
  }: ContactListQuery) {
    if (!workspace_id) throw new Error('workspace_id is required')

    const params: Record<string, string | number> = {
      page,
      limit,
      sort_by: sortBy,
      sort_dir: sortDir,
    }
    if (search) params.q = search
    if (ownerScope !== 'all') params.owner = ownerScope
    const ownerParam = joinValues(ownerIds)
    if (ownerParam) params.owner_id = ownerParam
    const stageParam = joinValues(lifecycleStages)
    if (stageParam) params.lifecycle_stage = stageParam
    const statusParam = joinValues(leadStatuses?.map(leadStatusParam))
    if (statusParam) params.lead_status = statusParam
    if (companyId) params.company_id = companyId

    const { data, error, status, code } = await api.get<{ data: Contact[]; meta: ContactListMeta }>(
      '/contacts',
      params
    )

    if (error) {
      const meta: ContactListMeta = { total: 0, page, limit }
      return { data: [] as Contact[], error: toServiceError(error, status, code), meta }
    }

    return {
      data: data?.data ?? [],
      error: null,
      meta: {
        page: data?.meta?.page ?? page,
        limit: data?.meta?.limit ?? limit,
        total: data?.meta?.total ?? 0,
        counts: data?.meta?.counts,
      },
    }
  },

  /**
   * The typed query. The client sends a bounded AST and the server resolves every field,
   * operator and relative date, so the rows, the tab totals and the aggregates come from
   * SQL over the whole filtered set instead of being recomputed over one page.
   */
  async query(request: ContactQueryRequest, options?: { signal?: AbortSignal }) {
    const number = request.page?.number ?? 1
    const size = request.page?.size ?? 20
    const sortBy = request.sort?.[0]?.field ?? 'created_at'
    const sortDir: 'asc' | 'desc' = request.sort?.[0]?.direction === 'asc' ? 'asc' : 'desc'

    if (isMockMode) {
      // The fixture never modelled owner/stage/status filters — it ignores them on the legacy
      // GET too — so it answers the same search/sort/page contract instead of faking a filter.
      const key = request.view?.key
      return this.getAll({
        workspace_id: 'mock',
        search: request.search,
        ownerScope: key === 'unassigned' ? 'unassigned' : key === 'my' || key === 'me' ? 'me' : 'all',
        page: number,
        limit: size,
        sortBy,
        sortDir,
      })
    }

    const { data, error, status, code } = await api.post<{ data: Contact[]; meta: ContactQueryMeta }>(
      '/contacts/query',
      {
        view: request.view,
        search: request.search,
        where: request.where,
        sort: request.sort,
        page: { number, size },
        time_zone: request.time_zone,
        summary: request.summary,
      },
      { signal: options?.signal }
    )

    if (error) {
      const meta: ContactListMeta = { total: 0, page: number, limit: size }
      return { data: [] as Contact[], error: toServiceError(error, status, code), meta }
    }

    return {
      data: data?.data ?? [],
      error: null,
      meta: {
        page: data?.meta?.page ?? number,
        limit: data?.meta?.size ?? size,
        total: data?.meta?.total ?? 0,
        counts: data?.meta?.counts,
        summary: data?.meta?.summary,
        workspaceVisibleTotal: data?.meta?.workspace_visible_total,
        filteredTotal: data?.meta?.filtered_total,
      },
    }
  },

  /**
   * Server board over lifecycle stages: true whole-column SQL counts and bounded first-page cards
   * in one consistent snapshot. Pass `board_stages` on drag refresh to refetch only affected columns.
   */
  async board(request: ContactBoardRequest, options?: { signal?: AbortSignal }) {
    const itemsLimit = request.items_limit ?? 20
    if (isMockMode) {
      const flat = await this.query({
        ...(request.query ?? {}),
        page: { number: 1, size: 500 },
      }, options)
      if (flat.error) return { columns: [] as ContactBoardColumn[], meta: flat.meta, error: flat.error }
      const grouped = new Map<string, Contact[]>()
      for (const item of flat.data) {
        const key = item.lifecycle_stage || 'null'
        const list = grouped.get(key) ?? []
        list.push(item)
        grouped.set(key, list)
      }
      const columns: ContactBoardColumn[] = [...grouped.entries()].map(([stageId, items]) => ({
        stage_id: stageId,
        label: stageId === 'null' ? 'Unassigned' : stageId,
        color: '#94a3b8',
        count: items.length,
        items: items.slice(0, itemsLimit),
        next_page: items.length > itemsLimit ? 2 : null,
      }))
      return { columns, meta: flat.meta, error: null }
    }

    const { data, error, status, code } = await api.post<{ meta: ContactQueryMeta; columns: ContactBoardColumn[] }>(
      '/contacts/board',
      {
        query: request.query,
        items_limit: itemsLimit,
        board_stages: request.board_stages,
      },
      { signal: options?.signal }
    )

    if (error) {
      const meta: ContactListMeta = { total: 0, page: 1, limit: itemsLimit }
      return { columns: [] as ContactBoardColumn[], meta, error: toServiceError(error, status, code) }
    }

    return {
      columns: data?.columns ?? [],
      error: null,
      meta: {
        page: data?.meta?.page ?? 1,
        limit: data?.meta?.size ?? itemsLimit,
        total: data?.meta?.total ?? 0,
        counts: data?.meta?.counts,
        summary: data?.meta?.summary,
        workspaceVisibleTotal: data?.meta?.workspace_visible_total,
        filteredTotal: data?.meta?.filtered_total,
      },
    }
  },

  /**
   * One batch of update/delete/assign over explicitly selected contacts with per-record quoted ETag
   * versions. Per-record conflicts or missing permissions fail individually without aborting the batch.
   */
  async bulk(
    action: ContactBulkAction,
    items: Contact[],
    workspace_id?: string,
    options: ContactBulkOptions = {}
  ): Promise<{ data: ContactBulkResult | null; error: ReturnType<typeof toServiceError> }> {
    if (!workspace_id) throw new Error('workspace_id is required')
    if (items.length === 0) return { data: { results: [], succeeded: 0, failed: 0 }, error: null }

    if (isMockMode) {
      const results: ContactBulkItemResult[] = []
      for (const contact of items) {
        const outcome = action === 'delete'
          ? await this.delete(contact.id, workspace_id)
          : await this.update(
              contact.id,
              (action === 'assign' ? { owner_id: options.ownerId ?? null } : options.fields ?? {}) as Partial<Contact>,
              workspace_id
            )
        results.push({ id: contact.id, ok: outcome.error === null, code: outcome.error?.code ?? null })
      }
      const succeeded = results.filter(r => r.ok).length
      return { data: { results, succeeded, failed: results.length - succeeded }, error: null }
    }

    const versions: Record<string, string> = {}
    for (const contact of items) {
      if (contact.version) versions[contact.id] = `"${contact.version}"`
    }
    const body: Record<string, unknown> = {
      action,
      ids: items.map(c => c.id),
      versions,
    }
    if (action === 'update') body.fields = options.fields ?? {}
    if (action === 'assign') body.owner_id = options.ownerId ?? null

    const { data, error, status, code } = await api.post<{ data: ContactBulkResult }>('/contacts/bulk', body)
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  /**
   * Audited server CSV export across all readable, filtered, or selected contacts (max 10,000 rows).
   */
  async export(options: ContactExportOptions): Promise<{ data: ContactExportResult | null; error: ReturnType<typeof toServiceError> }> {
    if (isMockMode) {
      return {
        data: null,
        error: toServiceError('Server export is unavailable in mock mode.', 503, 'export_mock_unavailable'),
      }
    }
    const { data, error, status, code } = await api.post<{ data: ContactExportResult }>(
      '/contacts/export',
      {
        scope: options.scope,
        columns: options.columns,
        ids: options.ids,
        query: options.query,
      },
      { signal: options.signal }
    )
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async getById(id: string, workspace_id?: string) {
    if (!workspace_id) throw new Error('workspace_id is required')
    const { data, error, status, code } = await api.get<{ data: Contact }>(`/contacts/${id}`)
    if (error) return { data: null, error: toServiceError(error, status, code) } as ServiceResponse<Contact>
    return { data: data?.data ?? null, error: null } as ServiceResponse<Contact>
  },

  async create(contact: Partial<Contact>) {
    const { data, error, status, code } = await api.post<{ data: Contact }>('/contacts', contact)
    if (error) return { data: null, error: toServiceError(error, status, code) } as ServiceResponse<Contact>
    return { data: data?.data ?? null, error: null } as ServiceResponse<Contact>
  },

  async update(id: string, updates: Partial<Contact>, workspace_id?: string, options?: ContactRequestOptions) {
    if (!workspace_id) throw new Error('workspace_id is required')
    const oldRecord = isMockMode ? mockDb.getById('contacts', id) as Contact | null : null
    const { data, error, status, code } = await api.patch<{ data: Contact }>(`/contacts/${id}`, updates, options)
    if (!error && oldRecord) {
      const newRecord = mockDb.getById('contacts', id) as Contact | null
      if (newRecord) {
        const trackedKeys = getTrackedKeys('contact')
        for (const key of trackedKeys) {
          if (key in updates) {
            const oldVal = (oldRecord as unknown as Record<string, unknown>)[key]
            const newVal = (newRecord as unknown as Record<string, unknown>)[key]
            if (String(oldVal ?? '') !== String(newVal ?? '')) {
              propertyHistoryService.log('contact', id, key, newVal, workspace_id)
            }
          }
        }
      }
    }
    if (error) return { data: null, error: toServiceError(error, status, code) } as ServiceResponse<Contact>
    return { data: data?.data ?? null, error: null } as ServiceResponse<Contact>
  },

  async delete(id: string, workspace_id?: string, options?: ContactRequestOptions) {
    if (!workspace_id) throw new Error('workspace_id is required')
    const { error, status, code } = await api.delete(`/contacts/${id}`, options)
    return { error: error ? toServiceError(error, status, code) : null }
  },

  async importCSV(csvData: Partial<Contact>[], workspace_id?: string) {
    if (!workspace_id) throw new Error('workspace_id is required')

    const formData = new FormData()
    formData.append('workspace_id', workspace_id)

    const csvContent = csvData.map(row => Object.values(row).join(',')).join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv' })
    formData.append('file', blob, 'import.csv')

    const { data, error, status, code } = await api.upload<{ data: { inserted: number; skipped: number } }>(
      '/contacts/import',
      formData
    )

    if (error) return { data: null, error: toServiceError(error, status, code) } as ServiceResponse<{ inserted: number; skipped: number }>
    return { data: data?.data ?? null, error: null } as ServiceResponse<{ inserted: number; skipped: number }>
  }
}
