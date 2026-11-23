import { api } from '@/lib/api'
import { isMockMode } from '@/lib/api-mode'
import { toServiceError, thrownServiceError } from '@/lib/service-error'
import type {
  Ticket,
  TicketListMeta,
  TicketScopeCounts,
  ServiceResponse,
  ServiceListResponse,
  ServiceError,
} from '@/lib/types/crm'
import type { PropertyHistoryEntry } from '@/services/propertyHistory'

export type TicketBaseView = 'all' | 'my' | 'unassigned' | 'open' | 'closed' | 'duplicates'
export type TicketSummaryFilter = 'open' | 'waiting' | 'unassigned' | 'closed' | 'duplicates'

export interface TicketFilters {
  search?: string
  q?: string
  baseView?: TicketBaseView
  base_view?: TicketBaseView
  statuses?: string[]
  status?: string[]
  priorities?: string[]
  priority?: string[]
  pipelines?: string[]
  pipeline?: string[]
  sources?: string[]
  source?: string[]
  categories?: string[]
  category?: string[]
  ownerIds?: string[]
  owner_ids?: string[]
  ownerUnassigned?: boolean
  owner_unassigned?: boolean
  contactId?: string
  contact_id?: string
  companyId?: string
  company_id?: string
  dealId?: string
  deal_id?: string
  createdFrom?: string
  created_from?: string
  createdTo?: string
  created_to?: string
  closeFrom?: string
  close_from?: string
  closeTo?: string
  close_to?: string
  summary?: TicketSummaryFilter | string | null
  properties?: Record<string, string[]>
  dateRanges?: Record<string, unknown>
}

export interface TicketListOptions extends TicketFilters {
  page?: number
  limit?: number
  sortBy?: string
  sort_by?: string
  sortDir?: 'asc' | 'desc'
  sort_dir?: 'asc' | 'desc'
  workspace_id?: string
  signal?: AbortSignal
}

export interface TicketListResult extends ServiceListResponse<Ticket> {
  meta: TicketListMeta
}

export interface TicketFilterOption {
  value: string
  label: string
}

export interface TicketFilterField {
  key: string
  label: string
  group: string
  type: string
  operators: string[]
  available: boolean
  reason: string | null
  storage_key?: string | null
  options?: TicketFilterOption[] | null
}

export interface TicketFilterMetadata {
  fields: TicketFilterField[]
  pipelines?: string[]
  categories?: string[]
  date_presets: string[]
  time_zone: string
}

export type TicketBulkAction = 'update' | 'delete' | 'assign'

export interface TicketBulkItemResult {
  id: string
  ok: boolean
  code?: string | null
}

export interface TicketBulkResult {
  results: TicketBulkItemResult[]
  succeeded: number
  failed: number
}

export interface TicketExportResult {
  file_name: string
  csv: string
  count: number
}

