import { api } from '@/lib/api'
import { isMockMode } from '@/lib/api-mode'
import { toServiceError, thrownServiceError } from '@/lib/service-error'
import type {
  Note,
  NoteListMeta,
  NoteScopeCounts,
  ServiceError,
  ServiceResponse,
} from '@/lib/types/crm'

export type NoteBulkAction = 'update' | 'delete' | 'assign'

export interface NoteFilterFieldMeta {
  key: string
  label: string
  group: string
  type: string
  operators: string[]
  options?: { value: string; label: string }[]
  available: boolean
  reason?: string | null
}

export interface NoteFilterMetadata {
  fields: NoteFilterFieldMeta[]
  date_presets: string[]
  time_zone: string
}

export interface NoteFilters {
  page?: number
  limit?: number
  q?: string
  sort_by?: 'created_at' | 'updated_at' | 'title' | 'owner' | string
  sort_dir?: 'asc' | 'desc'
  base_view?: 'all' | 'my' | 'linked' | 'unlinked' | 'duplicates' | string
  owner_ids?: string[]
  owner_unassigned?: boolean
  linked?: boolean | null
  created_from?: string
  created_to?: string
  contact_id?: string
  company_id?: string
  deal_id?: string
  ticket_id?: string
  workspace_id?: string
  summary?: 'linked' | 'unlinked' | 'duplicates' | string | null
}

export interface NoteListResult {
  data: Note[]
  error: ServiceError | null
  meta: NoteListMeta
}

export interface NoteBulkResult {
  succeeded: number
  failed: number
  results: Array<{ id: string; ok: boolean; code: string | null }>
}

export interface NoteExportResult {
  file_name: string
  csv: string
  count: number
}

export interface NotePropertyChangeItem {
  id: string
  property_key: string
  old_value: string | null
  new_value: string | null
  changed_at: string
  actor_member_id: string
  actor_name: string
}

