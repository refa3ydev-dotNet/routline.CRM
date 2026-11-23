import { api } from '@/lib/api'
import { mockDb } from '@/mock/database'
import { Deal, PaginationMeta, PipelineStage, ServiceResponse, ServiceListResponse } from '@/lib/types/crm'
import { propertyHistoryService, getTrackedKeys } from './propertyHistory'
import { pipelinesService } from './pipelines'
import { isMockMode } from '@/lib/api-mode'
import { toServiceError } from '@/lib/service-error'
import type { RequestOptions } from '@/lib/http-api'

export type DealBaseView = 'all' | 'mine' | 'won' | 'lost'

export interface DealScopeCounts {
  all: number
  mine: number
  won: number
  lost: number
}

export interface DealCurrencyTotals {
  currency: string
  amount: number
  weighted: number
}

export interface DealStageAggregate {
  stage_id: string
  count: number
  totals_by_currency: DealCurrencyTotals[]
}

export interface DealSummary {
  count: number
  totals_by_currency: DealCurrencyTotals[]
  by_stage?: DealStageAggregate[] | null
  no_close_date: number
  duplicates: number
  unassigned: number
}

export interface DealListMeta extends PaginationMeta {
  counts?: DealScopeCounts
  workspaceTotal?: number
  workspace_total?: number
  viewTotal?: number
  view_total?: number
  workspaceToday?: string
}

interface DealListWireMeta extends PaginationMeta {
  counts?: DealScopeCounts
  workspace_total?: number
  view_total?: number
  workspace_today?: string
}

interface DealListWireResponse {
  data: Deal[]
  meta: DealListWireMeta
  summary?: DealSummary | null
}

export interface DealFilters {
  search?: string
  baseView?: DealBaseView
  ownerIds?: string[]
  ownerUnassigned?: boolean
  pipelineId?: string
  stageIds?: string[]
  stages?: string[]
  stageCategory?: 'open' | 'won' | 'lost'
  amountMin?: number
  amountMax?: number
  closeDateFrom?: string
  closeDateTo?: string
  closeDateMissing?: boolean
  createdFrom?: string
  createdTo?: string
  priority?: 'high' | 'medium' | 'low' | string
  dealType?: string
  contactId?: string
  companyId?: string
  summary?: 'totals' | 'stages' | 'no_close_date' | 'duplicates' | 'unassigned' | string
  properties?: Record<string, string[]>
  dateRanges?: Record<string, unknown>
  numbers?: Record<string, { min?: number | string; max?: number | string }>
}

export interface DealListOptions {
  page?: number
  limit?: number
  sortBy?: string
  sortDir?: 'asc' | 'desc'
  workspace_id?: string
  signal?: AbortSignal
}

export interface DealListResult extends ServiceListResponse<Deal> {
  meta: DealListMeta
  summary: DealSummary | null
}

export type DealBulkAction = 'update' | 'delete' | 'assign'

/** One record's outcome in a bulk call; `code` carries the problem code when it failed. */
export interface DealBulkItemResult {
  id: string
  ok: boolean
  code?: string | null
}

export interface DealBulkResult {
  results: DealBulkItemResult[]
  succeeded: number
  failed: number
}

export interface DealBulkOptions {
  /** Fields applied by `update`, or the target owner for `assign`. */
  fields?: Record<string, unknown>
  ownerId?: string
}

/**
 * One column of the server board: its stage, the whole-column figures (every row under the
 * caller's scope), and only the first cards to render.
 */
export interface DealBoardColumn {
  stage: PipelineStage
  count: number
  totals_by_currency: DealCurrencyTotals[]
  items: Deal[]
  /** Next list page for this column while rows remain unloaded; null once all cards are shown. */
  next_page: number | null
}

export interface DealBoardResult {
  meta: DealListMeta
  columns: DealBoardColumn[]
  error: ReturnType<typeof toServiceError>
}

export interface DealBoardOptions {
  /** Cards fetched per column; counts and totals always cover the whole column. */
  itemsLimit?: number
  /** Only return these columns — a drag refetches its two affected stages. */
  boardStages?: string[]
  sortBy?: string
  sortDir?: 'asc' | 'desc'
  signal?: AbortSignal
}