export interface TicketAuditEntry {
  id: string
  action: string
  actor_member_id?: string | null
  actor_name?: string | null
  summary?: string | null
  occurred_at: string
  created_at?: string
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const clampLimit = (limit?: number): number => {
  const numeric = typeof limit === 'number' && Number.isFinite(limit) ? Math.trunc(limit) : 25
  return Math.max(1, Math.min(100, numeric))
}

const formatIfMatch = (version?: string | null): string | undefined => {
  if (!version) return undefined
  const trimmed = version.trim()
  if (!trimmed) return undefined
  return trimmed.startsWith('"') ? trimmed : `"${trimmed}"`
}

const resolveVersionArg = (workspaceIdOrVersion?: string, maybeVersion?: string): string | undefined => {
  if (maybeVersion) return maybeVersion
  if (!workspaceIdOrVersion || UUID_RE.test(workspaceIdOrVersion.trim())) return undefined
  return workspaceIdOrVersion
}

const joinValues = (values?: string[]): string | undefined =>
  values && values.length > 0 ? values.filter(Boolean).join(',') : undefined

const formatDateYMD = (d: Date): string => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function resolveDateRange(preset?: unknown): { from?: string; to?: string } {
  if (typeof preset !== 'string' || !preset || preset === 'all' || preset === 'custom') return {}
  if (preset.includes(':')) {
    const [from, to] = preset.split(':')
    return { from: from || undefined, to: to || undefined }
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(preset)) {
    return { from: preset, to: preset }
  }
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  switch (preset) {
    case 'today':
      return { from: formatDateYMD(today), to: formatDateYMD(today) }
    case 'yesterday': {
      const yest = new Date(today)
      yest.setDate(yest.getDate() - 1)
      return { from: formatDateYMD(yest), to: formatDateYMD(yest) }
    }
    case 'this_week': {
      const start = new Date(today)
      start.setDate(start.getDate() - today.getDay())
      return { from: formatDateYMD(start), to: formatDateYMD(today) }
    }
    case 'this_month': {
      const start = new Date(today.getFullYear(), today.getMonth(), 1)
      return { from: formatDateYMD(start), to: formatDateYMD(today) }
    }
    case 'last_month': {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1)
      const end = new Date(today.getFullYear(), today.getMonth(), 0)
      return { from: formatDateYMD(start), to: formatDateYMD(end) }
    }
    case 'last_7_days':
    case 'last_7': {
      const start = new Date(today)
      start.setDate(start.getDate() - 6)
      return { from: formatDateYMD(start), to: formatDateYMD(today) }
    }
    case 'last_30_days':
    case 'last_30': {
      const start = new Date(today)
      start.setDate(start.getDate() - 29)
      return { from: formatDateYMD(start), to: formatDateYMD(today) }
    }
    case 'last_90_days':
    case 'last_90': {
      const start = new Date(today)
      start.setDate(start.getDate() - 89)
      return { from: formatDateYMD(start), to: formatDateYMD(today) }
    }
    default:
      return {}
  }
}

export function normalizeTicketSortField(sortBy?: string): string {
  switch (sortBy) {
    case 'createdAt':
    case 'created_at':
      return 'created_at'
    case 'updatedAt':
    case 'updated_at':
      return 'updated_at'
    case 'closeDate':
    case 'close_date':
      return 'close_date'
    case 'subject':
    case 'status':
    case 'priority':
    case 'pipeline':
    case 'owner':
      return sortBy
    default:
      return 'created_at'
  }
}

const defaultCounts = (): TicketScopeCounts => ({
  all: 0,
  my: 0,
  unassigned: 0,
  open: 0,
  waiting: 0,
  closed: 0,
  duplicates: 0,
})

const defaultMeta = (page = 1, limit = 25): TicketListMeta => ({
  page,
  limit,
  total: 0,
  view_total: 0,
  workspace_total: 0,
  counts: defaultCounts(),
  workspace_today: formatDateYMD(new Date()),
})

