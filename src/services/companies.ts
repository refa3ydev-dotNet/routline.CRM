import { api } from '@/lib/api'
import { mockDb } from '@/mock/database'
import { Company, PaginationMeta, ServiceResponse } from '@/lib/types/crm'
import { propertyHistoryService, getTrackedKeys } from './propertyHistory'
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

export const companiesService = {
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

    const params: Record<string, string | number | boolean> = {
      page,
      limit,
      sort_by: sortBy,
      sort_dir: sortDir,
    }
    if (search) params.q = search
    if (baseView !== 'all') params.base_view = baseView
    const ownerParam = joinValues(ownerIds)
    if (ownerParam) params.owner_ids = ownerParam
    if (ownerUnassigned) params.owner_unassigned = true
    const stageParam = joinValues(lifecycleStages)
    if (stageParam) params.lifecycle_stages = stageParam
    if (stageUnassigned) params.stage_unassigned = true
    // One document for every condition the catalog supports; the server validates it and rejects
    // anything unknown instead of dropping it.
    if (filter) params.filter = JSON.stringify(filter)
    if (summary && summary !== 'all') params.summary = summary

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

  async create(company: Partial<Company>) {
    const { data, error, status, code } = await api.post<{ data: Company }>('/companies', company)
    if (error) return { data: null, error: toServiceError(error, status, code) } as ServiceResponse<Company>
    return { data: data?.data ?? null, error: null } as ServiceResponse<Company>
  },

  async update(id: string, updates: Partial<Company>, workspace_id?: string) {
    if (!workspace_id) throw new Error('workspace_id is required')
    const oldRecord = isMockMode ? mockDb.getById('companies', id) as Company | null : null
    const { data, error, status, code } = await api.patch<{ data: Company }>(`/companies/${id}`, updates)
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
    if (error) return { data: null, error: toServiceError(error, status, code) } as ServiceResponse<Company>
    return { data: data?.data ?? null, error: null } as ServiceResponse<Company>
  },

  async delete(id: string, workspace_id?: string) {
    if (!workspace_id) throw new Error('workspace_id is required')
    const { error, status, code } = await api.delete(`/companies/${id}`)
    return { error: toServiceError(error, status, code) }
  }
}
