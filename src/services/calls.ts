import { api } from '@/lib/api'
import { isMockMode } from '@/lib/api-mode'
import { toServiceError, thrownServiceError } from '@/lib/service-error'
import type {
  CallBulkActionResult,
  CallExportResult,
  CallListMeta,
  CallListSummary,
  CallQueryParams,
  CallRecord,
  CreateCallInput,
  ServiceError,
  ServiceResponse,
  UpdateCallInput,
} from '@/lib/types/crm'

export type CallBulkAction = 'update' | 'delete' | 'assign'

export interface CallFilterFieldMeta {
  key: string
  label: string
  group: string
  type: string
  operators: string[]
  options?: { value: string; label: string }[]
  available: boolean
  reason?: string | null
  storage_key?: string | null
}

export interface CallFilterMetadata {
  fields: CallFilterFieldMeta[]
  date_presets: string[]
  time_zone: string
}

export interface CallListResult {
  data: CallRecord[]
  error: ServiceError | null
  meta: CallListMeta
}

export interface CallPropertyChangeItem {
  id: string
  entity_type?: string
  entity_id?: string
  property_key: string
  property_label?: string
  changed_to?: string
  changed_to_display?: string
  old_value?: string | null
  new_value?: string | null
  changed_at: string
  source?: string
  changed_by?: string
  actor_member_id?: string
  actor_name?: string
}

