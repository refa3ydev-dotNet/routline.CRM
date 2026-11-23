import { api } from '@/lib/api'
import { toServiceError } from '@/lib/service-error'
import type {
  ActivityFeedFilterMetadata,
  ActivityFeedItem,
  ActivityFeedMeta,
  ActivityFeedType,
} from '@/lib/types/activity-feed'
import type { ServiceListResponse, ServiceResponse } from '@/lib/types/crm'

export interface ActivityFeedListOptions {
  page?: number
  limit?: number
  type?: ActivityFeedType
  q?: string
  workspace_id?: string
  signal?: AbortSignal
}

export interface ActivityFeedListResult extends ServiceListResponse<ActivityFeedItem> {
  meta: ActivityFeedMeta
}

export const activityFeedService = {
  async list({
    page = 1,
    limit = 25,
    type = 'all',
    q,
    signal,
  }: ActivityFeedListOptions = {}): Promise<ActivityFeedListResult> {
    const params: Record<string, string | number> = {
      page,
      limit,
      type,
    }
    const trimmed = q?.trim()
    if (trimmed) {
      params.q = trimmed
    }

    const defaultMeta: ActivityFeedMeta = {
      page,
      limit,
      total: 0,
      time_zone: 'UTC',
    }

    const { data, error, status, code } = await api.get<{
      data: ActivityFeedItem[]
      meta: ActivityFeedMeta
    }>('/activity-feed', params, { signal })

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

  async getFilterFields(signal?: AbortSignal): Promise<ServiceResponse<ActivityFeedFilterMetadata>> {
    const { data, error, status, code } = await api.get<{
      data: ActivityFeedFilterMetadata
    }>('/activity-feed/filter-fields', undefined, { signal })

    if (error) {
      return {
        data: null,
        error: toServiceError(error, status, code),
      }
    }

    return {
      data: data?.data ?? null,
      error: null,
    }
  },
}
