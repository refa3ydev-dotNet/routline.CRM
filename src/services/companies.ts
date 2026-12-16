import { api } from '@/lib/api'
import { mockDb } from '@/mock/database'
import { Company, PaginationMeta, ServiceError, ServiceResponse } from '@/lib/types/crm'
import { propertyHistoryService, getTrackedKeys, type PropertyHistoryEntry } from './propertyHistory'
import { isMockMode } from '@/lib/api-mode'
import { toServiceError } from '@/lib/service-error'
import type {
  CompanyFilterGroup, CompanyFilterMetadata, CompanySummary, CompanySummaryKey,
} from '@/lib/companies-filter'

/** The base tab scope. `all` is also the server default, so it is never sent as a value. */
export type CompanyBaseView = 'all' | 'mine' | 'new_today'

/** Totals for the three base views, computed in SQL under the same search and filters. */
export interface CompanyScopeCounts {
  all: number
  mine: number
  new_today: number
}

export interface CompanyListMeta extends PaginationMeta {
  /** Absent when the transport does not compute tab totals (mock fixture). */
  counts?: CompanyScopeCounts
  /** Readable records with no user filter, so an empty workspace is told apart from zero matches. */
  workspaceTotal?: number
  /** The base view before a summary chip narrows it, so the bar keeps its own "all" number. */
  viewTotal?: number
  /** SQL aggregates for the summary bar; absent when the transport does not compute them. */
  summary?: CompanySummary
}

/** The same metadata on the wire, where the API spells it in snake_case. */
interface CompanyListWireMeta extends PaginationMeta {
  counts?: CompanyScopeCounts
  workspace_total?: number
  view_total?: number
  summary?: CompanySummary
}

export interface CompanyListQuery {
  workspace_id: string
  search?: string
  /** Base tab: every company, only mine, or only the ones created today in the workspace time zone. */
  baseView?: CompanyBaseView
  /** Explicit owner selection; it narrows the tab rather than replacing it. */
  ownerIds?: string[]
  ownerUnassigned?: boolean
  lifecycleStages?: string[]
  stageUnassigned?: boolean
  page?: number
  limit?: number
  sortBy?: string
  sortDir?: 'asc' | 'desc'
  /** The typed condition tree; only fields the catalog marks available belong in it. */
  filter?: CompanyFilterGroup | null
  /** The summary chip selection; `all` is the absence of a selection and is not sent. */
  summary?: CompanySummaryKey
}

const joinValues = (values?: string[]): string | undefined =>
  values && values.length > 0 ? values.join(',') : undefined

/** One column of the server board (C6); `count` is every matching company, not the cards loaded. */
export interface CompanyBoardColumn {
  stage_id: string
  label: string
  color: string
  /** False for a stored stage that is no longer offered: its companies stay, nothing moves into it. */
  available: boolean
  count: number
  items: Company[]
  next_page: number | null
}

export interface CompanyBoardQuery extends Omit<CompanyListQuery, 'page' | 'limit'> {
  /** Cards per column (1-100). */
  itemsLimit: number
  /** The board page; a later page loads more of the columns named in `stages`. */
  page?: number
  stages?: string[]
}

/** The list's query parameters, shared by the list and the board so both answer the same query. */
function queryParams(query: Omit<CompanyListQuery, 'workspace_id' | 'page' | 'limit'>) {
  const params: Record<string, string | number | boolean> = {
    sort_by: query.sortBy ?? 'created_at',
    sort_dir: query.sortDir ?? 'desc',
  }
  if (query.search) params.q = query.search
  if (query.baseView && query.baseView !== 'all') params.base_view = query.baseView
  const ownerParam = joinValues(query.ownerIds)
  if (ownerParam) params.owner_ids = ownerParam
  if (query.ownerUnassigned) params.owner_unassigned = true
  const stageParam = joinValues(query.lifecycleStages)
  if (stageParam) params.lifecycle_stages = stageParam
  if (query.stageUnassigned) params.stage_unassigned = true
  if (query.filter) params.filter = JSON.stringify(query.filter)
  if (query.summary && query.summary !== 'all') params.summary = query.summary
  return params
}