export interface CallAuditItem {
  id: string
  action: string
  actor_name: string
  occurred_at: string
  summary?: string | null
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

let mockCallsStore: CallRecord[] = []

function defaultCounts(): CallListSummary {
  return {
    all: 0,
    total: 0,
    my: 0,
    recorded: 0,
    inbound: 0,
    outbound: 0,
    outgoing: 0,
    unassigned: 0,
    duplicates: 0,
  }
}

function defaultMeta(page = 1, limit = 25): CallListMeta {
  const counts = defaultCounts()
  return {
    page,
    limit,
    total: 0,
    view_total: 0,
    workspace_total: 0,
    counts,
    summary: counts,
  }
}

function formatIfMatch(version?: string): string | undefined {
  if (!version) return undefined
  return version.startsWith('"') ? version : `"${version}"`
}

function resolveExplicitVersion(workspaceIdOrVersion?: string, maybeVersion?: string): string | undefined {
  if (maybeVersion) return maybeVersion
  if (!workspaceIdOrVersion) return undefined
  if (UUID_REGEX.test(workspaceIdOrVersion)) return undefined
  return workspaceIdOrVersion
}

function clampLimit(limit?: number): number {
  const n = Number(limit)
  if (!Number.isFinite(n) || n <= 0) return 25
  return Math.min(Math.max(Math.trunc(n), 1), 100)
}

function normalizeCallRecord(call: CallRecord): CallRecord {
  const recordingUrl = call.recording_url ?? call.call_recording_url ?? null
  const callAt = call.call_at ?? call.due_date ?? call.created_at
  return {
    ...call,
    type: 'call',
    recording_url: recordingUrl,
    call_recording_url: recordingUrl,
    call_at: callAt,
    due_date: call.due_date ?? callAt,
    created_by: call.created_by ?? call.created_by_member_id ?? null,
    assignee_id: call.assignee_id ?? call.owner_id ?? null,
  }
}

function callQueryParams(params: CallQueryParams): Record<string, string | number | boolean | undefined> {
  const page = Math.max(1, Math.trunc(Number(params.page) || 1))
  const limit = clampLimit(params.limit)
  const q = params.q ?? params.search
  return {
    page,
    limit,
    q: q || undefined,
    sort_by: params.sort_by || undefined,
    sort_dir: params.sort_dir || undefined,
    base_view: params.base_view || undefined,
    summary: params.summary || undefined,
    call_direction: params.call_direction?.length ? params.call_direction.join(',') : undefined,
    call_outcome: params.call_outcome?.length ? params.call_outcome.join(',') : undefined,
    owner_ids: params.owner_ids?.length ? params.owner_ids.join(',') : undefined,
    owner_unassigned: params.owner_unassigned ? true : undefined,
    has_recording: typeof params.has_recording === 'boolean' ? params.has_recording : undefined,
    phone_number: params.phone_number || undefined,
    date_from: params.date_from || undefined,
    date_to: params.date_to || undefined,
    contact_id: params.contact_id || undefined,
    company_id: params.company_id || undefined,
    deal_id: params.deal_id || undefined,
    ticket_id: params.ticket_id || undefined,
    filters: params.filters || undefined,
  }
}

function getMockCalls(params: CallQueryParams): CallListResult {
  const page = Math.max(1, Math.trunc(Number(params.page) || 1))
  const limit = clampLimit(params.limit)
  let items = [...mockCallsStore]
  if (params.contact_id) items = items.filter((c) => c.contact_id === params.contact_id)
  if (params.company_id) items = items.filter((c) => c.company_id === params.company_id)
  if (params.deal_id) items = items.filter((c) => c.deal_id === params.deal_id)
  if (params.ticket_id) items = items.filter((c) => c.ticket_id === params.ticket_id)
  const searchTerm = params.q ?? params.search
  if (searchTerm) {
    const q = searchTerm.toLowerCase()
    items = items.filter(
      (c) =>
        (c.title ?? '').toLowerCase().includes(q) ||
        (c.description ?? '').toLowerCase().includes(q) ||
        (c.phone_number ?? '').toLowerCase().includes(q)
    )
  }
  const counts: CallListSummary = {
    all: mockCallsStore.length,
    total: mockCallsStore.length,
    my: mockCallsStore.length,
    recorded: items.filter((c) => Boolean(c.recording_url ?? c.call_recording_url)).length,
    inbound: items.filter((c) => String(c.call_direction).toLowerCase() === 'inbound').length,
    outbound: items.filter((c) => String(c.call_direction).toLowerCase() !== 'inbound').length,
    outgoing: items.filter((c) => String(c.call_direction).toLowerCase() !== 'inbound').length,
    unassigned: items.filter((c) => !c.owner_id).length,
    duplicates: 0,
  }
  return {
    data: items.slice((page - 1) * limit, page * limit),
    error: null,
    meta: {
      page,
      limit,
      total: items.length,
      view_total: items.length,
      workspace_total: mockCallsStore.length,
      counts,
      summary: counts,
    },
  }
}

export const callsService = {
  async getAll(params: CallQueryParams = {}, signal?: AbortSignal): Promise<CallListResult> {
    const page = Math.max(1, Math.trunc(Number(params.page) || 1))
    const limit = clampLimit(params.limit)

    if (isMockMode) {
      return getMockCalls(params)
    }

    const { data, error, status, code } = await api.get<{
      data: CallRecord[]
      meta: CallListMeta
    }>('/calls', callQueryParams(params), { signal })

    if (error) {
      return {
        data: [],
        error: toServiceError(error, status, code),
        meta: defaultMeta(page, limit),
      }
    }

    return {
      data: (data?.data ?? []).map(normalizeCallRecord),
      error: null,
      meta: data?.meta ?? defaultMeta(page, limit),
    }
  },

  async search(request: Record<string, unknown>, signal?: AbortSignal): Promise<CallListResult> {
    if (isMockMode) {
      return getMockCalls({})
    }

    const { data, error, status, code } = await api.post<{
      data: CallRecord[]
      meta: CallListMeta
    }>('/calls/search', request, { signal })

    if (error) {
      return {
        data: [],
        error: toServiceError(error, status, code),
        meta: defaultMeta(),
      }
    }

    return {
      data: (data?.data ?? []).map(normalizeCallRecord),
      error: null,
      meta: data?.meta ?? defaultMeta(),
    }
  },

  async getFilterFields(signal?: AbortSignal): Promise<CallFilterMetadata> {
    if (isMockMode) {
      return {
        fields: [
          { key: 'title', label: 'Title', group: 'Call information', type: 'text', operators: ['contains', 'equals'], available: true, reason: null },
          {
            key: 'call_direction',
            label: 'Direction',
            group: 'Call information',
            type: 'enum',
            operators: ['in', 'not_in'],
            options: [
              { value: 'outbound', label: 'Outbound' },
              { value: 'inbound', label: 'Inbound' },
            ],
            available: true,
            reason: null,
          },
          { key: 'has_recording', label: 'Has recording', group: 'Call information', type: 'boolean', operators: ['is_true', 'is_false'], available: true, reason: null },
          { key: 'call_at', label: 'Call date', group: 'Call information', type: 'date', operators: ['relative', 'between'], available: true, reason: null },
        ],
        date_presets: ['today', 'yesterday', 'this_week', 'last_7_days', 'this_month', 'last_30_days'],
        time_zone: 'UTC',
      }
    }

    const { data, error, status, code } = await api.get<{ data: CallFilterMetadata }>(
      '/calls/filter-fields',
      undefined,
      { signal }
    )
    if (error || !data?.data) {
      throw thrownServiceError(error || 'Failed to load call filter fields', status, code)
    }
    return data.data
  },

  async getById(id: string, _workspaceId?: string, signal?: AbortSignal): Promise<ServiceResponse<CallRecord>> {
    if (isMockMode) {
      const found = mockCallsStore.find((c) => c.id === id) ?? null
      return { data: found, error: found ? null : { message: 'Call not found', status: 404, code: 'call_not_found' } }
    }

    const { data, error, status, code } = await api.get<{ data: CallRecord }>(`/calls/${id}`, undefined, { signal })
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ? normalizeCallRecord(data.data) : null, error: null }
  },

