import { api } from '@/lib/api'

export type AppearanceMode = 'light' | 'dark' | 'system'

export interface AppearanceSettings {
  mode: AppearanceMode
  color: string
  chart_colors: [string, string, string, string, string]
  radius: string
}

export const appearanceService = {
  async get(): Promise<AppearanceSettings> {
    const { data, error } = await api.get<{ data: AppearanceSettings }>('/settings/appearance')
    if (error || !data?.data) throw new Error(error || 'Could not load your appearance settings.')
    return data.data
  },
  async update(settings: AppearanceSettings): Promise<AppearanceSettings> {
    const { data, error } = await api.put<{ data: AppearanceSettings }>('/settings/appearance', settings)
    if (error || !data?.data) throw new Error(error || 'Could not save your appearance settings.')
    return data.data
  },
}
