import { api } from '@/lib/api'
import { isMockMode } from '@/lib/api-mode'
import { toServiceError, thrownServiceError } from '@/lib/service-error'
import type {
  Product,
  ProductListMeta,
  ProductScopeCounts,
  ServiceResponse,
  ServiceListResponse,
  ServiceError,
} from '@/lib/types/crm'

export type ProductBaseView = 'all' | 'active' | 'archived'

export interface ProductFilters {
  search?: string
  baseView?: ProductBaseView
  statuses?: string[]
  productFolders?: string[]
  productTypes?: string[]
  billingFrequencies?: string[]
  ownerIds?: string[]
  ownerUnassigned?: boolean
  priceMin?: number
  priceMax?: number
  createdFrom?: string
  createdTo?: string
  summary?: 'no_sku' | 'duplicates' | string
  properties?: Record<string, string[]>
  dateRanges?: Record<string, unknown>
  numbers?: Record<string, { min?: number | string; max?: number | string }>
}

export interface ProductListOptions {
  page?: number
  limit?: number
  sortBy?: string
  sortDir?: 'asc' | 'desc'
  workspace_id?: string
  signal?: AbortSignal
}

export interface ProductListResult extends ServiceListResponse<Product> {
  meta: ProductListMeta
}

export interface ProductSearchItem {
  id: string
  name: string
  sku?: string | null
  unit_price: number
  currency: string
  status: string
}

export interface ProductFilterOption {
  value: string
  label: string
}

export interface ProductFilterField {
  key: string
  label: string
  group: string
  type: string
  operators: string[]
  available: boolean
  reason: string | null
  storage_key?: string | null
  options?: ProductFilterOption[] | null
}

export interface ProductFilterMetadata {
  fields: ProductFilterField[]
  folders: string[]
  date_presets: string[]
  time_zone: string
}

export type ProductBulkAction = 'update' | 'delete' | 'assign'

export interface ProductBulkItemResult {
  id: string
  ok: boolean
  code?: string | null
}

export interface ProductBulkResult {
  results: ProductBulkItemResult[]
  succeeded: number
  failed: number
}

export interface ProductBulkOptions {
  fields?: Record<string, unknown>
  ownerId?: string
}

export interface ProductExportResult {
  file_name: string
  csv: string
  count: number
}

const joinValues = (values?: string[]): string | undefined =>
  values && values.length > 0 ? values.filter(Boolean).join(',') : undefined

function formatDateYMD(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function resolveDateRange(preset?: unknown): { from?: string; to?: string } {
  if (typeof preset !== 'string' || !preset || preset === 'all' || preset === 'custom') return {}
  if (preset.includes(':')) {
    const [from, to] = preset.split(':')
    return { from: from || undefined, to: to || undefined }
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(preset)) {
    return { from: preset, to: preset }
  }
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  switch (preset) {
    case 'today':
      return { from: formatDateYMD(today), to: formatDateYMD(today) }
    case 'yesterday': {
      const yest = new Date(today)
      yest.setDate(yest.getDate() - 1)
      return { from: formatDateYMD(yest), to: formatDateYMD(yest) }
    }
    case 'this_week': {
      const start = new Date(today)
      start.setDate(start.getDate() - today.getDay())
      return { from: formatDateYMD(start), to: formatDateYMD(today) }
    }
    case 'this_month': {
      const start = new Date(today.getFullYear(), today.getMonth(), 1)
      return { from: formatDateYMD(start), to: formatDateYMD(today) }
    }
    case 'last_month': {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1)
      const end = new Date(today.getFullYear(), today.getMonth(), 0)
      return { from: formatDateYMD(start), to: formatDateYMD(end) }
    }
    case 'last_7_days':
    case 'last_7': {
      const start = new Date(today)
      start.setDate(start.getDate() - 6)
      return { from: formatDateYMD(start), to: formatDateYMD(today) }
    }
    case 'last_30_days':
    case 'last_30': {
      const start = new Date(today)
      start.setDate(start.getDate() - 29)
      return { from: formatDateYMD(start), to: formatDateYMD(today) }
    }
    case 'last_90_days':
    case 'last_90': {
      const start = new Date(today)
      start.setDate(start.getDate() - 89)
      return { from: formatDateYMD(start), to: formatDateYMD(today) }
    }
    default:
      return {}
  }
}