  async create(call: CreateCallInput | Record<string, unknown>, signal?: AbortSignal): Promise<ServiceResponse<CallRecord>> {
    if (isMockMode) {
      const now = new Date().toISOString()
      const raw = call as Record<string, unknown>
      const recordingUrl = (raw.recording_url ?? raw.call_recording_url ?? null) as string | null
      const callAt = String(raw.call_at ?? raw.due_date ?? now)
      const created = normalizeCallRecord({
        id: `call-${Date.now()}`,
        workspace_id: String(raw.workspace_id ?? 'workspace-1'),
        type: 'call',
        title: String(raw.title || 'Outbound Call'),
        description: (raw.description as string | null) ?? null,
        call_direction: (String(raw.call_direction ?? 'outbound').toLowerCase() === 'inbound' ? 'inbound' : 'outbound'),
        call_outcome: (raw.call_outcome as string | null) ?? null,
        duration_seconds: typeof raw.duration_seconds === 'number' ? raw.duration_seconds : null,
        call_duration: (raw.call_duration as string | null) ?? null,
        phone_number: (raw.phone_number as string | null) ?? null,
        recording_url: recordingUrl,
        transcript: (raw.transcript as string | null) ?? null,
        call_at: callAt,
        completed: raw.completed === undefined ? true : Boolean(raw.completed),
        owner_id: (raw.owner_id as string | null) ?? null,
        contact_id: (raw.contact_id as string | null) ?? null,
        company_id: (raw.company_id as string | null) ?? null,
        deal_id: (raw.deal_id as string | null) ?? null,
        ticket_id: (raw.ticket_id as string | null) ?? null,
        created_at: now,
        updated_at: now,
        version: 'v1',
      })
      mockCallsStore = [created, ...mockCallsStore]
      return { data: created, error: null }
    }

    const { data, error, status, code } = await api.post<{ data: CallRecord }>('/calls', call, { signal })
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ? normalizeCallRecord(data.data) : null, error: null }
  },

  async update(
    id: string,
    updates: UpdateCallInput | Record<string, unknown>,
    workspaceIdOrVersion?: string,
    maybeVersion?: string,
    signal?: AbortSignal
  ): Promise<ServiceResponse<CallRecord>> {
    if (isMockMode) {
      const idx = mockCallsStore.findIndex((c) => c.id === id)
      if (idx === -1) {
        return { data: null, error: { message: 'Call not found', status: 404, code: 'call_not_found' } }
      }
      const next = normalizeCallRecord({
        ...mockCallsStore[idx],
        ...(updates as Partial<CallRecord>),
        updated_at: new Date().toISOString(),
      })
      mockCallsStore[idx] = next
      return { data: next, error: null }
    }

    let resolvedVersion = resolveExplicitVersion(workspaceIdOrVersion, maybeVersion)
    if (!resolvedVersion) {
      const current = await this.getById(id, undefined, signal)
      if (current.error) return { data: null, error: current.error }
      resolvedVersion = current.data?.version
    }

    const { data, error, status, code } = await api.patch<{ data: CallRecord }>(`/calls/${id}`, updates, {
      ifMatch: formatIfMatch(resolvedVersion),
      signal,
    })
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ? normalizeCallRecord(data.data) : null, error: null }
  },

  async delete(
    id: string,
    workspaceIdOrVersion?: string,
    maybeVersion?: string,
    signal?: AbortSignal
  ): Promise<{ error: ServiceError | null }> {
    if (isMockMode) {
      mockCallsStore = mockCallsStore.filter((c) => c.id !== id)
      return { error: null }
    }

    let resolvedVersion = resolveExplicitVersion(workspaceIdOrVersion, maybeVersion)
    if (!resolvedVersion) {
      const current = await this.getById(id, undefined, signal)
      if (current.error) return { error: current.error }
      resolvedVersion = current.data?.version
    }

    const { error, status, code } = await api.delete(`/calls/${id}`, {
      ifMatch: formatIfMatch(resolvedVersion),
      signal,
    })
    return { error: toServiceError(error, status, code) }
  },

  async bulk(
    action: CallBulkAction,
    ids: string[],
    options: {
      versions?: Record<string, string>
      fields?: Record<string, unknown>
      ownerId?: string | null
      signal?: AbortSignal
    } = {}
  ): Promise<{ data: CallBulkActionResult | null; error: ServiceError | null }> {
    if (isMockMode) {
      return { data: { succeeded: ids.length, failed: 0, results: [] }, error: null }
    }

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
    if (options.ownerId !== undefined) body.owner_id = options.ownerId

    const { data, error, status, code } = await api.post<{ data: CallBulkActionResult }>(
      '/calls/bulk',
      body,
      { signal: options.signal }
    )
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async exportCsv(
    filters: CallQueryParams,
    options: {
      scope: 'all' | 'filtered' | 'selected'
      columns: string[]
      ids?: string[]
      sortBy?: string
      sortDir?: string
      signal?: AbortSignal
    }
  ): Promise<{ data: CallExportResult | null; error: ServiceError | null }> {
    if (isMockMode) {
      return {
        data: null,
        error: { message: 'Server export is unavailable in mock mode.', code: 'export_mock_unavailable' },
      }
    }

    const query: Record<string, unknown> = {
      ...callQueryParams(filters),
      sort_by: options.sortBy || 'call_at',
      sort_dir: options.sortDir || 'desc',
    }
    for (const listKey of ['owner_ids', 'call_direction', 'call_outcome']) {
      if (typeof query[listKey] === 'string') {
        query[listKey] = (query[listKey] as string).split(',')
      }
    }

    const { data, error, status, code } = await api.post<{ data: CallExportResult }>(
      '/calls/export',
      { scope: options.scope, columns: options.columns, ids: options.ids, query },
      { signal: options.signal }
    )
    return { data: data?.data ?? null, error: toServiceError(error, status, code) }
  },

  async getPropertyHistory(id: string, signal?: AbortSignal): Promise<{ data: CallPropertyChangeItem[]; error: ServiceError | null }> {
    const { data, error, status, code } = await api.get<{ data: CallPropertyChangeItem[] }>(
      `/calls/${id}/property-history`,
      undefined,
      { signal }
    )
    if (error) return { data: [], error: toServiceError(error, status, code) }
    return { data: data?.data ?? [], error: null }
  },

  async getAudit(id: string, signal?: AbortSignal): Promise<{ data: CallAuditItem[]; error: ServiceError | null }> {
    const { data, error, status, code } = await api.get<{ data: CallAuditItem[] }>(
      `/calls/${id}/audit`,
      undefined,
      { signal }
    )
    if (error) return { data: [], error: toServiceError(error, status, code) }
    return { data: data?.data ?? [], error: null }
  },
}
