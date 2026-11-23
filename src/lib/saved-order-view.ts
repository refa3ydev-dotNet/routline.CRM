import type { GenericCrmFilters, DateRangeFilter } from '@/hooks/use-crm-filters'
import type { SortingState } from '@tanstack/react-table'
import { thrownServiceError } from '@/lib/service-error'

export type OrderBaseView =
  | 'all'
  | 'my'
  | 'draft'
  | 'confirmed'
  | 'fulfilled'
  | 'cancelled'

export interface SavedOrderDefinition {
  schema_version: 1
  base_view: OrderBaseView
  filters: {
    q: string
    status: string[]
    stage: string[]
    currency: string[]
    owner_ids: string[]
    owner_unassigned: boolean
    total_min: number | null
    total_max: number | null
    order_date: DateRangeFilter
    summary: string | null
  }
  sort: { field: string; direction: 'asc' | 'desc' }
  columns: string[]
}

export const defaultOrderColumns = [
  'select',
  'order_number',
  'title',
  'status',
  'stage',
  'total',
  'order_date',
  'contact',
  'company',
  'owner',
  'created_at',
]

export function defaultOrderDefinition(base: OrderBaseView = 'all'): SavedOrderDefinition {
  return {
    schema_version: 1,
    base_view: base,
    filters: {
      q: '',
      status: [],
      stage: [],
      currency: [],
      owner_ids: [],
      owner_unassigned: false,
      total_min: null,
      total_max: null,
      order_date: 'all',
      summary: null,
    },
    sort: { field: 'created_at', direction: 'desc' },
    columns: [...defaultOrderColumns],
  }
}

export function normalizeOrderColumns(columns: string[]): string[] {
  const unique = Array.from(new Set(columns.filter(Boolean)))
  const withoutSelect = unique.filter((col) => col !== 'select')
  if (!withoutSelect.includes('title') && !withoutSelect.includes('order_number')) {
    withoutSelect.unshift('order_number', 'title')
  }
  return ['select', ...withoutSelect]
}

const VALID_DATE_PRESETS = new Set([
  'all',
  'today',
  'yesterday',
  'this_week',
  'this_month',
  'last_month',
  'last_7_days',
  'last_30',
  'last_30_days',
  'last_90',
  'last_90_days',
])

const VALID_SUMMARIES = new Set([
  'all',
  'total',
  'my',
  'unassigned',
  'open',
  'draft',
  'confirmed',
  'fulfilled',
  'cancelled',
])

function parseNumberBound(raw?: string): number | null {
  if (!raw || !raw.trim()) return null
  const num = Number(raw.trim())
  if (!Number.isFinite(num) || num < 0) return null
  return Math.round(num * 10000) / 10000
}

export function encodeOrderDefinition(input: {
  filters: GenericCrmFilters
  baseView: OrderBaseView
  summary: string | null
  sortBy: string
  sortDir: 'asc' | 'desc'
  columns: string[]
}): SavedOrderDefinition {
  const rawOwners = input.filters.properties.owner ?? []
  const owner_ids = Array.from(new Set(rawOwners.filter((id) => id && id !== 'unassigned')))
  const owner_unassigned = rawOwners.includes('unassigned')
  const rawOrderDate = input.filters.dateRanges.orderDate ?? input.filters.dateRanges.createDate ?? 'all'
  const order_date: DateRangeFilter = VALID_DATE_PRESETS.has(rawOrderDate) ? rawOrderDate : 'all'
  const summary = input.summary && VALID_SUMMARIES.has(input.summary) ? input.summary : null

  const sortFieldMap: Record<string, string> = {
    orderNumber: 'order_number',
    orderName: 'title',
    orderDate: 'order_date',
    dueDate: 'due_date',
    closedAt: 'closed_at',
    paymentTerms: 'payment_terms',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  }

  return {
    schema_version: 1,
    base_view: input.baseView,
    filters: {
      q: input.filters.search.slice(0, 200),
      status: Array.from(new Set((input.filters.properties.status ?? []).map((v) => v.toLowerCase()))),
      stage: Array.from(new Set((input.filters.properties.stage ?? []).map((v) => v.toLowerCase()))),
      currency: Array.from(new Set((input.filters.properties.currency ?? []).map((v) => v.toUpperCase()))),
      owner_ids,
      owner_unassigned,
      total_min: parseNumberBound(input.filters.numbers.total?.min),
      total_max: parseNumberBound(input.filters.numbers.total?.max),
      order_date,
      summary,
    },
    sort: {
      field: sortFieldMap[input.sortBy] ?? input.sortBy,
      direction: input.sortDir,
    },
    columns: normalizeOrderColumns(input.columns),
  }
}

export function decodeOrderDefinition(definition: SavedOrderDefinition): {
  filters: GenericCrmFilters
  sorting: SortingState
} {
  if (
    definition.schema_version !== 1 ||
    !definition.filters ||
    !definition.sort ||
    !Array.isArray(definition.columns)
  ) {
    throw thrownServiceError('This saved-view definition is not supported.', 400, 'invalid_saved_view')
  }

  const f = definition.filters
  const owners = [
    ...(Array.isArray(f.owner_ids) ? f.owner_ids : []),
    ...(f.owner_unassigned ? ['unassigned'] : []),
  ]

  const numbers: GenericCrmFilters['numbers'] = {}
  if (
    (f.total_min !== null && f.total_min !== undefined) ||
    (f.total_max !== null && f.total_max !== undefined)
  ) {
    numbers.total = {
      min: f.total_min !== null && f.total_min !== undefined ? String(f.total_min) : '',
      max: f.total_max !== null && f.total_max !== undefined ? String(f.total_max) : '',
    }
  }

  return {
    filters: {
      search: f.q ?? '',
      properties: {
        status: [...(f.status ?? [])],
        stage: [...(f.stage ?? [])],
        currency: [...(f.currency ?? [])],
        owner: owners,
      },
      numbers,
      dateRanges: {
        orderDate: f.order_date ?? 'all',
      },
      advancedFilters: [],
    },
    sorting: [
      {
        id: definition.sort.field || 'created_at',
        desc: definition.sort.direction !== 'asc',
      },
    ],
  }
}

export function orderDefinitionKey(definition: SavedOrderDefinition): string {
  const decoded = decodeOrderDefinition(definition)
  return JSON.stringify(
    encodeOrderDefinition({
      filters: decoded.filters,
      baseView: definition.base_view,
      summary: definition.filters.summary ?? null,
      sortBy: definition.sort.field,
      sortDir: definition.sort.direction,
      columns: definition.columns,
    })
  )
}
