import { api } from '@/lib/api'
import { isMockMode } from '@/lib/api-mode'
import { toServiceError, thrownServiceError } from '@/lib/service-error'
import type {
  TaskRecord,
  TaskListMeta,
  TaskScopeCounts,
  ServiceResponse,
  ServiceListResponse,
  ServiceError,
} from '@/lib/types/crm'

export type TaskBaseView = 'all' | 'my' | 'overdue' | 'upcoming' | 'completed'

export interface TaskFilters {
  search?: string
  baseView?: TaskBaseView
  taskTypes?: string[]
  priorities?: string[]
  queues?: string[]
  ownerIds?: string[]
  ownerUnassigned?: boolean
  completed?: boolean
  dueFrom?: string
  dueTo?: string
  createdFrom?: string
  createdTo?: string
  contactId?: string
  companyId?: string
  dealId?: string
  summary?: 'overdue' | 'unassigned' | 'duplicates' | string
  properties?: Record<string, string[]>
  dateRanges?: Record<string, unknown>
}

export interface TaskListOptions {
  page?: number
  limit?: number
  sortBy?: string
  sortDir?: 'asc' | 'desc'
  workspace_id?: string
  signal?: AbortSignal
}

export interface TaskListResult extends ServiceListResponse<TaskRecord> {
  meta: TaskListMeta
}

export interface TaskFilterOption {
  value: string
  label: string
}

export interface TaskFilterField {
  key: string
  label: string
  group: string
  type: string
  operators: string[]
  available: boolean
  reason: string | null
  storage_key?: string | null
  options?: TaskFilterOption[] | null
}

export interface TaskFilterMetadata {
  fields: TaskFilterField[]
  queues: string[]
  date_presets: string[]
  time_zone: string
}

export type TaskBulkAction = 'update' | 'delete' | 'assign' | 'complete'

export interface TaskBulkItemResult {
  id: string
  ok: boolean
  code?: string | null
}

export interface TaskBulkResult {
  results: TaskBulkItemResult[]
  succeeded: number
  failed: number
}

export interface TaskExportResult {
  file_name: string
  csv: string
  count: number
}

const joinValues = (values?: string[]): string | undefined =>
  values && values.length > 0 ? values.filter(Boolean).join(',') : undefined

