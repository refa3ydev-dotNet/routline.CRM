import { api } from '@/lib/api'
import { isMockMode } from '@/lib/api-mode'
import { toServiceError } from '@/lib/service-error'
import type { ServiceError, ServiceResponse } from '@/lib/types/crm'

export type ReportSectionKey =
  | 'executive'
  | 'sales'
  | 'customers'
  | 'orders-products'
  | 'support'
  | 'productivity'
  | 'calls-log'

export type ReportPreset =
  | 'this_month'
  | 'last_month'
  | 'this_quarter'
  | 'last_quarter'
  | 'this_year'
  | 'last_year'
  | 'custom'

export type ReportGroupBy = 'auto' | 'day' | 'week' | 'month'

export type ReportUnavailableReason =
  | 'no_observations'
  | 'source_not_implemented'
  | 'history_incomplete'
  | 'permission_denied'
  | 'not_applicable_with_product_filter'

export interface ReportMemberOption {
  id: string
  name: string
  team_id: string | null
}

export interface ReportTeamOption {
  id: string
  name: string
}

export interface ReportPipelineOption {
  id: string
  name: string
  is_default: boolean
}

export interface ReportStageOption {
  id: string
  pipeline_id: string
  code: string
  name: string
  category: 'open' | 'won' | 'lost' | string
  order: number
}

export interface ReportProductOption {
  id: string
  name: string
  currency: string
}

export interface ReportFilterMetadata {
  time_zone: string
  authorization_revision: number
  presets: ReportPreset[]
  group_by_options: ReportGroupBy[]
  allowed_sections: ReportSectionKey[]
  subscribed_resources: string[]
  owners: ReportMemberOption[]
  teams: ReportTeamOption[]
  pipelines: ReportPipelineOption[]
  stages: ReportStageOption[]
  products: ReportProductOption[]
  currencies: string[]
  contact_sources: string[]
  ticket_categories: string[]
  order_statuses: string[]
  ticket_statuses: string[]
  ticket_priorities: string[]
  task_statuses: string[]
  task_priorities: string[]
  call_directions: string[]
  call_outcomes: string[]
}

export interface ReportCurrencyMetric {
  currency: string
  value: number
  previous_value: number
  change_percent: number | null
  trend_direction: 'up' | 'down' | 'flat' | 'neutral'
  current_count: number
  previous_count: number
}

export interface ReportMetric {
  metric_code: string
  status: 'available' | 'unavailable'
  reason: ReportUnavailableReason | string | null
  unit: 'count' | 'currency' | 'percent' | 'hours' | 'seconds' | 'score' | string
  currency: string | null
  value: number | null
  previous_value: number | null
  change_percent: number | null
  trend_direction: 'up' | 'down' | 'flat' | 'neutral'
  missing_count: number
  excluded_count: number
  currency_values?: ReportCurrencyMetric[] | null
}

export interface ReportAppliedFilters {
  owner_ids: string[]
  team_ids: string[]
  pipeline_id: string | null
  stage_ids: string[]
  currencies: string[]
  sources: string[]
  order_statuses: string[]
  product_ids: string[]
  ticket_statuses: string[]
  ticket_priorities: string[]
  ticket_categories: string[]
  task_statuses: string[]
  task_priorities: string[]
  call_directions: string[]
  call_outcomes: string[]
  search: string | null
}

export interface ReportMeta {
  section: ReportSectionKey
  preset: ReportPreset
  from_date: string
  to_date: string
  previous_from_date: string
  previous_to_date: string
  group_by: ReportGroupBy | string
  time_zone: string
  authorization_revision: number
  applied_filters: ReportAppliedFilters
  page?: number | null
  limit?: number | null
  total?: number | null
  total_pages?: number | null
}

export interface ReportTimeBucketCount {
  bucket_key: string
  bucket_start: string
  current_count: number
  previous_count: number
}

export interface ReportTimeBucketMoney {
  bucket_key: string
  bucket_start: string
  currencies: ReportCurrencyMetric[]
  current_count: number
  previous_count: number
}

export interface ReportExecutivePeriodItem {
  metric_code: string
  unit: string
  status: 'available' | 'unavailable'
  reason: string | null
  current_value: number | null
  previous_value: number | null
  change_percent: number | null
  trend_direction: 'up' | 'down' | 'flat' | 'neutral'
  currency_values?: ReportCurrencyMetric[] | null
}

export interface ReportExecutiveData {
  meta: ReportMeta
  kpis: ReportMetric[]
  performance_trend: ReportTimeBucketMoney[]
  period_comparison: ReportExecutivePeriodItem[]
}

export interface ReportPipelineStagePoint {
  stage_id: string
  stage_code: string
  stage_name: string
  category: string
  order: number
  count: number
  currencies: ReportCurrencyMetric[]
}

export interface ReportWinLossItem {
  outcome: 'won' | 'lost' | 'open' | string
  count: number
}