/** The wire meta of the list and the board share one shape. */
function mapListMeta(wire: DealListWireMeta | undefined, page: number, limit: number): DealListMeta {
  return {
    page: wire?.page ?? page,
    limit: wire?.limit ?? limit,
    total: wire?.total ?? 0,
    workspaceTotal: wire?.workspace_total,
    workspace_total: wire?.workspace_total,
    viewTotal: wire?.view_total,
    view_total: wire?.view_total,
    workspaceToday: wire?.workspace_today,
    counts: wire?.counts,
  }
}

interface DealBoardWireColumn {
  stage: PipelineStage
  count: number
  totals: DealCurrencyTotals[]
  items: Deal[]
  next_page: number | null
}

interface DealBoardWireResponse {
  meta: DealListWireMeta
  columns: DealBoardWireColumn[]
}

const joinValues = (values?: string[]): string | undefined =>
  values && values.length > 0 ? values.filter(Boolean).join(',') : undefined

/**
 * The shared filter half of the deal query string. Page, limit, sort and summary stay with each
 * caller: the board has its own card cap and never sends a summary chip.
 */
function dealQueryParams(filters: DealFilters): Record<string, string | number | boolean> {
  const params: Record<string, string | number | boolean> = {}

  if (filters.search) params.q = filters.search
  if (filters.baseView && filters.baseView !== 'all') params.base_view = filters.baseView

  // Owners
  const explicitOwners = filters.ownerIds ?? filters.properties?.['owner']
  const ownersJoined = joinValues(explicitOwners)
  if (ownersJoined) params.owner_ids = ownersJoined
  if (filters.ownerUnassigned) params.owner_unassigned = true

  // Pipeline & stages
  if (filters.pipelineId) params.pipeline_id = filters.pipelineId
  const explicitStageIds = joinValues(filters.stageIds)
  if (explicitStageIds) params.stage_ids = explicitStageIds

  const explicitStages = filters.stages ?? filters.properties?.['stage']
  const stagesJoined = joinValues(explicitStages)
  if (stagesJoined && !explicitStageIds) params.stages = stagesJoined
  if (filters.stageCategory) params.stage_category = filters.stageCategory

  // Amounts
  const minAmount = filters.amountMin ?? (filters.numbers?.['amount']?.min != null
    ? parseFloat(String(filters.numbers['amount'].min).replace(/,/g, ''))
    : undefined)
  if (minAmount != null && !isNaN(minAmount)) params.amount_min = minAmount

  const maxAmount = filters.amountMax ?? (filters.numbers?.['amount']?.max != null
    ? parseFloat(String(filters.numbers['amount'].max).replace(/,/g, ''))
    : undefined)
  if (maxAmount != null && !isNaN(maxAmount)) params.amount_max = maxAmount

  // Close dates
  if (filters.closeDateFrom) params.close_date_from = filters.closeDateFrom
  if (filters.closeDateTo) params.close_date_to = filters.closeDateTo
  if (filters.closeDateMissing) params.close_date_missing = true

  // Created dates
  if (filters.createdFrom) params.created_from = filters.createdFrom
  if (filters.createdTo) params.created_to = filters.createdTo

  // Context & relations
  if (filters.priority) params.priority = filters.priority
  if (filters.dealType) params.deal_type = filters.dealType
  if (filters.contactId) params.contact_id = filters.contactId
  if (filters.companyId) params.company_id = filters.companyId

  return params
}

