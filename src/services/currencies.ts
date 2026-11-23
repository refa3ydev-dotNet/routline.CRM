import { api } from '@/lib/api'

export interface CurrencyCatalogItem {
  code: string
  name: string
  symbol: string
  is_custom: boolean
}

export const currenciesService = {
  async list(): Promise<CurrencyCatalogItem[]> {
    const { data, error } = await api.get<{ data: CurrencyCatalogItem[] }>('/settings/currencies')
    if (error || !data?.data) throw new Error(error || 'Could not load the currency catalog.')
    return data.data
  },
  async add(code: string, name: string, symbol: string): Promise<CurrencyCatalogItem> {
    const { data, error } = await api.post<{ data: CurrencyCatalogItem }>('/settings/currencies', { code, name, symbol })
    if (error || !data?.data) throw new Error(error || 'Could not add the currency.')
    return data.data
  },
}