export interface NoteAuditItem {
  id: string
  action: string
  actor_name: string
  occurred_at: string
  summary?: string | null
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

let mockNotesStore: Note[] = []

function defaultCounts(): NoteScopeCounts {
  return { all: 0, my: 0, linked: 0, unlinked: 0, duplicates: 0 }
}

function defaultMeta(page = 1, limit = 25): NoteListMeta {
  return {
    page,
    limit,
    total: 0,
    view_total: 0,
    workspace_total: 0,
    counts: defaultCounts(),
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

function noteQueryParams(params: NoteFilters): Record<string, string | number | boolean | undefined> {
  const page = Math.max(1, Math.trunc(Number(params.page) || 1))
  const limit = clampLimit(params.limit)
  return {
    page,
    limit,
    q: params.q || undefined,
    sort_by: params.sort_by || undefined,
    sort_dir: params.sort_dir || undefined,
    base_view: params.base_view || undefined,
    owner_ids: params.owner_ids?.length ? params.owner_ids.join(',') : undefined,
    owner_unassigned: params.owner_unassigned ? true : undefined,
    linked: typeof params.linked === 'boolean' ? params.linked : undefined,
    created_from: params.created_from || undefined,
    created_to: params.created_to || undefined,
    contact_id: params.contact_id || undefined,
    company_id: params.company_id || undefined,
    deal_id: params.deal_id || undefined,
    summary: params.summary || undefined,
  }
}

function getMockNotes(params: NoteFilters): NoteListResult {
  const page = Math.max(1, Math.trunc(Number(params.page) || 1))
  const limit = clampLimit(params.limit)
  let items = [...mockNotesStore]
  if (params.contact_id) items = items.filter((n) => n.contact_id === params.contact_id)
  if (params.company_id) items = items.filter((n) => n.company_id === params.company_id)
  if (params.deal_id) items = items.filter((n) => n.deal_id === params.deal_id)
  if (params.ticket_id) items = items.filter((n) => n.ticket_id === params.ticket_id)
  if (params.q) {
    const q = params.q.toLowerCase()
    items = items.filter(
      (n) =>
        (n.title ?? '').toLowerCase().includes(q) ||
        (n.plain_text ?? n.content ?? '').toLowerCase().includes(q)
    )
  }
  const linked = items.filter((n) => Boolean(n.contact_id || n.company_id || n.deal_id)).length
  const unlinked = items.length - linked
  return {
    data: items.slice((page - 1) * limit, page * limit),
    error: null,
    meta: {
      page,
      limit,
      total: items.length,
      view_total: items.length,
      workspace_total: mockNotesStore.length,
      counts: { all: mockNotesStore.length, my: mockNotesStore.length, linked, unlinked, duplicates: 0 },
    },
  }
}

export const notesService = {
  async getAll(params: NoteFilters = {}, signal?: AbortSignal): Promise<NoteListResult> {
    const page = Math.max(1, Math.trunc(Number(params.page) || 1))
    const limit = clampLimit(params.limit)

    if (isMockMode) {
      return getMockNotes(params)
    }

    // Notes in the backend CRM domain link to contacts, companies, and deals (not tickets).
    if (params.ticket_id) {
      return { data: [], error: null, meta: defaultMeta(page, limit) }
    }

    const { data, error, status, code } = await api.get<{
      data: Note[]
      meta: NoteListMeta
    }>('/notes', noteQueryParams(params), { signal })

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

  async advancedSearch(request: Record<string, unknown>, signal?: AbortSignal): Promise<NoteListResult> {
    if (isMockMode) {
      return getMockNotes({})
    }

    const { data, error, status, code } = await api.post<{
      data: Note[]
      meta: NoteListMeta
    }>('/notes/search', request, { signal })

    if (error) {
      return {
        data: [],
        error: toServiceError(error, status, code),
        meta: defaultMeta(),
      }
    }

    return {
      data: data?.data ?? [],
      error: null,
      meta: data?.meta ?? defaultMeta(),
    }
  },

  async getFilterFields(signal?: AbortSignal): Promise<NoteFilterMetadata> {
    if (isMockMode) {
      return {
        fields: [
          { key: 'title', label: 'Title', group: 'Note Details', type: 'text', operators: ['contains', 'eq'], available: true, reason: null },
          { key: 'plain_text', label: 'Content', group: 'Note Details', type: 'text', operators: ['contains'], available: true, reason: null },
          { key: 'linked', label: 'Linked', group: 'Relationships', type: 'boolean', operators: ['eq'], available: true, reason: null },
          { key: 'owner_id', label: 'Owner', group: 'Ownership', type: 'user', operators: ['in', 'is_empty'], available: true, reason: null },
          { key: 'created_at', label: 'Create date', group: 'Dates', type: 'date', operators: ['preset', 'between'], available: true, reason: null },
        ],
        date_presets: ['today', 'yesterday', 'this_week', 'last_7_days', 'this_month', 'last_30_days'],
        time_zone: 'UTC',
      }
    }

    const { data, error, status, code } = await api.get<{ data: NoteFilterMetadata }>(
      '/notes/filter-fields',
      undefined,
      { signal }
    )
    if (error || !data?.data) {
      throw thrownServiceError(error || 'Failed to load note filter fields', status, code)
    }
    return data.data
  },

  async getById(id: string, _workspaceId?: string, signal?: AbortSignal): Promise<ServiceResponse<Note>> {
    if (isMockMode) {
      const found = mockNotesStore.find((n) => n.id === id) ?? null
      return { data: found, error: found ? null : { message: 'Note not found', status: 404, code: 'note_not_found' } }
    }

    const { data, error, status, code } = await api.get<{ data: Note }>(`/notes/${id}`, undefined, { signal })
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async create(note: Record<string, unknown>, signal?: AbortSignal): Promise<ServiceResponse<Note>> {
    if (isMockMode) {
      const now = new Date().toISOString()
      const created: Note = {
        id: `note-${Date.now()}`,
        title: String(note.title || 'Note'),
        content: String(note.content ?? note.description ?? ''),
        plain_text: String(note.content ?? note.description ?? '').replace(/<[^>]*>/g, '').trim(),
        contact_id: (note.contact_id as string | null) ?? null,
        company_id: (note.company_id as string | null) ?? null,
        deal_id: (note.deal_id as string | null) ?? null,
        owner_id: (note.owner_id as string | null) ?? null,
        created_at: now,
        updated_at: now,
        version: 'v1',
      }
      mockNotesStore = [created, ...mockNotesStore]
      return { data: created, error: null }
    }

    const { data, error, status, code } = await api.post<{ data: Note }>('/notes', note, { signal })
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async update(
    id: string,
    updates: Record<string, unknown>,
    workspaceIdOrVersion?: string,
    maybeVersion?: string,
    signal?: AbortSignal
  ): Promise<ServiceResponse<Note>> {
    if (isMockMode) {
      const idx = mockNotesStore.findIndex((n) => n.id === id)
      if (idx === -1) {
        return { data: null, error: { message: 'Note not found', status: 404, code: 'note_not_found' } }
      }
      const next: Note = {
        ...mockNotesStore[idx],
        ...updates,
        updated_at: new Date().toISOString(),
      }
      mockNotesStore[idx] = next
      return { data: next, error: null }
    }

    let resolvedVersion = resolveExplicitVersion(workspaceIdOrVersion, maybeVersion)
    if (!resolvedVersion) {
      const current = await this.getById(id, undefined, signal)
      if (current.error) return { data: null, error: current.error }
      resolvedVersion = current.data?.version
    }

    const { data, error, status, code } = await api.patch<{ data: Note }>(`/notes/${id}`, updates, {
      ifMatch: formatIfMatch(resolvedVersion),
      signal,
    })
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
      mockNotesStore = mockNotesStore.filter((n) => n.id !== id)
      return { error: null }
    }

    let resolvedVersion = resolveExplicitVersion(workspaceIdOrVersion, maybeVersion)
    if (!resolvedVersion) {
      const current = await this.getById(id, undefined, signal)
      if (current.error) return { error: current.error }
      resolvedVersion = current.data?.version
    }

    const { error, status, code } = await api.delete(`/notes/${id}`, {
      ifMatch: formatIfMatch(resolvedVersion),
      signal,
    })
    return { error: toServiceError(error, status, code) }
  },

  async bulk(
    action: NoteBulkAction,
    ids: string[],
    options: {
      versions?: Record<string, string>
      fields?: Record<string, unknown>
      ownerId?: string | null
      signal?: AbortSignal
    } = {}
  ): Promise<{ data: NoteBulkResult | null; error: ServiceError | null }> {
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

    const { data, error, status, code } = await api.post<{ data: NoteBulkResult }>(
      '/notes/bulk',
      body,
      { signal: options.signal }
    )
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async export(
    filters: NoteFilters,
    options: {
      scope: 'all' | 'filtered' | 'selected'
      columns: string[]
      ids?: string[]
      sortBy?: string
      sortDir?: string
      signal?: AbortSignal
    }
  ): Promise<{ data: NoteExportResult | null; error: ServiceError | null }> {
    if (isMockMode) {
      return {
        data: null,
        error: { message: 'Server export is unavailable in mock mode.', code: 'export_mock_unavailable' },
      }
    }

    const query: Record<string, unknown> = {
      ...noteQueryParams(filters),
      sort_by: options.sortBy || 'created_at',
      sort_dir: options.sortDir || 'desc',
    }
    if (typeof query.owner_ids === 'string') {
      query.owner_ids = (query.owner_ids as string).split(',')
    }

    const { data, error, status, code } = await api.post<{ data: NoteExportResult }>(
      '/notes/export',
      { scope: options.scope, columns: options.columns, ids: options.ids, query },
      { signal: options.signal }
    )
    return { data: data?.data ?? null, error: toServiceError(error, status, code) }
  },

  async getPropertyHistory(id: string, signal?: AbortSignal): Promise<{ data: NotePropertyChangeItem[]; error: ServiceError | null }> {
    const { data, error, status, code } = await api.get<{ data: NotePropertyChangeItem[] }>(
      `/notes/${id}/property-history`,
      undefined,
      { signal }
    )
    if (error) return { data: [], error: toServiceError(error, status, code) }
    return { data: data?.data ?? [], error: null }
  },

  async getAudit(id: string, signal?: AbortSignal): Promise<{ data: NoteAuditItem[]; error: ServiceError | null }> {
    const { data, error, status, code } = await api.get<{ data: NoteAuditItem[] }>(
      `/notes/${id}/audit`,
      undefined,
      { signal }
    )
    if (error) return { data: [], error: toServiceError(error, status, code) }
    return { data: data?.data ?? [], error: null }
  },
}
