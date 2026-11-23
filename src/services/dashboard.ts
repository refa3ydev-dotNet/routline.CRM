import { api } from '@/lib/api'
import { toServiceError } from '@/lib/service-error'
import type { ServiceError, ServiceResponse } from '@/lib/types/crm'

export type DashboardPeriod =
  | 'all_time'
  | 'today'
  | 'yesterday'
  | 'last_7'
  | 'last_30'
  | 'this_month'
  | 'last_month'
  | 'custom'

export type DashboardChartName = 'pipeline' | 'task-types' | 'ticket-statuses'

export type DashboardSectionState = 'ready' | 'forbidden'

export interface DashboardPeriodRange {
  preset: DashboardPeriod
  from_date: string | null
  to_date: string | null
  previous_from_date: string | null
  previous_to_date: string | null
}

export interface DashboardMeta {
  generated_at: string
  time_zone: string
  range: DashboardPeriodRange
  authorization_revision: number
  subscribed_resources: string[]
}

export interface DashboardTrend {
  current: number
  previous: number
  percent: number | null
  direction: 'up' | 'down' | 'flat' | 'new'
}

export interface DashboardStageCount {
  stage_id: string
  pipeline_id: string
  pipeline_name: string
  code: string
  name: string
  category: string
  order: number
  count: number
}

export interface DashboardCodeCount {
  key: string
  count: number
}

export interface DashboardContactsCard {
  state: DashboardSectionState
  total: number | null
  duplicated_numbers: number | null
  new_in_period: number | null
  trend: DashboardTrend | null
}

export interface DashboardCompaniesCard {
  state: DashboardSectionState
  total: number | null
}

export interface DashboardDealsCard {
  state: DashboardSectionState
  total: number | null
  trend: DashboardTrend | null
  stages: DashboardStageCount[]
}

export interface DashboardTasksCard {
  state: DashboardSectionState
  total_open: number | null
  overdue: number | null
  due_today: number | null
  upcoming: number | null
  completed: number | null
  trend: DashboardTrend | null
}

export interface DashboardTicketsCard {
  state: DashboardSectionState
  total: number | null
  trend: DashboardTrend | null
  statuses: DashboardCodeCount[]
}

export interface DashboardCallsCard {
  state: DashboardSectionState
  total: number | null
  trend: DashboardTrend | null
  directions: DashboardCodeCount[]
  outcomes: DashboardCodeCount[]
}

export interface DashboardCards {
  contacts: DashboardContactsCard
  companies: DashboardCompaniesCard
  deals: DashboardDealsCard
  tasks: DashboardTasksCard
  tickets: DashboardTicketsCard
  calls: DashboardCallsCard
}

export interface DashboardPipelineChartSection {
  state: DashboardSectionState
  range: DashboardPeriodRange
  active_total: number | null
  active_stages: DashboardStageCount[]
  closed_won_stages: DashboardStageCount[]
  closed_lost_stages: DashboardStageCount[]
  closed_won_total: number | null
  closed_lost_total: number | null
}

export interface DashboardCodeSliceChartSection {
  state: DashboardSectionState
  range: DashboardPeriodRange
  total: number | null
  slices: DashboardCodeCount[]
}

export interface DashboardCharts {
  pipeline: DashboardPipelineChartSection
  task_types: DashboardCodeSliceChartSection
  ticket_statuses: DashboardCodeSliceChartSection
}

export interface DashboardTaskContact {
  id: string
  name: string
  phone: string | null
}

export interface DashboardTaskStage {
  code: string
  name: string
  source: 'deal_stage' | 'lead_status'
}

export interface DashboardOverdueTaskItem {
  id: string
  version: string
  title: string
  task_type: string
  priority: string
  due_date: string | null
  due_at: string | null
  days_overdue: number
  owner_id: string | null
  can_edit: boolean
  contact: DashboardTaskContact | null
  stage: DashboardTaskStage | null
}

export interface DashboardOverdueSection {
  state: DashboardSectionState
  total: number | null
  page: number | null
  limit: number | null
  chips: DashboardCodeCount[]
  items: DashboardOverdueTaskItem[]
}

export interface DashboardRecentTaskItem {
  id: string
  version: string
  title: string
  task_type: string
  priority: string
  due_date: string | null
  due_at: string | null
  completed: boolean
  bucket: 'overdue' | 'due_today' | 'upcoming' | 'completed'
  days_overdue: number
  owner_id: string | null
  can_edit: boolean
  contact: DashboardTaskContact | null
}

