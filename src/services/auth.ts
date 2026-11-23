import { api } from '@/lib/api'
import { Profile, ServiceResponse } from '@/lib/types/crm'
import { isMockMode } from '@/lib/api-mode'

interface Account {
  user: { id: string; email: string; first_name: string; last_name: string }
  profile_id: string | null
  role: Profile['role'] | null
  is_platform_admin?: boolean
}

export const authService = {
  async getUser() {
    const { data } = await api.get<{
      data: {
        user: { id: string; email: string; first_name: string; last_name: string }
        is_platform_admin?: boolean
      }
    }>('/auth/me')
    const user = data?.data?.user
    return user
      ? {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          isPlatformAdmin: Boolean(data?.data?.is_platform_admin),
        }
      : null
  },

  async getCurrentUser() {
    const { data, error } = await api.get<{ data: Profile & Account }>('/auth/me')
    if (error) return { data: null, error: { message: error } } as ServiceResponse<Profile>
    const account = data?.data
    if (!isMockMode && account) return { data: {
      id: account.profile_id || account.user.id, user_id: account.user.id,
      first_name: account.user.first_name, last_name: account.user.last_name,
      role: account.role || 'viewer', created_at: '',
    }, error: null } as ServiceResponse<Profile>
    return { data: account ?? null, error: null } as ServiceResponse<Profile>
  },

  async listProfiles(_workspaceId: string) {
    const { data, error } = await api.get<{ data: Profile[] }>('/workspace/members')
    if (error) return { data: null, error: { message: error } } as ServiceResponse<Profile[]>
    return { data: data?.data ?? null, error: null } as ServiceResponse<Profile[]>
  }
}
