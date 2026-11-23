import { api } from '@/lib/api'
import { toServiceError } from '@/lib/service-error'
import type { ServiceError } from '@/lib/types/crm'

export type RecordPageLayoutObjectType =
  | 'contact'
  | 'company'
  | 'deal'
  | 'ticket'
  | 'task'
  | 'order'

export interface RecordPageLayoutCard {
  id: string
  enabled: boolean
}

export interface RecordPageLayoutRegion {
  id: string
  cards: RecordPageLayoutCard[]
}

export interface RecordPageLayoutValue {
  regions: RecordPageLayoutRegion[]
}

export interface RecordPageLayoutCatalogEntry {
  id: string
  label: string
  type: string
  region: string
  locked: boolean
  supported: boolean
  unsupported_reason?: string | null
  default_enabled: boolean
}

export interface RecordPageLayoutSnapshot {
  object_type: RecordPageLayoutObjectType
  layout: RecordPageLayoutValue
  default_layout: RecordPageLayoutValue
  catalog: RecordPageLayoutCatalogEntry[]
  version: string | null
  source: 'default' | 'custom' | string
  can_manage: boolean
  authorization_revision: number
}

export interface SaveRecordPageLayoutInput {
  object_type: RecordPageLayoutObjectType
  layout: RecordPageLayoutValue
  /** Always sent: `null` is the first save, a read GUID is every later save. */
  version: string | null
}

export interface RecordPageLayoutServiceResult<T> {
  data: T | null
  error: ServiceError | null
}

export function isRecordPageLayoutAuthFailure(error?: Pick<ServiceError, 'status' | 'code'> | null): boolean {
  if (!error) return false
  if (error.status === 401 || error.status === 403) return true
  const code = error.code?.toLowerCase()
  return (
    code === 'permission_denied' ||
    code === 'workspace_forbidden' ||
    code === 'workspace_required' ||
    code === 'forbidden' ||
    code === 'unauthorized' ||
    code === 'session_revoked'
  )
}

function normalizeValue(value: RecordPageLayoutValue): RecordPageLayoutValue {
  return {
    regions: (value?.regions ?? []).map((region) => ({
      id: region.id,
      cards: (region.cards ?? []).map((card) => ({ id: card.id, enabled: Boolean(card.enabled) })),
    })),
  }
}

function normalizeSnapshot(snapshot: RecordPageLayoutSnapshot): RecordPageLayoutSnapshot {
  return {
    ...snapshot,
    layout: normalizeValue(snapshot.layout),
    default_layout: normalizeValue(snapshot.default_layout),
    catalog: snapshot.catalog ?? [],
  }
}

export const recordPageLayoutsService = {
  async get(
    objectType: RecordPageLayoutObjectType,
    options?: { signal?: AbortSignal }
  ): Promise<RecordPageLayoutServiceResult<RecordPageLayoutSnapshot>> {
    const { data, error, status, code } = await api.get<{ data: RecordPageLayoutSnapshot }>(
      '/settings/record-page-layouts',
      { object_type: objectType },
      { signal: options?.signal }
    )
    if (error || !data?.data) {
      return {
        data: null,
        error: toServiceError(error || 'Could not load the record page layout.', status, code),
      }
    }
    return { data: normalizeSnapshot(data.data), error: null }
  },

  async save(input: SaveRecordPageLayoutInput): Promise<RecordPageLayoutServiceResult<RecordPageLayoutSnapshot>> {
    const { data, error, status, code } = await api.put<{ data: RecordPageLayoutSnapshot }>(
      '/settings/record-page-layouts',
      { object_type: input.object_type, layout: input.layout, version: input.version }
    )
    if (error || !data?.data) {
      return {
        data: null,
        error: toServiceError(error || 'Could not save the record page layout.', status, code),
      }
    }
    return { data: normalizeSnapshot(data.data), error: null }
  },
}