export interface DashboardRecentTasksCounts {
  all: number
  open: number
  completed: number
}

export interface DashboardRecentTasksSection {
  state: DashboardSectionState
  total: number | null
  page: number | null
  limit: number | null
  counts: DashboardRecentTasksCounts | null
  items: DashboardRecentTaskItem[]
}

export interface DashboardOverview {
  meta: DashboardMeta
  cards: DashboardCards
  charts: DashboardCharts
  overdue: DashboardOverdueSection
  recent_tasks: DashboardRecentTasksSection
}

export interface DashboardChartResult {
  chart: DashboardChartName
  generated_at: string
  time_zone: string
  range: DashboardPeriodRange
  authorization_revision: number
  pipeline: DashboardPipelineChartSection | null
  chart_slices: DashboardCodeSliceChartSection | null
}

export interface DashboardTasksResult {
  kind: 'overdue' | 'recent'
  generated_at: string
  time_zone: string
  authorization_revision: number
  overdue: DashboardOverdueSection | null
  recent_tasks: DashboardRecentTasksSection | null
}

export interface DashboardPeriodQuery {
  preset?: DashboardPeriod
  from_date?: string
  to_date?: string
  signal?: AbortSignal
}

export interface DashboardTasksQuery {
  kind: 'overdue' | 'recent'
  task_type?: string
  status?: 'all' | 'open' | 'completed'
  page?: number
  limit?: number
  signal?: AbortSignal
}

export interface DashboardServiceResult<T> {
  data: T | null
  error: ServiceError | null
}

export const dashboardService = {
  async getOverview(
    workspaceId: string,
    options?: DashboardPeriodQuery
  ): Promise<DashboardServiceResult<DashboardOverview>> {
    if (!workspaceId) throw new Error('workspaceId is required')

    const params: Record<string, string> = {
      preset: options?.preset ?? 'all_time',
    }
    if (options?.from_date) params.from_date = options.from_date
    if (options?.to_date) params.to_date = options.to_date

    const { data, error, status, code } = await api.get<{ data: DashboardOverview }>(
      '/dashboard/overview',
      params,
      { signal: options?.signal }
    )
    if (error) {
      return { data: null, error: toServiceError(error, status, code) }
    }
    return { data: data?.data ?? null, error: null }
  },

  async getChart(
    workspaceId: string,
    chart: DashboardChartName,
    options?: DashboardPeriodQuery
  ): Promise<DashboardServiceResult<DashboardChartResult>> {
    if (!workspaceId) throw new Error('workspaceId is required')

    const params: Record<string, string> = {
      preset: options?.preset ?? 'all_time',
    }
    if (options?.from_date) params.from_date = options.from_date
    if (options?.to_date) params.to_date = options.to_date

    const { data, error, status, code } = await api.get<{ data: DashboardChartResult }>(
      `/dashboard/charts/${chart}`,
      params,
      { signal: options?.signal }
    )
    if (error) {
      return { data: null, error: toServiceError(error, status, code) }
    }
    return { data: data?.data ?? null, error: null }
  },

  async getTasks(
    workspaceId: string,
    options: DashboardTasksQuery
  ): Promise<DashboardServiceResult<DashboardTasksResult>> {
    if (!workspaceId) throw new Error('workspaceId is required')

    const params: Record<string, string | number> = {
      kind: options.kind,
      page: options.page ?? 1,
      limit: options.limit ?? 8,
    }
    if (options.task_type && options.task_type !== '__all__') {
      params.task_type = options.task_type
    }
    if (options.status) {
      params.status = options.status
    }

    const { data, error, status, code } = await api.get<{ data: DashboardTasksResult }>(
      '/dashboard/tasks',
      params,
      { signal: options.signal }
    )
    if (error) {
      return { data: null, error: toServiceError(error, status, code) }
    }
    return { data: data?.data ?? null, error: null }
  },

  async getRecentActivity(workspaceId: string) {
    if (!workspaceId) throw new Error('workspaceId is required')

    const { data, error } = await api.get('/dashboard/recent-activity')
    if (error) return { data: null, error: { message: error } } as ServiceResponse<unknown>
    return { data, error: null } as ServiceResponse<unknown>
  },
}