export function productQueryParams(filters: ProductFilters): Record<string, string | number | boolean> {
  const params: Record<string, string | number | boolean> = {}

  if (filters.search) params.q = filters.search
  if (filters.baseView && filters.baseView !== 'all') params.base_view = filters.baseView

  const explicitStatuses = filters.statuses ?? filters.properties?.['status']
  const statusesJoined = joinValues(explicitStatuses)
  if (statusesJoined) params.status = statusesJoined

  const explicitFolders = filters.productFolders ?? filters.properties?.['productFolder']
  const foldersJoined = joinValues(explicitFolders)
  if (foldersJoined) params.product_folder = foldersJoined

  const explicitTypes = filters.productTypes ?? filters.properties?.['productType']
  const typesJoined = joinValues(explicitTypes)
  if (typesJoined) params.product_type = typesJoined

  const explicitFrequencies = filters.billingFrequencies ?? filters.properties?.['billingFrequency']
  const frequenciesJoined = joinValues(explicitFrequencies)
  if (frequenciesJoined) params.billing_frequency = frequenciesJoined

  const explicitOwners = filters.ownerIds ?? filters.properties?.['owner']
  const ownersJoined = joinValues(explicitOwners)
  if (ownersJoined) params.owner_ids = ownersJoined
  if (filters.ownerUnassigned) params.owner_unassigned = true

  const minPrice = filters.priceMin ?? (filters.numbers?.['unit_price']?.min != null
    ? parseFloat(String(filters.numbers['unit_price'].min).replace(/,/g, ''))
    : undefined)
  if (minPrice != null && !isNaN(minPrice)) params.price_min = minPrice

  const maxPrice = filters.priceMax ?? (filters.numbers?.['unit_price']?.max != null
    ? parseFloat(String(filters.numbers['unit_price'].max).replace(/,/g, ''))
    : undefined)
  if (maxPrice != null && !isNaN(maxPrice)) params.price_max = maxPrice

  const resolvedDate = resolveDateRange(filters.dateRanges?.['createDate'])
  if (resolvedDate.from) params.created_from = resolvedDate.from
  if (resolvedDate.to) params.created_to = resolvedDate.to
  if (filters.createdFrom) params.created_from = filters.createdFrom
  if (filters.createdTo) params.created_to = filters.createdTo

  if (filters.summary) params.summary = filters.summary

  return params
}