export type CompanyExportScope = 'all' | 'filtered' | 'selected'
export type CompanyExportFormat = 'csv' | 'xlsx'

/** The server file: base64 bytes plus the name and MIME type to save them under. */
export interface CompanyExportFile {
  file_name: string
  content_type: string
  content_base64: string
  count: number
}

export interface CompanyExportOptions {
  scope: CompanyExportScope
  format: CompanyExportFormat
  columns: string[]
  /** Required for `selected`; an empty selection is refused by the server, never widened. */
  ids?: string[]
  /** Language of the header row only; cell values are exported as stored. */
  headerLanguage: 'en' | 'ar'
  signal?: AbortSignal
}

export interface CompanyHistoryPage {
  entries: PropertyHistoryEntry[]
  /** Cursor of the next older page; null when this page is the last. */
  next_cursor: string | null
}

export type CompanyBulkAction = 'update' | 'delete' | 'assign'

export interface CompanyBulkItemResult {
  id: string
  ok: boolean
  code?: string | null
}

export interface CompanyBulkResult {
  results: CompanyBulkItemResult[]
  succeeded: number
  failed: number
}

export interface CompanyBulkOptions {
  fields?: Record<string, unknown>
  ownerId?: string | null
}

export interface CompanyRequestOptions {
  /** Quoted version of the row being changed; a missing value is refused as 428 before any request. */
  ifMatch?: string
  signal?: AbortSignal
}

/** The If-Match option for a company as the user saw it. */
export const companyVersion = (company: Pick<Company, 'version'> | null | undefined): CompanyRequestOptions => ({
  ifMatch: company?.version ? `"${company.version}"` : undefined,
})

