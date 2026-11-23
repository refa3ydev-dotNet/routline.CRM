import type { GenericCrmFilters, DateRangeFilter } from '@/hooks/use-crm-filters'
import type { SortingState } from '@tanstack/react-table'
import { thrownServiceError } from '@/lib/service-error'

export type ProductBaseView = 'all' | 'active' | 'archived'

export interface SavedProductDefinition {
  schema_version: 1
  base_view: ProductBaseView
  filters: {
    q: string
    status: string[]
    product_folder: string[]
    product_type: string[]
    billing_frequency: string[]
    owner_ids: string[]
    price_min: number | null
    price_max: number | null
    create_date: DateRangeFilter
    summary: string | null
  }
  sort: { field: string; direction: 'asc' | 'desc' }
  columns: string[]
}

export const defaultProductColumns = [
  'select',
  'name',
  'sku',
  'status',
  'unit_price',
  'product_folder',
  'product_type',
  'owner',
  'created_at',
]

export function defaultProductDefinition(base: ProductBaseView = 'all'): SavedProductDefinition {
  return {
    schema_version: 1,
    base_view: base,
    filters: {
      q: '',
      status: [],
      product_folder: [],
      product_type: [],
      billing_frequency: [],
      owner_ids: [],
      price_min: null,
      price_max: null,
      create_date: 'all',
      summary: null,
    },
    sort: { field: 'created_at', direction: 'desc' },
    columns: [...defaultProductColumns],
  }
}

export function encodeProductDefinition(input: {
  filters: GenericCrmFilters
  baseView: ProductBaseView
  summary: string | null
  sortBy: string
  sortDir: 'asc' | 'desc'
  columns: string[]
}): SavedProductDefinition {
  const amount = (value?: string) => value?.trim() ? Number(value.replace(/,/g, '')) : null
  const numObj = input.filters.numbers.unit_price ?? input.filters.numbers.price
  return {
    schema_version: 1,
    base_view: input.baseView,
    filters: {
      q: input.filters.search,
      status: input.filters.properties.status ?? [],
      product_folder: input.filters.properties.product_folder ?? [],
      product_type: input.filters.properties.product_type ?? [],
      billing_frequency: input.filters.properties.billing_frequency ?? [],
      owner_ids: input.filters.properties.owner ?? [],
      price_min: amount(numObj?.min),
      price_max: amount(numObj?.max),
      create_date: input.filters.dateRanges.createDate ?? 'all',
      summary: input.summary,
    },
    sort: { field: input.sortBy, direction: input.sortDir },
    columns: input.columns,
  }
}

export function decodeProductDefinition(definition: SavedProductDefinition): {
  filters: GenericCrmFilters
  sorting: SortingState
} {
  if (definition.schema_version !== 1 || !definition.filters || !definition.sort || !Array.isArray(definition.columns)) {
    throw thrownServiceError('This saved-view definition is not supported.', 400, 'invalid_saved_view')
  }
  const f = definition.filters
  return {
    filters: {
      search: f.q,
      properties: {
        status: [...f.status],
        product_folder: [...f.product_folder],
        product_type: [...f.product_type],
        billing_frequency: [...f.billing_frequency],
        owner: [...f.owner_ids],
      },
      numbers: {
        unit_price: {
          min: f.price_min === null ? '' : String(f.price_min),
          max: f.price_max === null ? '' : String(f.price_max),
        },
      },
      dateRanges: { createDate: f.create_date },
      advancedFilters: [],
    },
    sorting: [
      {
        id: ({ created_at: 'createdAt', updated_at: 'updatedAt', unit_price: 'unitPrice', unit_cost: 'unitCost' } as Record<string, string>)[definition.sort.field] ?? definition.sort.field,
        desc: definition.sort.direction === 'desc',
      },
    ],
  }
}

export function definitionKey(definition: SavedProductDefinition): string {
  const decoded = decodeProductDefinition(definition)
  return JSON.stringify(
    encodeProductDefinition({
      filters: decoded.filters,
      baseView: definition.base_view,
      summary: definition.filters.summary,
      sortBy: definition.sort.field,
      sortDir: definition.sort.direction,
      columns: definition.columns,
    })
  )
}
