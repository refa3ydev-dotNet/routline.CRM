import { api } from '@/lib/api'

export interface AuditActivityItem {
  id: string
  category: string
  subcategory: string | null
  action: string
  modified_by_name: string | null
  modified_by_email: string | null
  modified_by_avatar: string | null
  assisted_by: string | null
  source: string | null
  source_url: string | null
  date_of_change: string
}

export interface AuditActivityParams {
  tab?: 'login' | 'security'
  category?: string
  subcategory?: string
  action?: string
  modified_by_me?: boolean
  has_assisted_by?: boolean
  date_from: string
  page: number
  page_size: number
}

export const auditActivityService = {
  async list(params: AuditActivityParams): Promise<{ logs: AuditActivityItem[]; total: number }> {
    const query: Record<string, string | number | boolean | null | undefined> = { ...params }
    const { data, error } = await api.get<{ data: { logs: AuditActivityItem[]; total: number } }>('/audit-log/activity', query)
    if (error || !data?.data) throw new Error(error || 'Could not load audit logs.')
    return data.data
  },
}
