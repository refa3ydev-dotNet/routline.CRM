import { api } from '@/lib/api'
import { toServiceError } from '@/lib/service-error'
import type { ServiceError } from '@/lib/types/crm'

export type FormLayoutObjectType =
  | 'contact'
  | 'company'
  | 'deal'
  | 'ticket'
  | 'task'
  | 'order'
  | 'product'

export interface FormLayoutField {
  id: string
  label: string
  field_type: string
  payload_key: string
  storage_kind: 'system' | 'custom_field' | string
  required: boolean
  locked_required: boolean
  selected: boolean
  supported: boolean
  unsupported_reason?: string | null
  property_id?: string | null
  group_name?: string | null
  configuration?: unknown
  // Compatibility aliases kept optional for existing editor JSX consumers.
  type?: string
  [key: string]: unknown
}

export interface FormLayoutSnapshot {
  object_type: FormLayoutObjectType
  groups: FormLayoutField[]
  default_groups: FormLayoutField[]
  version: string | null
  source: 'default' | 'custom' | string
  can_manage: boolean
  authorization_revision: number
  catalog: FormLayoutField[]
}

export interface SaveFormLayoutInput {
  object_type: FormLayoutObjectType
  groups: Array<{ id: string; required: boolean }>
  version: string | null
}

export interface FormLayoutServiceResult<T> {
  data: T | null
  error: ServiceError | null
}

export function isFormLayoutAuthFailure(error?: Pick<ServiceError, 'status' | 'code'> | null): boolean {
  if (!error) return false
  if (error.status === 401 || error.status === 403) return true
  const code = error.code?.toLowerCase()
  return (
    code === 'permission_denied' ||
    code === 'workspace_forbidden' ||
    code === 'forbidden' ||
    code === 'forbidden_scope' ||
    code === 'unauthorized' ||
    code === 'session_revoked'
  )
}

function normalizeField(field: FormLayoutField): FormLayoutField {
  return {
    ...field,
    type: field.type ?? field.field_type,
  }
}

function normalizeSnapshot(snapshot: FormLayoutSnapshot): FormLayoutSnapshot {
  return {
    ...snapshot,
    groups: (snapshot.groups ?? []).map(normalizeField),
    default_groups: (snapshot.default_groups ?? []).map(normalizeField),
    catalog: (snapshot.catalog ?? []).map(normalizeField),
  }
}

export const formLayoutsService = {
  async get(
    objectType: FormLayoutObjectType,
    options?: { signal?: AbortSignal }
  ): Promise<FormLayoutServiceResult<FormLayoutSnapshot>> {
    const { data, error, status, code } = await api.get<{ data: FormLayoutSnapshot }>(
      '/settings/form-layouts',
      { object_type: objectType },
      { signal: options?.signal }
    )
    if (error || !data?.data) {
      return {
        data: null,
        error: toServiceError(error || 'Could not load form layout.', status, code),
      }
    }
    return {
      data: normalizeSnapshot(data.data),
      error: null,
    }
  },

  async save(input: SaveFormLayoutInput): Promise<FormLayoutServiceResult<FormLayoutSnapshot>> {
    const { data, error, status, code } = await api.put<{ data: FormLayoutSnapshot }>(
      '/settings/form-layouts',
      input
    )
    if (error || !data?.data) {
      return {
        data: null,
        error: toServiceError(error || 'Could not save form layout.', status, code),
      }
    }
    return {
      data: normalizeSnapshot(data.data),
      error: null,
    }
  },
}
