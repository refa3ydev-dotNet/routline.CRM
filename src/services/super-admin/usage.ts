import { api } from '@/lib/api'
import { assertRealMode, unwrapData } from './_client'

export interface UnavailableMetricDto {
  status: 'unavailable'
  reason: string
}

export interface UsageGrowthPointDto {
  month: string
  new_tenants: number
  total_active_users: number
}

export interface ModuleAdoptionDto {
  module: string
  adopted_tenants: number
  total_tenants: number
  total_records: number
}

export interface TenantUsageSnapshotDto {
  tenant_id: string
  tenant_name: string
  status: string
  active_users: number
  record_count: number
  storage_bytes: number
}

export interface PlatformUsageSummaryDto {
  total_tenants: number
  active_tenant_count: number
  churned_count: number
  total_active_users: number
  avg_users_per_tenant: number
  churn_rate_percent: number
  growth: UsageGrowthPointDto[]
  module_adoption: ModuleAdoptionDto[]
  top_tenants: TenantUsageSnapshotDto[]
  api_calls: UnavailableMetricDto
  messages_sent: UnavailableMetricDto
}

export const superAdminUsageService = {
  async summary(signal?: AbortSignal): Promise<PlatformUsageSummaryDto> {
    assertRealMode()
    const res = await api.get<{ data: PlatformUsageSummaryDto }>('/admin/usage/summary', undefined, { signal })
    return unwrapData(res, 'Could not load usage analytics.')
  },
}
