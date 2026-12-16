import { api } from '@/lib/api'
import { isMockMode } from '@/lib/api-mode'
import { thrownServiceError } from '@/lib/service-error'

export type TablePreferenceObject =
  'contacts' | 'companies' | 'deals' | 'products' | 'tasks' | 'notes' | 'tickets' | 'calls' | 'orders' | 'documents'

/** The stored keys, in the API's own words. Every key is optional: an absent key means "default". */
export interface TablePreferenceSettings {
  pagination?: number | 'infinite'
  row_height?: 'compact' | 'default' | 'comfortable'
  zebra_striping?: boolean
  /** Companies only: the system tabs' columns, frozen columns and hidden tabs. */
  columns?: string[]
  frozen_columns?: number
  hidden_tabs?: string[]
}

export interface TablePreference {
  object_type: TablePreferenceObject
  settings: TablePreferenceSettings
  /** Null until the member's first save; the read never creates a row. */
  version: string | null
  updated_at: string | null
}

type Answer<T> = { data: T | null; error: string | null; status?: number; code?: string }
function unwrap<T>(answer: Answer<{ data: T }>): T {
  if (answer.error) throw thrownServiceError(answer.error, answer.status, answer.code)
  if (answer.data?.data == null) throw thrownServiceError('The table settings response is incomplete.', 502)
  return answer.data.data
}

/** `/api/v1/table-preferences/{object}`: the signed-in member's own settings for one list (C5). */
export const tablePreferencesService = {
  async get(objectType: TablePreferenceObject, signal?: AbortSignal): Promise<TablePreference> {
    if (isMockMode) throw thrownServiceError('Table settings are unavailable in mock mode.', 503, 'table_preferences_mock_unavailable')
    return unwrap(await api.get<{ data: TablePreference }>(`/table-preferences/${objectType}`, undefined, { signal }))
  },
  /** `version` null is the first save; any later save must carry the stored version (412 when stale). */
  async save(objectType: TablePreferenceObject, settings: TablePreferenceSettings, version: string | null,
    signal?: AbortSignal): Promise<TablePreference> {
    if (isMockMode) throw thrownServiceError('Table settings are unavailable in mock mode.', 503, 'table_preferences_mock_unavailable')
    return unwrap(await api.put<{ data: TablePreference }>(`/table-preferences/${objectType}`, { settings },
      version ? { ifMatch: `"${version}"`, signal } : { signal }))
  },
}
