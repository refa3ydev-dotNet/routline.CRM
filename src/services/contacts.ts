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

export interface ContactQueryRequest {
  /** System tab key: all, my or unassigned. Saved views are not supported yet. */
  view?: { kind?: 'system'; key?: ContactOwnerScope | 'my' }
  search?: string
  where?: ContactFilterNode | null
  sort?: { field: string; direction?: 'asc' | 'desc' }[]
  page?: { number?: number; size?: number }
  /** IANA zone the server resolves relative date presets in. */
  time_zone?: string
}

export interface ContactSummary {
  duplicate_emails: number
  without_lifecycle_stage: number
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
  async query(request: ContactQueryRequest) {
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
      }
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

  async update(id: string, updates: Partial<Contact>, workspace_id?: string) {
    if (!workspace_id) throw new Error('workspace_id is required')
    const oldRecord = isMockMode ? mockDb.getById('contacts', id) as Contact | null : null
    const { data, error, status, code } = await api.patch<{ data: Contact }>(`/contacts/${id}`, updates)
    if (!error && oldRecord) {
      const newRecord = mockDb.getById('contacts', id) as Contact | null
      if (newRecord) {
        const trackedKeys = getTrackedKeys('contact')
        for (const key of trackedKeys) {
          if (key in updates) {
            const oldVal = (oldRecord as any)[key]
            const newVal = (newRecord as any)[key]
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

  // TODO: add `user` param for audit logging once real backend is connected
  async delete(id: string, workspace_id?: string) {
    if (!workspace_id) throw new Error('workspace_id is required')
    const { error, status, code } = await api.delete(`/contacts/${id}`)
    return { error: toServiceError(error, status, code) }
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
