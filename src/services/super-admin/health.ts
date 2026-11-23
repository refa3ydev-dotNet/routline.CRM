import { api } from '@/lib/api'
import { assertRealMode, unwrapData } from './_client'
import type { UnavailableMetricDto } from './usage'

export interface DatabaseHealthDto {
  status: string
  latency_ms: number
  database_size_bytes: number
  active_connections: number
}

export interface StorageHealthDto {
  status: string
  provider: string
  max_upload_bytes: number
}

export interface ProcessHealthDto {
  uptime_seconds: number
  working_set_bytes: number
  gc_memory_bytes: number
}

export interface QueueHealthDto {
  name: string
  status: string
  pending_count: number
  retrying_count: number
  oldest_pending_age_seconds: number | null
}

export interface PlatformHealthSummaryDto {
  database: DatabaseHealthDto
  storage: StorageHealthDto
  process: ProcessHealthDto
  queues: QueueHealthDto[]
  uptime_30d: UnavailableMetricDto
  response_time_24h: UnavailableMetricDto
  error_logs: UnavailableMetricDto
}

export const superAdminHealthService = {
  async summary(signal?: AbortSignal): Promise<PlatformHealthSummaryDto> {
    assertRealMode()
    const res = await api.get<{ data: PlatformHealthSummaryDto }>('/admin/health/summary', undefined, { signal })
    return unwrapData(res, 'Could not load system health.')
  },
}
