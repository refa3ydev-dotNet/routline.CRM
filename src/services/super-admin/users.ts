import { api } from '@/lib/api'
import {
  assertRealMode,
  unwrapData,
  unwrapPage,
  type PlatformPageResult,
} from './_client'

export interface PlatformUserWorkspaceDto {
  workspace_id: string
  workspace_name: string
  workspace_status: string
  role: string
  member_is_active: boolean
  joined_at: string
}

export interface PlatformUserDto {
  id: string
  name: string
  email: string
  is_active: boolean
  is_platform_admin: boolean
  two_factor_enabled: boolean
  has_passkey: boolean
  passkey_count: number
  workspace_count: number
  primary_workspace: PlatformUserWorkspaceDto | null
  workspaces: PlatformUserWorkspaceDto[]
  created_at: string
  last_seen_at: string | null
  terms_accepted_at?: string | null
  terms_version?: string | null
}

export interface PlatformUserListParams {
  q?: string
  status?: 'active' | 'deactivated' | string
  role?: string
  workspace_id?: string
  page?: number
  limit?: number
}

export const superAdminUsersService = {
  async list(
    params: PlatformUserListParams = {},
    signal?: AbortSignal
  ): Promise<PlatformPageResult<PlatformUserDto>> {
    assertRealMode()
    const res = await api.get<{
      data: PlatformUserDto[]
      meta: PlatformPageResult<PlatformUserDto>['meta']
    }>('/admin/users', { ...params }, { signal })
    return unwrapPage(res, 'Could not load platform users.')
  },

  async get(id: string, signal?: AbortSignal): Promise<PlatformUserDto> {
    assertRealMode()
    const res = await api.get<{ data: PlatformUserDto }>(`/admin/users/${id}`, undefined, { signal })
    return unwrapData(res, 'Could not load user details.')
  },

  async updateStatus(id: string, isActive: boolean): Promise<PlatformUserDto> {
    assertRealMode()
    const res = await api.patch<{ data: PlatformUserDto }>(`/admin/users/${id}/status`, {
      is_active: isActive,
    })
    return unwrapData(res, 'Could not update user status.')
  },
}