export interface ReportSalesRepItem {
  member_id: string | null
  name: string
  is_other_bucket: boolean
  won_deals: number
  total_deals: number
  won_currencies: ReportCurrencyMetric[]
}

export interface ReportRevenueForecastPoint {
  month_key: string
  month_start: string
  is_forecast: boolean
  actual_currencies: ReportCurrencyMetric[]
  forecast_currencies: ReportCurrencyMetric[]
}

export interface ReportSalesData {
  meta: ReportMeta
  kpis: ReportMetric[]
  pipeline_overview: ReportPipelineStagePoint[]
  win_loss: ReportWinLossItem[]
  sales_by_rep: ReportSalesRepItem[]
  revenue_forecast: ReportRevenueForecastPoint[]
  sales_trends: ReportTimeBucketMoney[]
}

export interface ReportLeadSourcePoint {
  source: string
  count: number
  is_other_bucket: boolean
}

export interface ReportTopAccountItem {
  company_id: string
  company_name: string
  contacts_count: number
  won_deals_count: number
  orders_count: number
  deals_revenue: ReportCurrencyMetric[]
  orders_revenue: ReportCurrencyMetric[]
  deals_revenue_available: boolean
  deals_revenue_reason: string | null
  orders_revenue_available: boolean
  orders_revenue_reason: string | null
}

export interface ReportCustomersData {
  meta: ReportMeta
  kpis: ReportMetric[]
  new_customers_trend_available: boolean
  new_customers_trend_reason: string | null
  new_customers_trend: ReportTimeBucketCount[]
  lead_source_breakdown: ReportLeadSourcePoint[]
  top_accounts: ReportTopAccountItem[]
}

export interface ReportTopProductItem {
  product_id: string | null
  product_name: string
  currency: string
  units_sold: number
  line_revenue: number
  orders_count: number
  is_other_bucket: boolean
}

export interface ReportOrdersProductsData {
  meta: ReportMeta
  kpis: ReportMetric[]
  top_products_available: boolean
  top_products_reason: string | null
  top_products: ReportTopProductItem[]
  order_trends: ReportTimeBucketMoney[]
}

export interface ReportCategoryCount {
  key: string
  count: number
  is_other_bucket: boolean
}

export interface ReportSupportTrendPoint {
  bucket_key: string
  bucket_start: string
  opened_count: number
  resolved_count: number
}

export interface ReportSupportData {
  meta: ReportMeta
  kpis: ReportMetric[]
  ticket_volume_trend: ReportSupportTrendPoint[]
  by_category: ReportCategoryCount[]
  by_priority: ReportCategoryCount[]
  by_status: ReportCategoryCount[]
}

export interface ReportTaskTrendPoint {
  bucket_key: string
  bucket_start: string
  created_count: number
  completed_count: number
}

export interface ReportTeamActivityItem {
  member_id: string
  name: string
  calls_count: number | null
  notes_count: number | null
  tasks_completed_count: number | null
  deals_created_count: number | null
  tickets_resolved_count: number | null
}

export interface ReportTeamActivitySources {
  calls: boolean
  notes: boolean
  tasks: boolean
  deals: boolean
  tickets: boolean
}

export interface ReportProductivityData {
  meta: ReportMeta
  kpis: ReportMetric[]
  task_trend_available: boolean
  task_trend_reason: string | null
  task_completion_trend: ReportTaskTrendPoint[]
  team_activity: ReportTeamActivityItem[]
  team_activity_sources: ReportTeamActivitySources
}

export interface ReportCallLogRow {
  id: string
  title: string
  lead_name: string | null
  phone_number: string | null
  owner_member_id: string | null
  owner_name: string
  call_direction: string
  call_outcome: string | null
  duration_seconds: number | null
  call_at: string
}

export interface ReportCallsLogTrendPoint {
  bucket_key: string
  bucket_start: string
  inbound_count: number
  outbound_count: number
  connected_count: number
  missed_count: number
}

export interface ReportCallsLogData {
  meta: ReportMeta
  kpis: ReportMetric[]
  calls_over_time: ReportCallsLogTrendPoint[]
  by_direction: ReportCategoryCount[]
  by_outcome: ReportCategoryCount[]
  rows: ReportCallLogRow[]
}

export type ReportSectionPayloadMap = {
  executive: ReportExecutiveData
  sales: ReportSalesData
  customers: ReportCustomersData
  'orders-products': ReportOrdersProductsData
  support: ReportSupportData
  productivity: ReportProductivityData
  'calls-log': ReportCallsLogData
}

