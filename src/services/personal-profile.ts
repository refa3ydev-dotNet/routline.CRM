import { api } from '@/lib/api'

export interface PersonalProfile {
  id: string
  first_name: string
  last_name: string
  phone_number: string | null
  language: string
  date_format: string
  phone_country: string
  avatar_url: string | null
}

export type PersonalProfileInput = Omit<PersonalProfile, 'id' | 'avatar_url'>

export const personalProfileService = {
  async get(): Promise<PersonalProfile> {
    const { data, error } = await api.get<{ data: PersonalProfile }>('/settings/profile')
    if (error || !data?.data) throw new Error(error || 'Could not load your profile.')
    return data.data
  },
  async update(profile: PersonalProfileInput): Promise<PersonalProfile> {
    const { data, error } = await api.put<{ data: PersonalProfile }>('/settings/profile', profile)
    if (error || !data?.data) throw new Error(error || 'Could not save your profile.')
    return data.data
  },
  async uploadAvatar(file: File): Promise<PersonalProfile> {
    const body = new FormData()
    body.append('file', file)
    const { data, error } = await api.upload<{ data: PersonalProfile }>('/settings/profile/avatar', body)
    if (error || !data?.data) throw new Error(error || 'Could not save your profile photo.')
    return data.data
  },
}