export const companiesService = {
  /**
   * The lifecycle board over the list's own query (C6): whole counts per stage from SQL and one
   * page of cards per column. The mock fixture has no board endpoint, so it groups one list read.
   */
  async board(query: CompanyBoardQuery): Promise<{ columns: CompanyBoardColumn[]; meta: CompanyListMeta; error: ServiceError | null }> {
    if (!query.workspace_id) throw new Error('workspace_id is required')
    const page = query.page ?? 1
    if (isMockMode) {
      const { data, error, meta } = await companiesService.getAll({ ...query, page: 1, limit: 500 })
      const ids = [...new Set(data.map(row => row.lifecycle_stage ?? 'null'))].filter(id => id !== 'null')
      const columns = [...ids, 'null']
        .filter(id => !query.stages?.length || query.stages.includes(id))
        .map(id => {
          const rows = data.filter(row => (row.lifecycle_stage ?? 'null') === id)
          return { stage_id: id, label: id === 'null' ? 'Unassigned' : id.replace(/_/g, ' '), color: '#71717A',
            available: true, count: rows.length, items: rows.slice((page - 1) * query.itemsLimit, page * query.itemsLimit),
            next_page: rows.length > page * query.itemsLimit ? page + 1 : null }
        })
      return { columns, meta, error }
    }
    const params = { ...queryParams(query), page, items_limit: query.itemsLimit }
    const stages = joinValues(query.stages)
    if (stages) (params as Record<string, string | number | boolean>).board_stages = stages
    const { data, error, status, code } = await api.get<{ data: CompanyBoardColumn[]; meta: CompanyListWireMeta }>(
      '/companies/board', params)
    if (error) return { columns: [], meta: { total: 0, page, limit: query.itemsLimit }, error: toServiceError(error, status, code) }
    return {
      columns: data?.data ?? [],
      error: null,
      meta: {
        page, limit: query.itemsLimit,
        total: data?.meta?.total ?? 0,
        counts: data?.meta?.counts,
        workspaceTotal: data?.meta?.workspace_total,
        viewTotal: data?.meta?.view_total,
        summary: data?.meta?.summary,
      },
    }
  },

  /**
   * One server-side list query: search, base view, owner/stage filters, real sorting and
   * paging, plus the tab totals the labels show. Sets are comma-joined because the
   * transport sends scalar params.
   */
  async getAll({
    search,
    workspace_id,
    baseView = 'all',
    ownerIds,
    ownerUnassigned = false,
    lifecycleStages,
    stageUnassigned = false,
    limit = 20,
    page = 1,
    sortBy = 'created_at',
    sortDir = 'desc',
    filter,
    summary
  }: CompanyListQuery) {
    if (!workspace_id) throw new Error('workspace_id is required')

    // One document for every condition the catalog supports; the server validates it and rejects
    // anything unknown instead of dropping it. The board sends the same parameters.
    const params: Record<string, string | number | boolean> = {
      page,
      limit,
      ...queryParams({ search, baseView, ownerIds, ownerUnassigned, lifecycleStages, stageUnassigned, sortBy, sortDir, filter, summary }),
    }

    const { data, error, status, code } = await api.get<{ data: Company[]; meta: CompanyListWireMeta }>(
      '/companies',
      params
    )

    if (error) {
      const meta: CompanyListMeta = { total: 0, page, limit }
      return { data: [] as Company[], error: toServiceError(error, status, code), meta }
    }

    return {
      data: data?.data ?? [],
      error: null,
      meta: {
        page: data?.meta?.page ?? page,
        limit: data?.meta?.limit ?? limit,
        total: data?.meta?.total ?? 0,
        counts: data?.meta?.counts,
        workspaceTotal: data?.meta?.workspace_total,
        viewTotal: data?.meta?.view_total,
        summary: data?.meta?.summary,
      },
    }
  },

  /**
   * A server-built CSV or XLSX of the readable companies. It takes the list's own query, so a
   * filtered file holds the rows every page of the list would show, past the first one.
   */
  async export(query: Omit<CompanyListQuery, 'workspace_id' | 'page' | 'limit'>, options: CompanyExportOptions):
    Promise<ServiceResponse<CompanyExportFile>> {
    if (isMockMode) {
      return { data: null, error: { message: 'Server export is unavailable in mock mode.', code: 'export_mock_unavailable' } }
    }
    const body: Record<string, unknown> = {
      sort_by: query.sortBy || 'created_at',
      sort_dir: query.sortDir || 'desc',
    }
    if (query.search) body.q = query.search
    if (query.baseView && query.baseView !== 'all') body.base_view = query.baseView
    if (query.ownerIds?.length) body.owner_ids = query.ownerIds
    if (query.ownerUnassigned) body.owner_unassigned = true
    if (query.lifecycleStages?.length) body.lifecycle_stages = query.lifecycleStages
    if (query.stageUnassigned) body.stage_unassigned = true
    // The same document the list sends, still as a string, so the server resolves one grammar.
    if (query.filter) body.filter = JSON.stringify(query.filter)
    if (query.summary && query.summary !== 'all') body.summary = query.summary
    const { data, error, status, code } = await api.post<{ data: CompanyExportFile }>('/companies/export', {
      scope: options.scope,
      format: options.format,
      columns: options.columns,
      ids: options.scope === 'selected' ? options.ids ?? [] : undefined,
      header_language: options.headerLanguage,
      query: body,
    }, { signal: options.signal })
    return { data: data?.data ?? null, error: toServiceError(error, status, code) }
  },

  /** The filter catalog: field types, operators and the groups that have no data source yet. */
  async getFilterFields() {
    const { data, error, status, code } = await api.get<{ data: CompanyFilterMetadata }>('/companies/filter-fields')
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async getById(id: string, workspaceId?: string) {
    if (!workspaceId) throw new Error('workspaceId is required')
    const { data, error, status, code } = await api.get<{ data: Company }>(`/companies/${id}`)
    if (error) return { data: null, error: toServiceError(error, status, code) } as ServiceResponse<Company>
    return { data: data?.data ?? null, error: null } as ServiceResponse<Company>
  },

  /**
   * One page of a company's property history, newest first. `limit` counts saves (each save can
   * change several fields); pass the returned `next_cursor` for the next older page. Pages stay
   * stable while new changes are written.
   */
  async history(id: string, options: { cursor?: string | null; limit?: number; signal?: AbortSignal } = {}):
    Promise<ServiceResponse<CompanyHistoryPage>> {
    if (isMockMode) {
      const entries = propertyHistoryService.getByEntity('company', id)
      return { data: { entries, next_cursor: null }, error: null } as ServiceResponse<CompanyHistoryPage>
    }
    const { data, error, status, code } = await api.get<{ data: PropertyHistoryEntry[]; meta?: { next_cursor?: string | null } }>(
      `/companies/${id}/property-history`,
      { cursor: options.cursor ?? undefined, limit: options.limit },
      { signal: options.signal }
    )
    if (error) return { data: null, error: toServiceError(error, status, code) } as ServiceResponse<CompanyHistoryPage>
    return {
      data: { entries: data?.data ?? [], next_cursor: data?.meta?.next_cursor ?? null },
      error: null,
    } as ServiceResponse<CompanyHistoryPage>
  },

  async create(company: Partial<Company>) {
    const { data, error, status, code, details } = await api.post<{ data: Company }>('/companies', company)
    if (error) return { data: null, error: toServiceError(error, status, code, details) } as ServiceResponse<Company>
    return { data: data?.data ?? null, error: null } as ServiceResponse<Company>
  },

  /**
   * Saves one company. Pass `ifMatch` with the quoted version of the row the user edited, so a
   * newer change by someone else answers 412 instead of being overwritten.
   */
  async update(id: string, updates: Partial<Company>, workspace_id?: string, options?: CompanyRequestOptions) {
    if (!workspace_id) throw new Error('workspace_id is required')
    const oldRecord = isMockMode ? mockDb.getById('companies', id) as Company | null : null
    const { data, error, status, code, details } = await api.patch<{ data: Company }>(`/companies/${id}`, updates, options)
    if (!error && oldRecord) {
      const newRecord = mockDb.getById('companies', id) as Company | null
      if (newRecord) {
        const trackedKeys = getTrackedKeys('company')
        for (const key of trackedKeys) {
          if (key in updates) {
            const oldVal = oldRecord[key as keyof Company]
            const newVal = newRecord[key as keyof Company]
            if (String(oldVal ?? '') !== String(newVal ?? '')) {
              propertyHistoryService.log('company', id, key, newVal, workspace_id)
            }
          }
        }
      }
    }
    if (error) return { data: null, error: toServiceError(error, status, code, details) } as ServiceResponse<Company>
    return { data: data?.data ?? null, error: null } as ServiceResponse<Company>
  },

  /**
   * One batch of update/delete/assign over explicitly selected companies with per-record quoted ETag
   * versions. Per-record conflicts, validation rules, or missing permissions fail individually
   * without aborting the batch.
   */
  async bulk(
    action: CompanyBulkAction,
    items: Company[],
    workspace_id?: string,
    options: CompanyBulkOptions = {}
  ): Promise<{ data: CompanyBulkResult | null; error: ServiceError | null }> {
    if (!workspace_id) throw new Error('workspace_id is required')
    if (items.length === 0) return { data: { results: [], succeeded: 0, failed: 0 }, error: null }

    if (isMockMode) {
      const results: CompanyBulkItemResult[] = []
      for (const company of items) {
        const outcome = action === 'delete'
          ? await this.delete(company.id, workspace_id, companyVersion(company))
          : await this.update(
              company.id,
              (action === 'assign' ? { owner_id: options.ownerId ?? null } : options.fields ?? {}) as Partial<Company>,
              workspace_id,
              companyVersion(company)
            )
        results.push({ id: company.id, ok: outcome.error === null, code: outcome.error?.code ?? null })
      }
      const succeeded = results.filter(r => r.ok).length
      return { data: { results, succeeded, failed: results.length - succeeded }, error: null }
    }

    const versions: Record<string, string> = {}
    for (const company of items) {
      if (company.version) versions[company.id] = `"${company.version}"`
    }
    const body: Record<string, unknown> = {
      action,
      ids: items.map(c => c.id),
      versions,
    }
    if (action === 'update') body.fields = options.fields ?? {}
    if (action === 'assign') body.owner_id = options.ownerId ?? null

    const { data, error, status, code } = await api.post<{ data: CompanyBulkResult }>('/companies/bulk', body)
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async delete(id: string, workspace_id?: string, options?: CompanyRequestOptions) {
    if (!workspace_id) throw new Error('workspace_id is required')
    const { error, status, code } = await api.delete(`/companies/${id}`, options)
    return { error: toServiceError(error, status, code) }
  }
}