function formatDateYMD(d: Date): string {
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
    case 'tomorrow': {
      const tom = new Date(today)
      tom.setDate(tom.getDate() + 1)
      return { from: formatDateYMD(tom), to: formatDateYMD(tom) }
    }
    case 'this_week': {
      const start = new Date(today)
      start.setDate(start.getDate() - today.getDay())
      const end = new Date(start)
      end.setDate(end.getDate() + 6)
      return { from: formatDateYMD(start), to: formatDateYMD(end) }
    }
    case 'next_week': {
      const start = new Date(today)
      start.setDate(start.getDate() + (7 - today.getDay()))
      const end = new Date(start)
      end.setDate(end.getDate() + 6)
      return { from: formatDateYMD(start), to: formatDateYMD(end) }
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

export function taskQueryParams(filters: TaskFilters): Record<string, string | number | boolean> {
  const params: Record<string, string | number | boolean> = {}

  if (filters.search) params.q = filters.search
  if (filters.baseView && filters.baseView !== 'all') params.base_view = filters.baseView

  const explicitTypes = filters.taskTypes ?? filters.properties?.['task_type']
  const typesJoined = joinValues(explicitTypes)
  if (typesJoined) params.task_type = typesJoined

  const explicitPriorities = filters.priorities ?? filters.properties?.['priority']
  const prioritiesJoined = joinValues(explicitPriorities)
  if (prioritiesJoined) params.priority = prioritiesJoined

  const explicitQueues = filters.queues ?? filters.properties?.['queue']
  const queuesJoined = joinValues(explicitQueues)
  if (queuesJoined) params.queue = queuesJoined

  const explicitOwners = filters.ownerIds ?? filters.properties?.['owner']
  const ownersJoined = joinValues(explicitOwners)
  if (ownersJoined) params.owner_ids = ownersJoined
  if (filters.ownerUnassigned) params.owner_unassigned = true

  if (filters.completed !== undefined) params.completed = filters.completed

  const dueRange = resolveDateRange(filters.dateRanges?.['dueDate'])
  if (dueRange.from) params.due_from = dueRange.from
  if (dueRange.to) params.due_to = dueRange.to
  if (filters.dueFrom) params.due_from = filters.dueFrom
  if (filters.dueTo) params.due_to = filters.dueTo

  const createdRange = resolveDateRange(filters.dateRanges?.['createDate'])
  if (createdRange.from) params.created_from = createdRange.from
  if (createdRange.to) params.created_to = createdRange.to
  if (filters.createdFrom) params.created_from = filters.createdFrom
  if (filters.createdTo) params.created_to = filters.createdTo

  if (filters.contactId) params.contact_id = filters.contactId
  if (filters.companyId) params.company_id = filters.companyId
  if (filters.dealId) params.deal_id = filters.dealId
  if (filters.summary) params.summary = filters.summary

  return params
}

const defaultCounts = (): TaskScopeCounts => ({
  all: 0,
  my: 0,
  overdue: 0,
  upcoming: 0,
  completed: 0,
  unassigned: 0,
  duplicates: 0,
})

export const tasksService = {
  async getAll(
    filters: TaskFilters = {},
    {
      page = 1,
      limit = 25,
      sortBy = 'created_at',
      sortDir = 'desc',
      workspace_id: _workspace_id,
      signal,
    }: TaskListOptions = {}
  ): Promise<TaskListResult> {
    const params: Record<string, string | number | boolean> = {
      ...taskQueryParams(filters),
      page,
      limit,
      sort_by: sortBy,
      sort_dir: sortDir,
    }

    const defaultMeta: TaskListMeta = {
      page,
      limit,
      total: 0,
      view_total: 0,
      workspace_total: 0,
      counts: defaultCounts(),
    }

    const { data, error, status, code } = await api.get<{
      data: TaskRecord[]
      meta: TaskListMeta
    }>('/tasks', params, { signal })

    if (error) {
      return {
        data: [],
        error: toServiceError(error, status, code),
        meta: defaultMeta,
      }
    }

    return {
      data: data?.data ?? [],
      error: null,
      meta: data?.meta ?? defaultMeta,
    }
  },

  async getById(id: string, signal?: AbortSignal): Promise<ServiceResponse<TaskRecord>> {
    const { data, error, status, code } = await api.get<{ data: TaskRecord }>(`/tasks/${id}`, undefined, { signal })
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async create(task: Record<string, unknown>, signal?: AbortSignal): Promise<ServiceResponse<TaskRecord>> {
    const { data, error, status, code } = await api.post<{ data: TaskRecord }>('/tasks', task, { signal })
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async update(
    id: string,
    updates: Record<string, unknown>,
    version?: string,
    signal?: AbortSignal
  ): Promise<ServiceResponse<TaskRecord>> {
    const ifMatch = version ? (version.startsWith('"') ? version : `"${version}"`) : undefined
    const { data, error, status, code } = await api.patch<{ data: TaskRecord }>(`/tasks/${id}`, updates, { ifMatch, signal })
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async delete(id: string, version?: string, signal?: AbortSignal): Promise<{ error: ServiceError | null }> {
    const ifMatch = version ? (version.startsWith('"') ? version : `"${version}"`) : undefined
    const { error, status, code } = await api.delete(`/tasks/${id}`, { ifMatch, signal })
    return { error: toServiceError(error, status, code) }
  },

  async advancedSearch(request: Record<string, unknown>, signal?: AbortSignal): Promise<TaskListResult> {
    const { data, error, status, code } = await api.post<{
      data: TaskRecord[]
      meta: TaskListMeta
    }>('/tasks/search', request, { signal })

    const defaultMeta: TaskListMeta = {
      page: 1,
      limit: 25,
      total: 0,
      view_total: 0,
      workspace_total: 0,
      counts: defaultCounts(),
    }

    if (error) {
      return {
        data: [],
        error: toServiceError(error, status, code),
        meta: defaultMeta,
      }
    }

    return {
      data: data?.data ?? [],
      error: null,
      meta: data?.meta ?? defaultMeta,
    }
  },

  async filterFields(signal?: AbortSignal): Promise<TaskFilterMetadata> {
    const { data, error, status, code } = await api.get<{ data: TaskFilterMetadata }>(
      '/tasks/filter-fields',
      undefined,
      { signal }
    )
    if (error || !data?.data) throw thrownServiceError(error || 'Failed to load task filter fields', status, code)
    return data.data
  },

  async bulk(
    action: TaskBulkAction,
    ids: string[],
    options: {
      versions?: Record<string, string>
      fields?: Record<string, unknown>
      ownerId?: string
      completed?: boolean
      signal?: AbortSignal
    } = {}
  ): Promise<{ data: TaskBulkResult | null; error: ServiceError | null }> {
    const formattedVersions: Record<string, string> = {}
    if (options.versions) {
      for (const [id, v] of Object.entries(options.versions)) {
        formattedVersions[id] = v.startsWith('"') ? v : `"${v}"`
      }
    }
    const body: Record<string, unknown> = {
      action,
      ids,
      versions: formattedVersions,
    }
    if (options.fields) body.fields = options.fields
    if (options.ownerId) body.owner_id = options.ownerId
    if (options.completed !== undefined) body.completed = options.completed

    const { data, error, status, code } = await api.post<{ data: TaskBulkResult }>(
      '/tasks/bulk',
      body,
      { signal: options.signal }
    )
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async export(
    filters: TaskFilters,
    options: {
      scope: 'all' | 'filtered' | 'selected'
      columns: string[]
      ids?: string[]
      sortBy?: string
      sortDir?: string
      signal?: AbortSignal
    }
  ): Promise<{ data: TaskExportResult | null; error: ServiceError | null }> {
    if (isMockMode) {
      return { data: null, error: { message: 'Server export is unavailable in mock mode.', code: 'export_mock_unavailable' } }
    }
    const query: Record<string, unknown> = {
      ...taskQueryParams(filters),
      sort_by: options.sortBy || 'created_at',
      sort_dir: options.sortDir || 'desc',
      ...(filters.summary ? { summary: filters.summary } : {}),
    }
    for (const key of ['task_type', 'priority', 'queue', 'owner_ids']) {
      if (typeof query[key] === 'string') {
        query[key] = (query[key] as string).split(',')
      }
    }
    const { data, error, status, code } = await api.post<{ data: TaskExportResult }>(
      '/tasks/export',
      { scope: options.scope, columns: options.columns, ids: options.ids, query },
      { signal: options.signal }
    )
    return { data: data?.data ?? null, error: toServiceError(error, status, code) }
  },
}