export function ticketQueryParams(filters: TicketFilters = {}): Record<string, string | number | boolean> {
  const params: Record<string, string | number | boolean> = {}

  const search = filters.search ?? filters.q
  if (search) params.q = search

  const baseView = filters.baseView ?? filters.base_view
  if (baseView && baseView !== 'all') params.base_view = baseView

  const statuses = joinValues(filters.statuses ?? filters.status ?? filters.properties?.status)
  if (statuses) params.status = statuses

  const priorities = joinValues(filters.priorities ?? filters.priority ?? filters.properties?.priority)
  if (priorities) params.priority = priorities

  const pipelines = joinValues(filters.pipelines ?? filters.pipeline ?? filters.properties?.pipeline)
  if (pipelines) params.pipeline = pipelines

  const sources = joinValues(filters.sources ?? filters.source ?? filters.properties?.source)
  if (sources) params.source = sources

  const categories = joinValues(filters.categories ?? filters.category ?? filters.properties?.category)
  if (categories) params.category = categories

  const rawOwners = filters.ownerIds ?? filters.owner_ids ?? filters.properties?.owner ?? []
  const ownerIds = rawOwners.filter((id) => id && id !== 'unassigned')
  const ownerUnassigned = Boolean(filters.ownerUnassigned ?? filters.owner_unassigned ?? rawOwners.includes('unassigned'))
  const ownersJoined = joinValues(ownerIds)
  if (ownersJoined) params.owner_ids = ownersJoined
  if (ownerUnassigned) params.owner_unassigned = true

  const contactId = filters.contactId ?? filters.contact_id
  if (contactId) params.contact_id = contactId
  const companyId = filters.companyId ?? filters.company_id
  if (companyId) params.company_id = companyId
  const dealId = filters.dealId ?? filters.deal_id
  if (dealId) params.deal_id = dealId

  const createdRange = resolveDateRange(filters.dateRanges?.createDate)
  const createdFrom = filters.createdFrom ?? filters.created_from ?? createdRange.from
  const createdTo = filters.createdTo ?? filters.created_to ?? createdRange.to
  if (createdFrom) params.created_from = createdFrom
  if (createdTo) params.created_to = createdTo

  const closeRange = resolveDateRange(filters.dateRanges?.closeDate)
  const closeFrom = filters.closeFrom ?? filters.close_from ?? closeRange.from
  const closeTo = filters.closeTo ?? filters.close_to ?? closeRange.to
  if (closeFrom) params.close_from = closeFrom
  if (closeTo) params.close_to = closeTo

  if (filters.summary) params.summary = filters.summary

  return params
}

function isTicketListOptions(value: unknown): value is TicketListOptions {
  if (!value || typeof value !== 'object') return false
  return 'page' in value || 'limit' in value || 'sortBy' in value || 'sort_by' in value || 'q' in value || 'base_view' in value || 'baseView' in value || 'workspace_id' in value
}