export const productsService = {
  async getAll(
    filters: ProductFilters = {},
    {
      page = 1,
      limit = 25,
      sortBy = 'created_at',
      sortDir = 'desc',
      workspace_id: _workspace_id,
      signal,
    }: ProductListOptions = {}
  ): Promise<ProductListResult> {
    const params: Record<string, string | number | boolean> = {
      ...productQueryParams(filters),
      page,
      limit,
      sort_by: sortBy,
      sort_dir: sortDir,
    }

    const defaultCounts: ProductScopeCounts = { all: 0, active: 0, archived: 0, no_sku: 0, duplicates: 0 }
    const defaultMeta: ProductListMeta = { page, limit, total: 0, view_total: 0, workspace_total: 0, counts: defaultCounts }

    const { data, error, status, code } = await api.get<{
      data: Product[]
      meta: ProductListMeta
    }>('/products', params, { signal })

    if (error) {
      return {
        data: [],
        error: toServiceError(error, status, code),
        meta: defaultMeta,
      }
    }

    return {
      data: data?.data ?? [],
      error: null,
      meta: data?.meta ?? defaultMeta,
    }
  },

  async getById(id: string, signal?: AbortSignal): Promise<ServiceResponse<Product>> {
    const { data, error, status, code } = await api.get<{ data: Product }>(`/products/${id}`, undefined, { signal })
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async create(product: Partial<Product>, signal?: AbortSignal): Promise<ServiceResponse<Product>> {
    const { data, error, status, code } = await api.post<{ data: Product }>('/products', product, { signal })
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async update(id: string, updates: Partial<Product>, version?: string, signal?: AbortSignal): Promise<ServiceResponse<Product>> {
    const ifMatch = version ? (version.startsWith('"') ? version : `"${version}"`) : undefined
    const { data, error, status, code } = await api.patch<{ data: Product }>(`/products/${id}`, updates, { ifMatch, signal })
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async delete(id: string, version?: string, signal?: AbortSignal): Promise<{ error: ServiceError | null }> {
    const ifMatch = version ? (version.startsWith('"') ? version : `"${version}"`) : undefined
    const { error, status, code } = await api.delete(`/products/${id}`, { ifMatch, signal })
    return { error: toServiceError(error, status, code) }
  },

  async search(search: string, status?: string, limit = 25, signal?: AbortSignal): Promise<{ data: ProductSearchItem[] | null; error: ServiceError | null; meta?: { total: number } }> {
    const params: Record<string, string | number> = { limit }
    if (search) params.q = search
    if (status) params.status = status

    const { data, error, status: statusCode, code } = await api.get<{ data: ProductSearchItem[]; meta: { total: number } }>(
      '/products/search',
      params,
      { signal }
    )
    if (error) return { data: null, error: toServiceError(error, statusCode, code) }
    return { data: data?.data ?? [], error: null, meta: data?.meta }
  },

  async advancedSearch(request: Record<string, unknown>, signal?: AbortSignal): Promise<ProductListResult> {
    const { data, error, status, code } = await api.post<{
      data: Product[]
      meta: ProductListMeta
    }>('/products/search', request, { signal })

    const defaultCounts: ProductScopeCounts = { all: 0, active: 0, archived: 0, no_sku: 0, duplicates: 0 }
    const defaultMeta: ProductListMeta = { page: 1, limit: 25, total: 0, view_total: 0, workspace_total: 0, counts: defaultCounts }

    if (error) {
      return {
        data: [],
        error: toServiceError(error, status, code),
        meta: defaultMeta,
      }
    }

    return {
      data: data?.data ?? [],
      error: null,
      meta: data?.meta ?? defaultMeta,
    }
  },

  async filterFields(signal?: AbortSignal): Promise<ProductFilterMetadata> {
    const { data, error, status, code } = await api.get<{ data: ProductFilterMetadata }>(
      '/products/filter-fields',
      undefined,
      { signal }
    )
    if (error || !data?.data) throw thrownServiceError(error || 'Failed to load filter fields', status, code)
    return data.data
  },

  async bulk(
    action: ProductBulkAction,
    ids: string[],
    options: {
      versions?: Record<string, string>
      fields?: Record<string, unknown>
      ownerId?: string
      signal?: AbortSignal
    } = {}
  ): Promise<{ data: ProductBulkResult | null; error: ServiceError | null }> {
    const formattedVersions: Record<string, string> = {}
    if (options.versions) {
      for (const [id, v] of Object.entries(options.versions)) {
        formattedVersions[id] = v.startsWith('"') ? v : `"${v}"`
      }
    }
    const body: Record<string, unknown> = {
      action,
      ids,
      versions: formattedVersions,
    }
    if (options.fields) body.fields = options.fields
    if (options.ownerId) body.owner_id = options.ownerId

    const { data, error, status, code } = await api.post<{ data: ProductBulkResult }>(
      '/products/bulk',
      body,
      { signal: options.signal }
    )
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async export(
    filters: ProductFilters,
    options: {
      scope: 'all' | 'filtered' | 'selected'
      columns: string[]
      ids?: string[]
      sortBy?: string
      sortDir?: string
      signal?: AbortSignal
    }
  ): Promise<{ data: ProductExportResult | null; error: ServiceError | null }> {
    if (isMockMode) {
      return { data: null, error: { message: 'Server export is unavailable in mock mode.', code: 'export_mock_unavailable' } }
    }
    const query: Record<string, unknown> = {
      ...productQueryParams(filters),
      sort_by: options.sortBy || 'created_at',
      sort_dir: options.sortDir || 'desc',
      ...(filters.summary ? { summary: filters.summary } : {}),
    }
    for (const key of ['status', 'product_folder', 'product_type', 'billing_frequency', 'owner_ids']) {
      if (typeof query[key] === 'string') {
        query[key] = (query[key] as string).split(',')
      }
    }
    const { data, error, status, code } = await api.post<{ data: ProductExportResult }>(
      '/products/export',
      { scope: options.scope, columns: options.columns, ids: options.ids, query },
      { signal: options.signal }
    )
    return { data: data?.data ?? null, error: toServiceError(error, status, code) }
  },
}
