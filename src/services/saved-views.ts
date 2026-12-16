import { api } from '@/lib/api'
import { isMockMode } from '@/lib/api-mode'
import { thrownServiceError } from '@/lib/service-error'
import type { SavedDealDefinition } from '@/lib/saved-deal-view'

export type SavedViewVisibility = 'private' | 'team' | 'workspace'
export type SavedViewResource = 'contacts' | 'companies' | 'deals' | 'products' | 'tasks' | 'notes' | 'tickets' | 'calls' | 'orders'

export interface SavedView<TDefinition = SavedDealDefinition> {
  id: string
  workspace_id: string
  resource: SavedViewResource
  name: string
  visibility: SavedViewVisibility
  owner_member_id: string
  team_id: string | null
  definition?: TDefinition | null
  position: number
  version: string
  can_edit: boolean
  can_delete: boolean
}
export interface SavedViewOptions {
  can_create_private: boolean
  can_share: boolean
  teams: { id: string; name: string; can_create: boolean }[]
}
export interface SavedViewInput<TDefinition = SavedDealDefinition> {
  resource?: SavedViewResource
  name: string
  visibility: SavedViewVisibility
  team_id: string | null
  definition: TDefinition
}
type Answer<T> = { data: T | null; error: string | null; status?: number; code?: string }
const available = () => {
  if (isMockMode) throw thrownServiceError('Saved views are unavailable in mock mode.', 503, 'saved_views_mock_unavailable')
}
function unwrap<T>(answer: Answer<T>): T {
  if (answer.error) throw thrownServiceError(answer.error, answer.status, answer.code)
  if (answer.data == null) throw thrownServiceError('The saved-view response is incomplete.', 502)
  return answer.data
}
function checkedVersion(version: string): string {
  if (!version) throw thrownServiceError('Reload the view before saving.', 428, 'version_required')
  return `"${version}"`
}
function checkDefinition(definition?: unknown) {
  if (!definition || typeof definition !== 'object') return
  const def = definition as Record<string, unknown>
  if (!def.filters || typeof def.filters !== 'object') return
  const filters = def.filters as Record<string, unknown>

  if ('amount_min' in filters) {
    const min = filters.amount_min
    const max = filters.amount_max
    for (const amount of [min, max]) {
      if (amount !== null && typeof amount === 'number' && !Number.isFinite(amount))
        throw thrownServiceError('Enter a valid amount.', 400, 'invalid_saved_view')
    }
  }
  if ('price_min' in filters) {
    const min = filters.price_min
    const max = filters.price_max
    for (const price of [min, max]) {
      if (price !== null && typeof price === 'number' && !Number.isFinite(price))
        throw thrownServiceError('Enter a valid price.', 400, 'invalid_saved_view')
    }
  }
}

export const savedViewsService = {
  async list<TDefinition = SavedDealDefinition>(resourceOrSignal?: SavedViewResource | AbortSignal, signal?: AbortSignal): Promise<SavedView<TDefinition>[]> {
    available()
    const resource: SavedViewResource = typeof resourceOrSignal === 'string' ? resourceOrSignal : 'deals'
    const actualSignal = typeof resourceOrSignal === 'string' ? signal : resourceOrSignal
    const views = new Map<string, SavedView<TDefinition>>()
    // The API caps each page, not the total number of visible views.
    for (let page = 1; ; page++) {
      actualSignal?.throwIfAborted()
      const result = unwrap(await api.get<{ data: SavedView<TDefinition>[]; meta: { total: number } }>(
        '/saved-views', { resource, page, limit: 100 }, { signal: actualSignal }))
      for (const view of result.data) views.set(view.id, view)
      if (page * 100 >= result.meta.total || result.data.length === 0) break
    }
    return [...views.values()].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
  },
  async get<TDefinition = SavedDealDefinition>(id: string, signal?: AbortSignal): Promise<SavedView<TDefinition>> {
    available()
    return unwrap(await api.get<{ data: SavedView<TDefinition> }>(`/saved-views/${id}`, undefined, { signal })).data
  },
  async options(resourceOrSignal?: SavedViewResource | AbortSignal, signal?: AbortSignal): Promise<SavedViewOptions> {
    available()
    const resource: SavedViewResource = typeof resourceOrSignal === 'string' ? resourceOrSignal : 'deals'
    const actualSignal = typeof resourceOrSignal === 'string' ? signal : resourceOrSignal
    return unwrap(await api.get<{ data: SavedViewOptions }>('/saved-views/options', { resource }, { signal: actualSignal })).data
  },
  async create<TDefinition = SavedDealDefinition>(input: SavedViewInput<TDefinition>, signal?: AbortSignal): Promise<SavedView<TDefinition>> {
    available(); checkDefinition(input.definition)
    const resource = input.resource || 'deals'
    return unwrap(await api.post<{ data: SavedView<TDefinition> }>('/saved-views', { resource, ...input }, { signal })).data
  },
  async update<TDefinition = SavedDealDefinition>(view: Pick<SavedView<unknown>, 'id' | 'version'>, input: Partial<SavedViewInput<TDefinition>>, signal?: AbortSignal): Promise<SavedView<TDefinition>> {
    available(); checkDefinition(input.definition)
    return unwrap(await api.patch<{ data: SavedView<TDefinition> }>(`/saved-views/${view.id}`, input,
      { ifMatch: checkedVersion(view.version), signal })).data
  },
  async delete(view: Pick<SavedView<unknown>, 'id' | 'version'>, signal?: AbortSignal): Promise<void> {
    available()
    const result = await api.delete(`/saved-views/${view.id}`, { ifMatch: checkedVersion(view.version), signal })
    if (result.error) throw thrownServiceError(result.error, result.status, result.code)
  },
  async reorder(items: Pick<SavedView<unknown>, 'id' | 'position' | 'version'>[], signal?: AbortSignal): Promise<void> {
    available()
    const result = await api.post('/saved-views/reorder', {
      items: items.map(item => ({ ...item, version: checkedVersion(item.version) })),
    }, { signal })
    if (result.error) throw thrownServiceError(result.error, result.status, result.code)
  },
}