export const ticketsService = {
  async getAll(
    filtersOrOptions: TicketFilters | TicketListOptions = {},
    optionsArg?: TicketListOptions
  ): Promise<TicketListResult> {
    const mergedOptions: TicketListOptions = optionsArg
      ? { ...filtersOrOptions, ...optionsArg }
      : isTicketListOptions(filtersOrOptions)
        ? filtersOrOptions
        : { ...filtersOrOptions }

    const page = mergedOptions.page && mergedOptions.page > 0 ? Math.trunc(mergedOptions.page) : 1
    const limit = clampLimit(mergedOptions.limit)
    const sortBy = normalizeTicketSortField(mergedOptions.sortBy ?? mergedOptions.sort_by)
    const sortDir = (mergedOptions.sortDir ?? mergedOptions.sort_dir) === 'asc' ? 'asc' : 'desc'

    if (isMockMode) {
      const { data, error } = await api.get<Ticket[] | { data: Ticket[]; meta?: TicketListMeta }>(
        '/tickets',
        mergedOptions.workspace_id ? { workspace_id: mergedOptions.workspace_id } : undefined
      )
      if (error) {
        return { data: [], error: toServiceError(error), meta: defaultMeta(page, limit) }
      }
      const rows = Array.isArray(data) ? data : data?.data ?? []
      return {
        data: rows,
        error: null,
        meta: {
          ...defaultMeta(page, limit),
          total: rows.length,
          view_total: rows.length,
          workspace_total: rows.length,
          counts: {
            ...defaultCounts(),
            all: rows.length,
            unassigned: rows.filter((r) => !r.owner_id).length,
            open: rows.filter((r) => r.status !== 'closed' && r.status !== 'resolved').length,
            waiting: rows.filter((r) => r.status === 'waiting' || r.status === 'pending').length,
            closed: rows.filter((r) => r.status === 'closed' || r.status === 'resolved').length,
          },
        },
      }
    }

    const params: Record<string, string | number | boolean> = {
      ...ticketQueryParams(mergedOptions),
      page,
      limit,
      sort_by: sortBy,
      sort_dir: sortDir,
    }

    const { data, error, status, code } = await api.get<{
      data: Ticket[]
      meta: TicketListMeta
    }>('/tickets', params, { signal: mergedOptions.signal })

    if (error) {
      return {
        data: [],
        error: toServiceError(error, status, code),
        meta: defaultMeta(page, limit),
      }
    }

    return {
      data: data?.data ?? [],
      error: null,
      meta: data?.meta ?? defaultMeta(page, limit),
    }
  },

  async advancedSearch(request: Record<string, unknown>, signal?: AbortSignal): Promise<TicketListResult> {
    const pageObj = (request.page as { number?: number; size?: number } | undefined) ?? {}
    const page = pageObj.number && pageObj.number > 0 ? Math.trunc(pageObj.number) : 1
    const limit = clampLimit(pageObj.size)
    const normalizedRequest = {
      ...request,
      page: { ...pageObj, number: page, size: limit },
    }

    if (isMockMode) {
      return this.getAll({ page, limit, signal })
    }

    const { data, error, status, code } = await api.post<{
      data: Ticket[]
      meta: TicketListMeta
    }>('/tickets/search', normalizedRequest, { signal })

    if (error) {
      return {
        data: [],
        error: toServiceError(error, status, code),
        meta: defaultMeta(page, limit),
      }
    }

    return {
      data: data?.data ?? [],
      error: null,
      meta: data?.meta ?? defaultMeta(page, limit),
    }
  },

  async getFilterFields(signal?: AbortSignal): Promise<TicketFilterMetadata> {
    if (isMockMode) {
      return { fields: [], pipelines: ['Support Pipeline'], categories: [], date_presets: [], time_zone: 'UTC' }
    }
    const { data, error, status, code } = await api.get<{ data: TicketFilterMetadata }>(
      '/tickets/filter-fields',
      undefined,
      { signal }
    )
    if (error || !data?.data) throw thrownServiceError(error || 'Failed to load filter fields', status, code)
    return data.data
  },

  filterFields(signal?: AbortSignal): Promise<TicketFilterMetadata> {
    return this.getFilterFields(signal)
  },

  async getById(id: string, _workspaceId?: string, signal?: AbortSignal): Promise<ServiceResponse<Ticket>> {
    const { data, error, status, code } = await api.get<{ data: Ticket }>(`/tickets/${id}`, undefined, { signal })
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async create(
    ticket: Partial<Ticket> & Record<string, unknown>,
    _workspaceId?: string,
    signal?: AbortSignal
  ): Promise<ServiceResponse<Ticket>> {
    const { data, error, status, code } = await api.post<{ data: Ticket }>('/tickets', ticket, { signal })
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async update(
    id: string,
    updates: Partial<Ticket> & Record<string, unknown>,
    workspaceIdOrVersion?: string,
    maybeVersion?: string,
    signal?: AbortSignal
  ): Promise<ServiceResponse<Ticket>> {
    if (isMockMode) {
      const { data, error } = await api.patch<{ data: Ticket } | Ticket>(`/tickets/${id}`, updates)
      if (error) return { data: null, error: toServiceError(error) }
      const item = data && 'data' in (data as Record<string, unknown>) ? (data as { data: Ticket }).data : (data as Ticket)
      return { data: item ?? null, error: null }
    }

    let version = resolveVersionArg(workspaceIdOrVersion, maybeVersion)
    if (!version) {
      const current = await this.getById(id, undefined, signal)
      if (current.error) return { data: null, error: current.error }
      version = current.data?.version ?? undefined
    }
    const ifMatch = formatIfMatch(version)
    const { data, error, status, code } = await api.patch<{ data: Ticket }>(
      `/tickets/${id}`,
      updates,
      { ifMatch, signal }
    )
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async delete(
    id: string,
    workspaceIdOrVersion?: string,
    maybeVersion?: string,
    signal?: AbortSignal
  ): Promise<{ error: ServiceError | null }> {
    if (isMockMode) {
      const { error } = await api.delete(`/tickets/${id}`)
      return { error: toServiceError(error) }
    }

    let version = resolveVersionArg(workspaceIdOrVersion, maybeVersion)
    if (!version) {
      const current = await this.getById(id, undefined, signal)
      if (current.error) return { error: current.error }
      version = current.data?.version ?? undefined
    }
    const ifMatch = formatIfMatch(version)
    const { error, status, code } = await api.delete(`/tickets/${id}`, { ifMatch, signal })
    return { error: toServiceError(error, status, code) }
  },

  async bulk(
    action: TicketBulkAction,
    ids: string[],
    options: {
      versions?: Record<string, string>
      fields?: Record<string, unknown>
      ownerId?: string
      signal?: AbortSignal
    } = {}
  ): Promise<{ data: TicketBulkResult | null; error: ServiceError | null }> {
    if (isMockMode) {
      return { data: null, error: { message: 'Bulk actions are unavailable in mock mode.', code: 'bulk_mock_unavailable' } }
    }
    const formattedVersions: Record<string, string> = {}
    if (options.versions) {
      for (const [id, v] of Object.entries(options.versions)) {
        const quoted = formatIfMatch(v)
        if (quoted) formattedVersions[id] = quoted
      }
    }
    const body: Record<string, unknown> = {
      action,
      ids,
      versions: formattedVersions,
    }
    if (options.fields) body.fields = options.fields
    if (options.ownerId) body.owner_id = options.ownerId

    const { data, error, status, code } = await api.post<{ data: TicketBulkResult }>(
      '/tickets/bulk',
      body,
      { signal: options.signal }
    )
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async export(
    filters: TicketFilters,
    options: {
      scope: 'all' | 'filtered' | 'selected'
      columns: string[]
      ids?: string[]
      sortBy?: string
      sortDir?: string
      signal?: AbortSignal
    }
  ): Promise<{ data: TicketExportResult | null; error: ServiceError | null }> {
    if (isMockMode) {
      return { data: null, error: { message: 'Server export is unavailable in mock mode.', code: 'export_mock_unavailable' } }
    }
    const query: Record<string, unknown> = {
      ...ticketQueryParams(filters),
      sort_by: normalizeTicketSortField(options.sortBy),
      sort_dir: options.sortDir === 'asc' ? 'asc' : 'desc',
      ...(filters.summary ? { summary: filters.summary } : {}),
    }
    for (const key of ['status', 'priority', 'pipeline', 'source', 'category', 'owner_ids']) {
      if (typeof query[key] === 'string') {
        query[key] = (query[key] as string).split(',')
      }
    }
    const { data, error, status, code } = await api.post<{ data: TicketExportResult }>(
      '/tickets/export',
      { scope: options.scope, columns: options.columns, ids: options.ids, query },
      { signal: options.signal }
    )
    return { data: data?.data ?? null, error: toServiceError(error, status, code) }
  },

  async getPropertyHistory(id: string, signal?: AbortSignal): Promise<{ data: PropertyHistoryEntry[]; error: ServiceError | null }> {
    if (isMockMode) return { data: [], error: null }
    const { data, error, status, code } = await api.get<{ data: PropertyHistoryEntry[] }>(
      `/tickets/${id}/property-history`,
      undefined,
      { signal }
    )
    if (error) return { data: [], error: toServiceError(error, status, code) }
    return { data: data?.data ?? [], error: null }
  },

  async getAudit(id: string, signal?: AbortSignal): Promise<{ data: TicketAuditEntry[]; error: ServiceError | null }> {
    if (isMockMode) return { data: [], error: null }
    const { data, error, status, code } = await api.get<{ data: TicketAuditEntry[] }>(
      `/tickets/${id}/audit`,
      undefined,
      { signal }
    )
    if (error) return { data: [], error: toServiceError(error, status, code) }
    return { data: data?.data ?? [], error: null }
  },
}
