import { api } from '@/lib/api'

export interface AccountDefaults {
  account_name: string
  timezone: string
  fiscal_year_start: string
  fiscal_year_end: string
  company_name: string
  company_domain: string
  company_address: string
  company_address2: string
  city: string
  state: string
  zip: string
  country: string
  industry: string
  default_language: string
  date_format: string
  currency: string
  // Opaque optimistic-concurrency stamp from GET; send it back unchanged with PUT. It is null while
  // the workspace has no stored row yet, and that null is what makes the first save a create.
  version: string | null
}

export type AccountDefaultsInput = Omit<AccountDefaults, never>

export const accountDefaultsService = {
  async get(): Promise<AccountDefaults> {
    const { data, error } = await api.get<{ data: AccountDefaults }>('/settings/account-defaults')
    if (error || !data?.data) throw new Error(error || 'Could not load account defaults.')
    return data.data
  },
  async update(defaults: AccountDefaultsInput): Promise<AccountDefaults> {
    const { data, error } = await api.put<{ data: AccountDefaults }>('/settings/account-defaults', defaults)
    if (error || !data?.data) throw new Error(error || 'Could not save account defaults.')
    return data.data
  },
}