export const dealsService = {
  async export(filters: DealFilters, options: {
    scope: 'all' | 'filtered' | 'selected'; columns: string[]; ids?: string[];
    sortBy?: string; sortDir?: string; signal?: AbortSignal;
  }) {
    if (isMockMode) return { data: null, error: { message: 'Server export is unavailable in mock mode.', code: 'export_mock_unavailable' } }
    const query: Record<string, unknown> = {
      ...dealQueryParams(filters), sort_by: options.sortBy || 'created_at', sort_dir: options.sortDir || 'desc',
      ...(filters.summary ? { summary: filters.summary } : {}),
    }
    for (const key of ['owner_ids', 'stage_ids', 'stages'])
      if (typeof query[key] === 'string') query[key] = (query[key] as string).split(',')
    const { data, error, status, code } = await api.post<{ data: { file_name: string; csv: string; count: number } }>(
      '/deals/export', { scope: options.scope, columns: options.columns, ids: options.ids, query }, { signal: options.signal })
    return { data: data?.data ?? null, error: toServiceError(error, status, code) }
  },
  async getAll(
    filters: DealFilters = {},
    {
      page = 1,
      limit = 20,
      sortBy = 'created_at',
      sortDir = 'desc',
      workspace_id: _workspace_id,
      signal,
    }: DealListOptions = {}
  ): Promise<DealListResult> {
    const params: Record<string, string | number | boolean> = {
      ...dealQueryParams(filters),
      page,
      limit,
      sort_by: sortBy,
      sort_dir: sortDir,
    }
    if (filters.summary) params.summary = filters.summary

    const { data, error, status, code } = await api.get<DealListWireResponse>(
      '/deals',
      params,
      { signal }
    )

    if (error) {
      return {
        data: [],
        error: toServiceError(error, status, code),
        meta: { total: 0, page, limit },
        summary: null,
      }
    }

    return {
      data: data?.data ?? [],
      error: null,
      meta: mapListMeta(data?.meta, page, limit),
      summary: data?.summary ?? null,
    }
  },

  /**
   * The server board for one pipeline: every stage as a column with its true count and
   * per-currency totals over all rows while only `itemsLimit` cards load, plus the same meta the
   * tabs read. `boardStages` asks for specific columns — a drag refetches its two affected stages
   * — and never changes those meta totals. Summary chips belong to the list and are not sent.
   * Mock mode has no endpoint, so it groups the flat list the same way to keep the screen honest.
   */
  async board(
    filters: DealFilters,
    {
      itemsLimit = 20,
      boardStages,
      sortBy = 'created_at',
      sortDir = 'desc',
      signal,
    }: DealBoardOptions = {}
  ): Promise<DealBoardResult> {
    const params: Record<string, string | number | boolean> = {
      ...dealQueryParams(filters),
      items_limit: itemsLimit,
      sort_by: sortBy,
      sort_dir: sortDir,
    }
    if (boardStages && boardStages.length > 0) params.board_stages = boardStages.join(',')

    if (isMockMode) {
      const list = await dealsService.getAll({ ...filters, summary: undefined }, { page: 1, limit: 1000, sortBy, sortDir })
      if (list.error) return { meta: list.meta, columns: [], error: list.error }
      const stages = filters.pipelineId
        ? (await pipelinesService.stages(filters.pipelineId)).data ?? []
        : []
      const wanted = boardStages && boardStages.length > 0 ? new Set(boardStages) : null
      const columns: DealBoardColumn[] = stages
        .filter(stage => !wanted || wanted.has(stage.id))
        .map(stage => {
          const rows = list.data.filter(deal => deal.stage_id === stage.id)
          const byCurrency = new Map<string, number>()
          for (const row of rows) {
            const currency = row.currency || 'USD'
            byCurrency.set(currency, (byCurrency.get(currency) ?? 0) + (row.amount || 0))
          }
          const totals: DealCurrencyTotals[] = [...byCurrency.entries()]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([currency, amount]) => ({ currency, amount, weighted: amount }))
          const items = rows.slice(0, itemsLimit)
          return {
            stage,
            count: rows.length,
            totals_by_currency: totals,
            items,
            next_page: rows.length > items.length ? 2 : null,
          }
        })
      return { meta: list.meta, columns, error: null }
    }

    const { data, error, status, code } = await api.get<DealBoardWireResponse>('/deals/board', params, { signal })
    if (error) {
      return {
        meta: { total: 0, page: 1, limit: itemsLimit },
        columns: [],
        error: toServiceError(error, status, code),
      }
    }
    return {
      meta: mapListMeta(data?.meta, 1, itemsLimit),
      columns: (data?.columns ?? []).map(column => ({
        stage: column.stage,
        count: column.count,
        totals_by_currency: column.totals ?? [],
        items: column.items ?? [],
        next_page: column.next_page ?? null,
      })),
      error: null,
    }
  },

  async getById(id: string, workspace_id?: string): Promise<ServiceResponse<Deal>> {
    if (!workspace_id) throw new Error('workspace_id is required')
    const { data, error, status, code } = await api.get<{ data: Deal }>(`/deals/${id}`)
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async create(deal: Partial<Deal>): Promise<ServiceResponse<Deal>> {
    const { data, error, status, code } = await api.post<{ data: Deal }>('/deals', deal)
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async update(id: string, updates: Partial<Deal>, workspace_id?: string, options?: RequestOptions): Promise<ServiceResponse<Deal>> {
    if (!workspace_id) throw new Error('workspace_id is required')
    const oldRecord = isMockMode ? mockDb.getById('deals', id) as Deal | null : null
    const { data, error, status, code } = await api.patch<{ data: Deal }>(`/deals/${id}`, updates, options)
    if (!error && oldRecord) {
      const newRecord = mockDb.getById('deals', id) as Deal | null
      if (newRecord) {
        const trackedKeys = getTrackedKeys('deal')
        for (const key of trackedKeys) {
          if (key in updates) {
            const oldVal = oldRecord[key as keyof Deal]
            const newVal = newRecord[key as keyof Deal]
            if (String(oldVal ?? '') !== String(newVal ?? '')) {
              propertyHistoryService.log('deal', id, key, newVal, workspace_id)
            }
          }
        }
      }
    }
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async delete(id: string, workspace_id?: string, options?: RequestOptions): Promise<{ error: ReturnType<typeof toServiceError> }> {
    if (!workspace_id) throw new Error('workspace_id is required')
    const { error, status, code } = await api.delete(`/deals/${id}`, options)
    return { error: error ? toServiceError(error, status, code) : null }
  },

  /**
   * One batch of update/delete/assign. The real transport posts the ids with the versions the
   * caller read (quoted If-Match tags) and reports one `{id, ok, code}` result per record; mock
   * mode has no endpoint, so it replays the same per-record calls to keep the counts identical.
   */
  async bulk(
    action: DealBulkAction,
    items: Deal[],
    workspace_id?: string,
    options: DealBulkOptions = {}
  ): Promise<{ data: DealBulkResult | null; error: ReturnType<typeof toServiceError> }> {
    if (!workspace_id) throw new Error('workspace_id is required')
    if (items.length === 0) return { data: { results: [], succeeded: 0, failed: 0 }, error: null }

    if (isMockMode) {
      const results: DealBulkItemResult[] = []
      for (const deal of items) {
        const outcome = action === 'delete'
          ? await dealsService.delete(deal.id, workspace_id)
          : await dealsService.update(
              deal.id,
              (action === 'assign' ? { owner_id: options.ownerId } : options.fields ?? {}) as Partial<Deal>,
              workspace_id
            )
        results.push({ id: deal.id, ok: outcome.error === null, code: outcome.error?.code ?? null })
      }
      const succeeded = results.filter(r => r.ok).length
      return { data: { results, succeeded, failed: results.length - succeeded }, error: null }
    }

    const body: Record<string, unknown> = { action, ids: items.map(d => d.id) }
    // The list rows carry the tag they were read with; quoting it makes it a valid If-Match value.
    const versions: Record<string, string> = {}
    for (const deal of items) if (deal.version) versions[deal.id] = `"${deal.version}"`
    body.versions = versions
    if (action === 'update') body.fields = options.fields ?? {}
    if (action === 'assign') body.owner_id = options.ownerId
    const { data, error, status, code } = await api.post<{ data: DealBulkResult }>('/deals/bulk', body)
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async moveStage(
    id: string,
    target: string | { stage?: string; stage_id?: string },
    _userId?: string,
    _workspace_id?: string,
    options?: RequestOptions
  ): Promise<ServiceResponse<Deal>> {
    const payload = typeof target === 'string' ? { stage: target } : target
    const { data, error, status, code } = await api.post<{ data: Deal }>(`/deals/${id}/move-stage`, payload, options)
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async associateContact(dealId: string, contactId: string, _workspace_id?: string): Promise<ServiceResponse<Deal>> {
    const { data, error, status, code } = await api.post<{ data: Deal }>(`/deals/${dealId}/associate-contact`, {
      contact_id: contactId,
    })
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async searchAll(search: string, _workspaceId?: string): Promise<ServiceResponse<Deal[]>> {
    const params: Record<string, string> = {}
    if (search) params.q = search

    const { data, error, status, code } = await api.get<{ data: Deal[] }>('/deals/search', params)
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async getPipeline(workspace_id?: string, pipeline_id?: string): Promise<ServiceResponse<Record<string, Deal[]>>> {
    const params: Record<string, string> = {}
    if (pipeline_id) params.pipeline_id = pipeline_id

    const { data, error, status, code } = await api.get<{ data: Deal[] }>('/deals', params)
    if (error) return { data: null, error: toServiceError(error, status, code) }

    const pipeline = (data?.data ?? []).reduce((acc: Record<string, Deal[]>, deal: Deal) => {
      const stageKey = deal.pipeline_stage?.name || deal.stage || 'new'
      if (!acc[stageKey]) acc[stageKey] = []
      acc[stageKey].push(deal)
      return acc
    }, {} as Record<string, Deal[]>)

    return { data: pipeline, error: null }
  }
}
