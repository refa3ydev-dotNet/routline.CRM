import { api } from '@/lib/api'

export interface MemberItem {
  id: string
  user_id: string
  name: string
  email: string
  role: 'owner' | 'admin' | 'member' | 'viewer'
  status: 'active' | 'inactive'
  team_id: string | null
  team_name: string | null
  avatar_url: string | null
  joined_at: string
  is_current: boolean
}

export interface MemberListResult {
  data: MemberItem[]
  total: number
  active_total: number
  inactive_total: number
  page: number
  limit: number
}

// Every filter is applied by the API; the client only renders the returned page.
export interface MemberListParams {
  search?: string
  name?: string
  email?: string
  role?: string
  status?: 'all' | 'active' | 'inactive'
  team_id?: string
  without_team?: boolean
  sort?: 'name' | 'email' | 'role' | 'status' | 'team' | 'joined_at'
  order?: 'asc' | 'desc'
  page: number
  page_size: number
}

export interface TeamItem {
  id: string
  name: string
  description: string
  member_count: number
  created_at: string
}

export const usersTeamsService = {
  async listMembers(params: MemberListParams): Promise<MemberListResult> {
    const query: Record<string, string | number | boolean | null | undefined> = { ...params }
    const { data, error } = await api.get<{ data: MemberListResult }>('/settings/members', query)
    if (error || !data?.data) throw new Error(error || 'Could not load workspace members.')
    return data.data
  },
  async createMember(input: { name: string; email: string; password: string; role: string }): Promise<MemberItem> {
    const { data, error } = await api.post<{ data: MemberItem }>('/settings/members', input)
    if (error || !data?.data) throw new Error(error || 'Could not create the user.')
    return data.data
  },
  async setMemberRole(memberId: string, role: string): Promise<MemberItem> {
    const { data, error } = await api.patch<{ data: MemberItem }>(`/settings/members/${memberId}/role`, { role })
    if (error || !data?.data) throw new Error(error || 'Could not update the role.')
    return data.data
  },
  async setMemberStatus(memberId: string, status: 'active' | 'inactive'): Promise<MemberItem> {
    const { data, error } = await api.patch<{ data: MemberItem }>(`/settings/members/${memberId}/status`, { status })
    if (error || !data?.data) throw new Error(error || 'Could not update the status.')
    return data.data
  },
  async setMemberTeam(memberId: string, teamId: string | null): Promise<MemberItem> {
    const { data, error } = await api.patch<{ data: MemberItem }>(`/settings/members/${memberId}/team`, { team_id: teamId })
    if (error || !data?.data) throw new Error(error || 'Could not update the team.')
    return data.data
  },
  async removeMember(memberId: string): Promise<MemberItem> {
    const { data, error } = await api.delete<{ data: MemberItem }>(`/settings/members/${memberId}`)
    if (error || !data?.data) throw new Error(error || 'Could not remove the member.')
    return data.data
  },
  async resetMemberPassword(memberId: string): Promise<void> {
    const { error } = await api.post(`/settings/members/${memberId}/password-reset`)
    if (error) throw new Error(error)
  },
  async listTeams(): Promise<TeamItem[]> {
    const { data, error } = await api.get<{ data: TeamItem[] }>('/settings/teams')
    if (error || !data?.data) throw new Error(error || 'Could not load teams.')
    return data.data
  },
  async createTeam(name: string, description: string | null): Promise<TeamItem> {
    const { data, error } = await api.post<{ data: TeamItem }>('/settings/teams', { name, description })
    if (error || !data?.data) throw new Error(error || 'Could not create the team.')
    return data.data
  },
  async deleteTeam(teamId: string): Promise<void> {
    const { error } = await api.delete(`/settings/teams/${teamId}`)
    if (error) throw new Error(error)
  },
}
