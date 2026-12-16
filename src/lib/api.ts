// Mock API Client - Replaces real API calls
import { mockApi, initializeMockData } from '@/mock/api'
import { MockEntity } from '@/mock/database'
import { mockDb } from '@/mock/database'
import { mockProperties, mockPropertyGroups, mockFieldTypes, mockUsers } from '@/mock/data'
import type { MockProperty } from '@/mock/data/properties'
import { mockDealStageCodes, mockPipelineStages } from '@/mock/data/pipelineStages'
import { DEFAULT_STAGES_MAP, StageConfig } from '@/lib/default-object-configs'
import { isMockMode } from '@/lib/api-mode'
import { httpApi } from '@/lib/http-api'
import type { ServiceErrorDetails } from '@/lib/types/crm'

const PROPERTIES_STORAGE_KEY = 'crm_property_overrides'
// Properties created at runtime — `mockProperties` is module state, so they
// would otherwise vanish on every reload.
const CUSTOM_PROPERTIES_STORAGE_KEY = 'crm_custom_properties'

function loadCustomProperties(): MockProperty[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(CUSTOM_PROPERTIES_STORAGE_KEY)
    const list = raw ? (JSON.parse(raw) as MockProperty[]) : []
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function hydrateCustomProperties() {
  for (const prop of loadCustomProperties()) {
    if (mockProperties.some((m) => m.id === prop.id)) continue
    mockProperties.push(prop)
  }
}

function persistCustomProperty(prop: MockProperty) {
  if (typeof window === 'undefined') return
  try {
    const list = loadCustomProperties()
    list.push(prop)
    localStorage.setItem(CUSTOM_PROPERTIES_STORAGE_KEY, JSON.stringify(list))
  } catch {
    // Storage unavailable (private mode) — the property still lives for this session.
  }
}

function loadPropertyOverrides(): Record<string, any> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = localStorage.getItem(PROPERTIES_STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch { return {} }
}

function savePropertyOverride(id: string, patch: Record<string, any>) {
  if (typeof window === 'undefined') return
  const overrides = loadPropertyOverrides()
  overrides[id] = { ...(overrides[id] || {}), ...patch }
  localStorage.setItem(PROPERTIES_STORAGE_KEY, JSON.stringify(overrides))
}

function applyPropertyOverrides() {
  if (typeof window === 'undefined') return
  const overrides = loadPropertyOverrides()
  for (const prop of mockProperties) {
    if (overrides[prop.id]) {
      Object.assign(prop, overrides[prop.id])
    }
  }
}

// In-memory store for object configs
interface ObjectConfig {
  object_type: string
  lifecycle_stages: StageConfig[]
  display_style: string
}

const objectConfigsStore: Map<string, ObjectConfig> = new Map()

export interface ApiOptions {
  method?: string
  body?: unknown
  params?: Record<string, string | number | boolean | null | undefined>
}

export interface ApiResponse<T = unknown> {
  data: T | null
  error: string | null
  /** Real transport only: HTTP status and machine code of a failed request. */
  status?: number
  code?: string
  etag?: string
  /** Real transport only: facts the problem body attached, such as a broken Property rule. */
  details?: ServiceErrorDetails
}

interface MockRequestOptions { ifMatch?: string }

// Initialize mock data
if (typeof window !== 'undefined' && isMockMode) {
  hydrateCustomProperties()
  initializeMockData()
}

// Mock API that mimics the real API interface
async function request<T>(path: string, options: ApiOptions = {}): Promise<ApiResponse<T>> {
  const { method = 'GET', body, params } = options

  // Apply persisted property overrides on every request
  applyPropertyOverrides()

  // Parse path to determine entity and operation
  const pathParts = path.split('/').filter(Boolean)
  const entity = pathParts[0] || 'unknown'
  const id = pathParts.length > 1 ? pathParts[1] : null
  const action = pathParts.length > 2 ? pathParts[2] : null

  try {
    // Handle /settings/properties/:id (single property)
    if (method === 'GET' && /^\/settings\/properties\/[^/]+$/.test(path)) {
      applyPropertyOverrides()
      const id = path.split('/').pop()
      const prop = mockProperties.find(p => p.id === id)
      if (!prop) return { data: null, error: 'Property not found' }
      return { data: { property: prop } as T, error: null }
    }

    // Handle /settings/properties/:id PATCH (update property)
    if ((method === 'PATCH' || method === 'PUT') && /^\/settings\/properties\/[^/]+$/.test(path)) {
      const id = path.split('/').pop()
      const idx = mockProperties.findIndex(p => p.id === id)
      if (idx === -1) return { data: null, error: 'Property not found' }
      const bodyRecord = body as Record<string, any>
      mockProperties[idx] = { ...mockProperties[idx], ...bodyRecord, updated_at: new Date().toISOString() }
      savePropertyOverride(id!, bodyRecord)
      mockDb.update('properties', id!, bodyRecord)
      return { data: { property: mockProperties[idx] } as T, error: null }
    }

    // Handle /settings/properties/:id DELETE
    if (method === 'DELETE' && /^\/settings\/properties\/[^/]+$/.test(path)) {
      const id = path.split('/').pop()
      const idx = mockProperties.findIndex(p => p.id === id)
      if (idx === -1) return { data: null, error: 'Property not found' }
      const updated_at = new Date().toISOString()
      mockProperties[idx] = { ...mockProperties[idx], is_archived: true, updated_at }
      // Persist the archive so the field stays gone after a reload too.
      savePropertyOverride(id!, { is_archived: true, updated_at })
      return { data: null, error: null }
    }

    // Handle /settings/properties POST (create a property).
    // Must land in `mockProperties` — that is the array both the Settings list
    // and the record page's /crm/properties read, so a property created here
    // shows up in Details immediately.
    if (method === 'POST' && /^\/settings\/properties\/?$/.test(path)) {
      const bodyRecord = (body ?? {}) as Record<string, unknown>
      const label = String(bodyRecord.label ?? '').trim()
      const name =
        String(bodyRecord.internal_name || label)
          .toLowerCase()
          .replace(/\s+/g, '_')
          .replace(/[^a-z0-9_]/g, '') || 'property'
      const group = (bodyRecord.group_name ?? bodyRecord.group) as string | null | undefined
      const created: MockProperty = {
        ...(bodyRecord as Partial<MockProperty>),
        id: `prop_${name}_${Date.now().toString(36)}`,
        object_type: String(bodyRecord.object_type || 'contact'),
        name,
        label: label || name,
        field_type: String(bodyRecord.field_type || 'single_line_text'),
        group_name: String(group || 'Contact information'),
        description: bodyRecord.description == null ? '' : String(bodyRecord.description),
        is_required: !!bodyRecord.is_required,
        is_archived: false,
        created_by: 'admin@rootline-crm.example.com',
        access_level: String(bodyRecord.access_level || 'all'),
        options: Array.isArray(bodyRecord.options)
          ? (bodyRecord.options as { label: string; value: string; color?: string }[])
          : [],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
      mockProperties.push(created)
      persistCustomProperty(created)
      return { data: created as T, error: null }
    }

    // Handle /settings/properties endpoint
    if (method === 'GET' && path.startsWith('/settings/properties')) {
      let filtered = [...mockProperties]
      
      // Filter by object_type
      if (params?.object_type) {
        filtered = filtered.filter(p => p.object_type === params.object_type)
      }
      
      // Filter by group
      if (params?.group && params.group !== 'all') {
        filtered = filtered.filter(p => p.group_name === params.group)
      }
      
      // Filter by field_type
      if (params?.field_type && params.field_type !== 'all') {
        filtered = filtered.filter(p => p.field_type === params.field_type)
      }
      
      // Filter by search
      if (params?.search) {
        const search = String(params.search).toLowerCase()
        filtered = filtered.filter(p => 
          p.label.toLowerCase().includes(search) || 
          p.name.toLowerCase().includes(search)
        )
      }
      
      // Pagination
      const page = Number(params?.page || 1)
      const limit = Number(params?.limit || 10)
      const total = filtered.length
      const start = (page - 1) * limit
      const paginated = filtered.slice(start, start + limit)
      
      const activeCount = mockProperties.filter(p => !p.is_archived && p.object_type === (params?.object_type || 'contact')).length
      const archivedCount = mockProperties.filter(p => p.is_archived && p.object_type === (params?.object_type || 'contact')).length
      
      return { 
        data: { 
          properties: paginated, 
          meta: { 
            total, 
            totalPages: Math.ceil(total / limit),
            page,
            limit,
            activeCount,
            archivedCount
          } 
        } as T, 
        error: null 
      }
    }

    // Handle /settings/property-groups endpoint
    if (method === 'GET' && path.startsWith('/settings/property-groups')) {
      let filtered = [...mockPropertyGroups]
      
      if (params?.object_type) {
        filtered = filtered.filter(g => g.object_type === params.object_type)
      }
      
      return { data: { groups: filtered } as T, error: null }
    }

    // Handle /field-types endpoint
    if (method === 'GET' && path === '/field-types') {
      return { data: { fieldTypes: mockFieldTypes } as T, error: null }
    }

    /**
     * Handle /workspace/members – the workspace profiles used by every owner /
     * assignee select. It used to fall through to `getById('workspace','members')`
     * and always came back empty, so all those dropdowns only offered
     * "Unassigned".
     */
    if (method === 'GET' && path === '/workspace/members') {
      const members = mockUsers.map((user) => ({
        id: user.profile_id,
        user_id: user.id,
        first_name: user.firstName,
        last_name: user.lastName,
        role: user.role,
        avatar_url: user.avatarUrl ?? undefined,
        created_at: '2024-01-01T00:00:00.000Z',
      }))
      return { data: { data: members, members } as T, error: null }
    }

    // Handle /crm/properties endpoint (used by useProperties hook)
    if (method === 'GET' && path.startsWith('/crm/properties')) {
      applyPropertyOverrides()
      let filtered = params?.include_archived
        ? [...mockProperties]
        : mockProperties.filter(p => !p.is_archived)
      if (params?.object_type) {
        filtered = filtered.filter(p => p.object_type === params.object_type)
      }
      return { data: { data: filtered } as T, error: null }
    }

    // Handle /crm/lifecycle-stages GET — the CRM read model of the Objects stage list.
    if (method === 'GET' && path.startsWith('/crm/lifecycle-stages')) {
      const objectType = (params?.object_type as string) || 'contact'
      const config = objectConfigsStore.get(objectType)
      const all = config?.lifecycle_stages ?? DEFAULT_STAGES_MAP[objectType as keyof typeof DEFAULT_STAGES_MAP] ?? []
      const stages = all.filter(s => s.is_active).map(s => ({ id: s.id, name: s.name, color: s.color, order: s.order }))
      // Same wrapper shape the real CRM endpoints return.
      return { data: { data: { lifecycle_stages: stages, display_style: config?.display_style || 'colored_badge' } } as T, error: null }
    }

    // Handle /settings/object-configs GET
    if (method === 'GET' && path.startsWith('/settings/object-configs')) {
      const objectType = (params?.object_type as string) || 'contact'
      const config = objectConfigsStore.get(objectType)
      if (config) {
        return { data: config as T, error: null }
      }
      return { data: { object_type: objectType, lifecycle_stages: DEFAULT_STAGES_MAP[objectType as keyof typeof DEFAULT_STAGES_MAP] || [], display_style: 'colored_badge' } as T, error: null }
    }

    // Handle /settings/object-configs PUT
    if ((method === 'PUT' || method === 'PATCH') && path.startsWith('/settings/object-configs')) {
      const bodyRecord = body as Record<string, any>
      const objectType = bodyRecord?.object_type as string
      if (!objectType) {
        return { data: null, error: 'object_type is required' }
      }
      const config: ObjectConfig = {
        object_type: objectType,
        lifecycle_stages: bodyRecord.lifecycle_stages || [],
        display_style: bodyRecord.display_style || 'colored_badge',
      }
      objectConfigsStore.set(objectType, config)
      return { data: config as T, error: null }
    }

    // GET single item
    if (method === 'GET' && id && !action) {
      const result = await mockApi.getById<MockEntity>(entity, id)
      return { data: { data: result.data } as T, error: result.error }
    }

    // GET list
    if (method === 'GET') {
      const result = await mockApi.get<MockEntity>(entity, params)
      return { data: result.data as T, error: result.error }
    }

    // POST (create or action)
    if (method === 'POST') {
      const bodyRecord = body as Record<string, unknown> | undefined
      if (action === 'move-stage') {
        // Handle deal stage movement
        const dealId = id
        const newStage = bodyRecord?.stage as string | undefined
        const stageId = bodyRecord?.stage_id as string | undefined
        if (dealId && stageId) {
          const stage = mockPipelineStages.find(s => s.id === stageId)
          const deal = mockDb.getById<MockEntity & { pipeline_id?: string }>('deals', dealId)
          if (!stage || !deal || (deal.pipeline_id && deal.pipeline_id !== stage.pipeline_id))
            return { data: null, error: 'Stage does not belong to this deal pipeline.' }
          const code = mockDealStageCodes[stage.id] ?? stage.name.toLowerCase().replace(/\s+/g, '_')
          const result = await mockApi.update<MockEntity>('deals', dealId, { stage_id: stageId, stage: code } as Partial<MockEntity> & Record<string, unknown>)
          return { data: { data: result.data } as T, error: result.error }
        }
        if (dealId && newStage) {
          const result = await mockApi.update<MockEntity>('deals', dealId, { stage: newStage } as Partial<MockEntity> & Record<string, unknown>)
          return { data: result.data as T, error: result.error }
        }
      }
      
      if (action === 'associate-contact') {
        // Handle deal-contact association
        const dealId = id
        const contactId = bodyRecord?.contact_id as string | undefined
        if (dealId && contactId) {
          const result = await mockApi.update<MockEntity>('deals', dealId, { contact_id: contactId } as Partial<MockEntity> & Record<string, unknown>)
          return { data: result.data as T, error: result.error }
        }
      }
      
      // Regular create
      const result = await mockApi.create<MockEntity>(entity, body as Partial<MockEntity>)
      return { data: result.data as T, error: result.error }
    }

    // PATCH/PUT (update)
    if (method === 'PATCH' || method === 'PUT') {
      if (id) {
        let updates = body as Partial<MockEntity> & Record<string, unknown>
        if (entity === 'deals' && typeof updates?.stage_id === 'string') {
          const stage = mockPipelineStages.find(s => s.id === updates.stage_id)
          const deal = mockDb.getById<MockEntity & { pipeline_id?: string }>('deals', id)
          if (!stage || !deal || (deal.pipeline_id && deal.pipeline_id !== stage.pipeline_id))
            return { data: null, error: 'Stage does not belong to this deal pipeline.' }
          updates = { ...updates, stage: mockDealStageCodes[stage.id] ?? stage.name.toLowerCase().replace(/\s+/g, '_') }
        }
        const result = await mockApi.update<MockEntity>(entity, id, updates)
        return { data: result.data as T, error: result.error }
      }
    }

    // DELETE
    if (method === 'DELETE' && id) {
      const result = await mockApi.delete(entity, id)
      return { data: null, error: result.error }
    }

    return { data: null, error: 'Unknown operation' }
  } catch (error) {
    console.error('[Mock API] Error:', error)
    return { data: null, error: (error as Error).message || 'Unknown error' }
  }
}

async function uploadRequest<T>(_path: string, _formData: FormData): Promise<ApiResponse<T>> {
  // Mock upload - just return success
  return { data: { success: true } as T, error: null }
}

const mockClient = {
  get: <T>(path: string, params?: Record<string, string | number | boolean | null | undefined>, _options?: { signal?: AbortSignal }) =>
    request<T>(path, { params }),

  post: <T>(path: string, body?: unknown, _options?: MockRequestOptions) =>
    request<T>(path, { method: 'POST', body }),

  put: <T>(path: string, body?: unknown, _options?: MockRequestOptions) =>
    request<T>(path, { method: 'PUT', body }),

  patch: <T>(path: string, body?: unknown, _options?: MockRequestOptions) =>
    request<T>(path, { method: 'PATCH', body }),

  delete: <T>(path: string, _options?: MockRequestOptions) =>
    request<T>(path, { method: 'DELETE' }),

  upload: <T>(path: string, formData: FormData) =>
    uploadRequest<T>(path, formData),

  download: async (_path: string): Promise<Blob | null> => {
    // Mock download
    return new Blob(['mock file content'], { type: 'text/plain' })
  },
}

export const api = isMockMode ? mockClient : httpApi

// Retained for existing AppShell callers.
export function useLaravelClient() {
  return api
}
