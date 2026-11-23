import { api } from '@/lib/api'
import {
  assertRealMode,
  requireIfMatch,
  unwrapData,
  unwrapPage,
  unwrapVoid,
  type PlatformPageResult,
} from './_client'

export interface PlatformSecuritySettingsDto {
  require_admin_mfa: boolean
  ip_whitelist_enabled: boolean
  whitelisted_cidrs: string[]
  admin_session_timeout_minutes: number
  updated_at: string
  version: string
}

export interface UpdatePlatformSecuritySettingsInput {
  require_admin_mfa: boolean
  ip_whitelist_enabled: boolean
  whitelisted_cidrs: string[]
  admin_session_timeout_minutes: number
}

export interface PlatformAdminSessionDto {
  id: string
  user_id: string
  user_name: string
  user_email: string
  device_label: string | null
  ip_address: string | null
  created_at: string
  last_seen_at: string | null
  expires_at: string
  is_current_session: boolean
}

export interface PlatformAuditLogDto {
  id: string
  created_at: string
  actor_user_id: string
  actor_name: string
  actor_email: string
  action: string
  target_type: string
  target_id: string | null
  target_label: string
  target_workspace_id: string | null
  target_user_id: string | null
  ip_address: string | null
  summary: Record<string, unknown>
}

export interface PlatformAuditLogListParams {
  action?: string
  target_type?: string
  q?: string
  page?: number
  limit?: number
}

export const superAdminSecurityService = {
  async getSettings(signal?: AbortSignal): Promise<PlatformSecuritySettingsDto> {
    assertRealMode()
    const res = await api.get<{ data: PlatformSecuritySettingsDto }>('/admin/security/settings', undefined, { signal })
    return unwrapData(res, 'Could not load security settings.')
  },

  async updateSettings(
    input: UpdatePlatformSecuritySettingsInput,
    versionOrEtag: string
  ): Promise<PlatformSecuritySettingsDto> {
    assertRealMode()
    const ifMatch = requireIfMatch(versionOrEtag)
    const res = await api.put<{ data: PlatformSecuritySettingsDto }>('/admin/security/settings', input, { ifMatch })
    return unwrapData(res, 'Could not update security settings.')
  },

  async listSessions(signal?: AbortSignal): Promise<PlatformAdminSessionDto[]> {
    assertRealMode()
    const res = await api.get<{ data: PlatformAdminSessionDto[] }>('/admin/security/sessions', undefined, { signal })
    return unwrapData(res, 'Could not load active admin sessions.')
  },

  async revokeSession(id: string): Promise<void> {
    assertRealMode()
    const res = await api.delete(`/admin/security/sessions/${id}`)
    unwrapVoid(res, 'Could not revoke session.')
  },

  async listAuditLogs(
    params: PlatformAuditLogListParams = {},
    signal?: AbortSignal
  ): Promise<PlatformPageResult<PlatformAuditLogDto>> {
    assertRealMode()
    const res = await api.get<{
      data: PlatformAuditLogDto[]
      meta: PlatformPageResult<PlatformAuditLogDto>['meta']
    }>('/admin/security/audit-logs', { ...params }, { signal })
    return unwrapPage(res, 'Could not load audit log.')
  },
}