export interface ReportQueryParams {
  preset?: ReportPreset
  fromDate?: string
  toDate?: string
  groupBy?: ReportGroupBy
  ownerIds?: string[]
  teamIds?: string[]
  pipelineId?: string | null
  stageIds?: string[]
  currencies?: string[]
  sources?: string[]
  orderStatuses?: string[]
  productIds?: string[]
  ticketStatuses?: string[]
  ticketPriorities?: string[]
  ticketCategories?: string[]
  taskStatuses?: string[]
  taskPriorities?: string[]
  callDirections?: string[]
  callOutcomes?: string[]
  q?: string
  page?: number
  limit?: number
  sortBy?: string
  sortDir?: 'asc' | 'desc'
}

export interface ReportExportResult {
  filename: string
  csv: string
  row_count: number
  section: ReportSectionKey
}

function buildQueryString(params: ReportQueryParams): string {
  const search = new URLSearchParams()
  const addList = (key: string, values?: string[]) => {
    if (!values?.length) return
    for (const v of values) search.append(key, v)
  }

  if (params.preset) search.set('preset', params.preset)
  if (params.preset === 'custom') {
    if (params.fromDate) search.set('from_date', params.fromDate)
    if (params.toDate) search.set('to_date', params.toDate)
  }
  if (params.groupBy) search.set('group_by', params.groupBy)
  addList('owner_ids', params.ownerIds)
  addList('team_ids', params.teamIds)
  if (params.pipelineId) search.set('pipeline_id', params.pipelineId)
  addList('stage_ids', params.stageIds)
  addList('currencies', params.currencies)
  addList('sources', params.sources)
  addList('order_statuses', params.orderStatuses)
  addList('product_ids', params.productIds)
  addList('ticket_statuses', params.ticketStatuses)
  addList('ticket_priorities', params.ticketPriorities)
  addList('ticket_categories', params.ticketCategories)
  addList('task_statuses', params.taskStatuses)
  addList('task_priorities', params.taskPriorities)
  addList('call_directions', params.callDirections)
  addList('call_outcomes', params.callOutcomes)
  const q = params.q?.trim()
  if (q) search.set('q', q)
  if (params.page !== undefined) search.set('page', String(params.page))
  if (params.limit !== undefined) search.set('limit', String(params.limit))
  if (params.sortBy) search.set('sort_by', params.sortBy)
  if (params.sortDir) search.set('sort_dir', params.sortDir)

  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

function buildExportBody(params: ReportQueryParams, locale: string) {
  return {
    preset: params.preset ?? 'this_month',
    from_date: params.preset === 'custom' ? params.fromDate : undefined,
    to_date: params.preset === 'custom' ? params.toDate : undefined,
    group_by: params.groupBy,
    owner_ids: params.ownerIds,
    team_ids: params.teamIds,
    pipeline_id: params.pipelineId ?? undefined,
    stage_ids: params.stageIds,
    currencies: params.currencies,
    sources: params.sources,
    order_statuses: params.orderStatuses,
    product_ids: params.productIds,
    ticket_statuses: params.ticketStatuses,
    ticket_priorities: params.ticketPriorities,
    ticket_categories: params.ticketCategories,
    task_statuses: params.taskStatuses,
    task_priorities: params.taskPriorities,
    call_directions: params.callDirections,
    call_outcomes: params.callOutcomes,
    search: params.q?.trim() || undefined,
    sort_by: params.sortBy || 'call_at',
    sort_dir: params.sortDir || 'desc',
    locale,
  }
}

export const reportsService = {
  async getFilterFields(
    section?: ReportSectionKey,
    signal?: AbortSignal
  ): Promise<ServiceResponse<ReportFilterMetadata>> {
    if (isMockMode) {
      return {
        data: null,
        error: { message: 'Reports filter fields require real API mode.', code: 'mock_unavailable' },
      }
    }
    const query = section ? { section } : undefined
    const { data, error, status, code } = await api.get<{ data: ReportFilterMetadata }>(
      '/reports/filter-fields',
      query,
      { signal }
    )
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async getSection<K extends ReportSectionKey>(
    section: K,
    params: ReportQueryParams = {},
    signal?: AbortSignal
  ): Promise<ServiceResponse<ReportSectionPayloadMap[K]>> {
    if (isMockMode) {
      return {
        data: null,
        error: { message: 'Server reports are unavailable in mock mode.', code: 'mock_unavailable' },
      }
    }
    const { data, error, status, code } = await api.get<{ data: ReportSectionPayloadMap[K] }>(
      `/reports/${section}${buildQueryString(params)}`,
      undefined,
      { signal }
    )
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async exportCsv(
    section: ReportSectionKey,
    params: ReportQueryParams = {},
    locale = 'en',
    signal?: AbortSignal
  ): Promise<{ data: ReportExportResult | null; error: ServiceError | null }> {
    if (isMockMode) {
      return {
        data: null,
        error: { message: 'Server export is unavailable in mock mode.', code: 'export_mock_unavailable' },
      }
    }
    const { data, error, status, code } = await api.post<{ data: ReportExportResult }>(
      `/reports/${section}/export`,
      buildExportBody(params, locale),
      { signal }
    )
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },
}
