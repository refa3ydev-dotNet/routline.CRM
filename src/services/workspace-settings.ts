import { api } from '@/lib/api'

export interface WorkspaceSettings {
  id: string
  name: string
  created_at: string
  plan: string
  member_count: number
  logo_url: string | null
}

export const workspaceSettingsService = {
  async get(): Promise<WorkspaceSettings> {
    const { data, error } = await api.get<{ data: WorkspaceSettings }>('/settings/workspace')
    if (error || !data?.data) throw new Error(error || 'Could not load workspace settings.')
    return data.data
  },
  async update(name: string): Promise<WorkspaceSettings> {
    const { data, error } = await api.put<{ data: WorkspaceSettings }>('/settings/workspace', { name })
    if (error || !data?.data) throw new Error(error || 'Could not save workspace settings.')
    return data.data
  },
  async uploadLogo(file: File): Promise<WorkspaceSettings> {
    const body = new FormData()
    body.append('file', file)
    const { data, error } = await api.upload<{ data: WorkspaceSettings }>('/settings/workspace/logo', body)
    if (error || !data?.data) throw new Error(error || 'Could not upload the workspace logo.')
    return data.data
  },
}
