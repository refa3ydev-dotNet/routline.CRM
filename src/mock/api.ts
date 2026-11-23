// Mock API Client - Replaces real API calls
import { mockDb, MockEntity } from './database'
import { mockDealStageCodes } from './data/pipelineStages'
import {
  mockContacts,
  mockCompanies,
  mockDeals,
  mockActivities,
  mockQuotations,
  mockInvoices,
  mockTickets,
  mockProducts,
  mockDocuments,
  mockNotes,
  mockFieldTypes,
  mockProperties,
  mockPropertyGroups,
  mockOrders,
  mockLineItems,
  mockActivityComments
} from './data'

export interface ApiResponse<T = unknown> {
  data: T | null
  error: string | null
}

// Simulate network delay
const delay = (ms: number = 100) => new Promise(resolve => setTimeout(resolve, ms))

class MockApiClient {
  async get<T extends MockEntity>(entity: string, params?: Record<string, string | number | boolean | null | undefined>): Promise<ApiResponse<{ data: T[]; meta: { total: number; page: number; limit: number; workspace_total?: number; workspace_today?: string } }>> {
    await delay()
    
    let items = mockDb.getAll<T>(entity)
    
    // Apply search
    if (params?.q) {
      const query = String(params.q).toLowerCase()
      items = items.filter(item =>
        Object.values(item).some(value =>
          value && String(value).toLowerCase().includes(query)
        )
      )
    }

    // Apply FK/field filtering (e.g. contact_id, deal_id, company_id, type, status, etc.)
    if (params) {
      // List scope/filter params are evaluated by the real list endpoint. The fixture does not
      // model owner scope, comma-joined sets, or tab totals, so it must not match them
      // literally — that would return zero rows for every filter instead of ignoring it.
      const SKIP_KEYS = new Set(['q', 'sort_by', 'sort_dir', 'page', 'limit', 'workspace_id',
        'owner', 'owner_id', 'lifecycle_stage', 'lead_status', 'company_id'])
      for (const [key, value] of Object.entries(params)) {
        if (SKIP_KEYS.has(key) || value === undefined || value === null || value === '') continue
        if (entity === 'deals' && key === 'summary') continue
        if (entity === 'deals' && (key === 'stage_ids' || key === 'stages')) {
          const selected = String(value).split(',')
          const field = key === 'stage_ids' ? 'stage_id' : 'stage'
          items = items.filter(item => selected.includes(String((item as Record<string, unknown>)[field])))
          continue
        }
        items = items.filter(item => {
          const itemVal = (item as Record<string, unknown>)[key]
          return String(itemVal) === String(value)
        })
      }
    }
    
    // Apply sorting
    const sortBy = String(params?.sort_by || 'created_at')
    const sortDir = params?.sort_dir === 'asc' ? 1 : -1
    items.sort((a, b) => {
      const aVal = a[sortBy as keyof T]
      const bVal = b[sortBy as keyof T]
      if (aVal < bVal) return -1 * sortDir
      if (aVal > bVal) return 1 * sortDir
      return 0
    })
    
    // Apply pagination
    const page = Number(params?.page || 1)
    const limit = Number(params?.limit || 50)
    const result = mockDb.paginate(items, page, limit)
    
    return {
      data: entity === 'deals'
        ? { ...result, meta: { ...result.meta, workspace_total: mockDb.getAll('deals').length, workspace_today: new Date().toISOString().slice(0, 10) } }
        : result,
      error: null,
    }
  }

  async getById<T extends MockEntity>(entity: string, id: string): Promise<ApiResponse<T>> {
    await delay()
    const item = mockDb.getById<T>(entity, id)
    if (!item) return { data: null, error: 'Not found' }
    return { data: item, error: null }
  }

  async create<T extends MockEntity>(entity: string, data: Partial<T>): Promise<ApiResponse<T>> {
    await delay()
    const item = mockDb.create<T>(entity, data as any)
    // The audit trail must survive a page refresh so a record's History can
    // always answer "when was this added / removed / edited?".
    if (entity === AUDIT_ENTITY) persistAuditLog()
    return { data: item, error: null }
  }

  async update<T extends MockEntity>(entity: string, id: string, data: Partial<T>): Promise<ApiResponse<T>> {
    await delay()
    const item = mockDb.update<T>(entity, id, data)
    if (!item) return { data: null, error: 'Not found' }
    return { data: item, error: null }
  }

  async delete(entity: string, id: string): Promise<ApiResponse<null>> {
    await delay()
    const success = mockDb.delete(entity, id)
    if (!success) return { data: null, error: 'Not found' }
    return { data: null, error: null }
  }

  async search<T extends MockEntity>(entity: string, query: string, fields: (keyof T)[]): Promise<ApiResponse<T[]>> {
    await delay()
    const items = mockDb.search<T>(entity, query, fields)
    return { data: items, error: null }
  }
}

export const mockApi = new MockApiClient()

/**
 * The audit log is the only mock collection that must outlive a refresh:
 * it is what the record History timeline reads to show additions, deletions
 * and edits with their real timestamps.
 */
const AUDIT_ENTITY = 'audit-log'
const AUDIT_STORAGE_KEY = 'crm_audit_log'
const AUDIT_MAX_ENTRIES = 500

function readPersistedAuditLog(): MockEntity[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(AUDIT_STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as MockEntity[]) : []
  } catch {
    return []
  }
}

function persistAuditLog(): void {
  if (typeof window === 'undefined') return
  try {
    const items = mockDb.getAll<MockEntity>(AUDIT_ENTITY)
    window.localStorage.setItem(
      AUDIT_STORAGE_KEY,
      JSON.stringify(items.slice(-AUDIT_MAX_ENTRIES))
    )
  } catch {
    // Storage full / unavailable – the in-memory trail still works.
  }
}

// Initialize mock data on first load (in-memory, session-scoped)
export function initializeMockData() {
  // Seed data into the in-memory store (idempotent per session)
  mockDb.seed('contacts', mockContacts as any)
  mockDb.seed('companies', mockCompanies as any)
  const stageIds = Object.fromEntries(Object.entries(mockDealStageCodes).map(([id, code]) => [code, id]))
  mockDb.seed('deals', mockDeals.map(deal => ({
    ...deal, pipeline_id: 'pipeline_1', stage_id: stageIds[deal.stage], amount: deal.value,
  })))
  mockDb.seed('activities', mockActivities as any)
  mockDb.seed('quotations', mockQuotations as any)
  mockDb.seed('invoices', mockInvoices as any)
  mockDb.seed('tickets', mockTickets as any)
  mockDb.seed('products', mockProducts as any)
  mockDb.seed('documents', mockDocuments as any)
  mockDb.seed('notes', mockNotes as any)
  mockDb.seed('orders', mockOrders as any)
  mockDb.seed('line-items', mockLineItems)
  mockDb.seed('field-types', mockFieldTypes as any)
  mockDb.seed('properties', mockProperties as any)
  mockDb.seed('property-groups', mockPropertyGroups as any)
  mockDb.seed('activity-comments', mockActivityComments as any)
  mockDb.seed('property-history', [] as any)
  // Restore the audit trail from the previous session (empty on first visit).
  mockDb.seed(AUDIT_ENTITY, readPersistedAuditLog())
}
