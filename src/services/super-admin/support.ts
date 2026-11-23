import { api } from '@/lib/api'
import {
  assertRealMode,
  requireIfMatch,
  unwrapData,
  unwrapPage,
  type PlatformPageResult,
} from './_client'

export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed'
export type SupportTicketPriority = 'low' | 'medium' | 'high' | 'urgent'
export type BroadcastAudience = 'all_tenants' | 'active_only' | 'trial_only'

export interface PlatformSupportTicketDto {
  id: string
  ticket_number: string
  workspace_id: string
  tenant_name: string
  requester_user_id: string | null
  requester_email: string | null
  assigned_admin_user_id: string | null
  assigned_admin_name: string | null
  subject: string
  description: string
  status: SupportTicketStatus
  priority: SupportTicketPriority
  created_at: string
  updated_at: string
  resolved_at: string | null
  version: string
}

export interface PlatformSupportTicketListParams {
  q?: string
  status?: string
  priority?: string
  workspace_id?: string
  page?: number
  limit?: number
}

export interface CreatePlatformSupportTicketInput {
  workspace_id: string
  subject: string
  description: string
  priority?: SupportTicketPriority
  requester_user_id?: string | null
  assigned_admin_user_id?: string | null
}

export interface UpdatePlatformSupportTicketInput {
  status?: SupportTicketStatus
  priority?: SupportTicketPriority
  assigned_admin_user_id?: string | null
  clear_assignee?: boolean
}

export interface PlatformBroadcastDto {
  id: string
  title: string
  message: string
  audience: BroadcastAudience
  recipient_count: number
  sent_by_user_id: string
  sent_by_name: string
  sent_at: string
}

export interface CreatePlatformBroadcastInput {
  title: string
  message: string
  audience: BroadcastAudience
}

export const superAdminSupportService = {
  async listTickets(
    params: PlatformSupportTicketListParams = {},
    signal?: AbortSignal
  ): Promise<PlatformPageResult<PlatformSupportTicketDto>> {
    assertRealMode()
    const res = await api.get<{
      data: PlatformSupportTicketDto[]
      meta: PlatformPageResult<PlatformSupportTicketDto>['meta']
    }>('/admin/support/tickets', { ...params }, { signal })
    return unwrapPage(res, 'Could not load support tickets.')
  },

  async createTicket(input: CreatePlatformSupportTicketInput): Promise<PlatformSupportTicketDto> {
    assertRealMode()
    const res = await api.post<{ data: PlatformSupportTicketDto }>('/admin/support/tickets', input)
    return unwrapData(res, 'Could not create support ticket.')
  },

  async updateTicket(
    id: string,
    input: UpdatePlatformSupportTicketInput,
    versionOrEtag: string
  ): Promise<PlatformSupportTicketDto> {
    assertRealMode()
    const ifMatch = requireIfMatch(versionOrEtag)
    const res = await api.patch<{ data: PlatformSupportTicketDto }>(
      `/admin/support/tickets/${id}`,
      input,
      { ifMatch }
    )
    return unwrapData(res, 'Could not update support ticket.')
  },

  async listBroadcasts(
    params: { page?: number; limit?: number } = {},
    signal?: AbortSignal
  ): Promise<PlatformPageResult<PlatformBroadcastDto>> {
    assertRealMode()
    const res = await api.get<{
      data: PlatformBroadcastDto[]
      meta: PlatformPageResult<PlatformBroadcastDto>['meta']
    }>('/admin/support/broadcasts', { ...params }, { signal })
    return unwrapPage(res, 'Could not load broadcasts.')
  },

  async createBroadcast(input: CreatePlatformBroadcastInput): Promise<PlatformBroadcastDto> {
    assertRealMode()
    const res = await api.post<{ data: PlatformBroadcastDto }>('/admin/support/broadcasts', input)
    return unwrapData(res, 'Could not send broadcast.')
  },
}
