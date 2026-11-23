import { api } from '@/lib/api'
import { isMockMode } from '@/lib/api-mode'
import { toServiceError, thrownServiceError } from '@/lib/service-error'
import type {
  CreateOrderInput,
  Order,
  OrderAuditItem,
  OrderBulkAction,
  OrderBulkActionResult,
  OrderExportResult,
  OrderFilterMetadata,
  OrderLineItem,
  OrderLineItemInput,
  OrderListMeta,
  OrderListResult,
  OrderPropertyChangeItem,
  OrderQueryParams,
  ReplaceOrderLineItemsInput,
  ServiceError,
  ServiceResponse,
  UpdateOrderInput,
} from '@/lib/types/crm'

const DEFAULT_LIMIT = 25
const MAX_LIMIT = 100

let mockOrdersStore: Order[] = []

function clampLimit(limit?: number): number {
  const n = Math.trunc(Number(limit) || DEFAULT_LIMIT)
  return Math.max(1, Math.min(MAX_LIMIT, n))
}

function formatIfMatch(version?: string | null): string | undefined {
  if (!version || typeof version !== 'string') return undefined
  const trimmed = version.trim()
  if (!trimmed) return undefined
  return trimmed.startsWith('"') ? trimmed : `"${trimmed}"`
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function resolveExplicitVersion(workspaceIdOrVersion?: string, maybeVersion?: string): string | undefined {
  if (maybeVersion) return maybeVersion
  if (!workspaceIdOrVersion) return undefined
  return UUID_RE.test(workspaceIdOrVersion.trim()) ? undefined : workspaceIdOrVersion
}

function defaultMeta(page = 1, limit = DEFAULT_LIMIT): OrderListMeta {
  return {
    page,
    limit,
    total: 0,
    view_total: 0,
    workspace_total: 0,
    counts: {
      all: 0,
      total: 0,
      my: 0,
      draft: 0,
      confirmed: 0,
      fulfilled: 0,
      cancelled: 0,
      unassigned: 0,
      open: 0,
    },
    currency_totals: [],
  }
}

export function normalizeOrderLineItem(raw: Partial<OrderLineItem>, index = 0): OrderLineItem {
  const position = Number.isFinite(Number(raw.position))
    ? Number(raw.position)
    : Number.isFinite(Number(raw.display_order))
      ? Number(raw.display_order)
      : index
  const discountPercent = Number(raw.discount_percent ?? raw.discount ?? 0)
  return {
    id: String(raw.id ?? ''),
    order_id: String(raw.order_id ?? ''),
    product_id: raw.product_id ?? null,
    name: String(raw.name ?? ''),
    sku: raw.sku ?? null,
    description: raw.description ?? null,
    quantity: Number(raw.quantity ?? 1),
    unit_price: Number(raw.unit_price ?? 0),
    discount_percent: discountPercent,
    discount: discountPercent,
    tax_rate: Number(raw.tax_rate ?? 0),
    subtotal: Number(raw.subtotal ?? 0),
    allocated_discount: Number(raw.allocated_discount ?? 0),
    tax_amount: Number(raw.tax_amount ?? 0),
    total: Number(raw.total ?? 0),
    position,
    display_order: position,
    created_at: String(raw.created_at ?? ''),
    updated_at: String(raw.updated_at ?? ''),
  }
}

export function normalizeOrderRecord(raw: Partial<Order> & Record<string, unknown>): Order {
  const title = String(raw.title ?? raw.order_name ?? '')
  const total = Number(raw.total ?? raw.amount ?? 0)
  const source = (raw.source as string | null | undefined) ?? (raw.store as string | null | undefined) ?? null
  const lineItems = Array.isArray(raw.line_items)
    ? raw.line_items.map((item, idx) => normalizeOrderLineItem(item as Partial<OrderLineItem>, idx))
    : []

  return {
    id: String(raw.id ?? ''),
    workspace_id: raw.workspace_id ? String(raw.workspace_id) : undefined,
    type: 'order',
    order_sequence: Number(raw.order_sequence ?? 0),
    order_number: String(raw.order_number ?? ''),
    title,
    order_name: title,
    status: String(raw.status ?? 'draft'),
    stage: String(raw.stage ?? 'new'),
    order_date: (raw.order_date as string | null | undefined) ?? null,
    due_date: (raw.due_date as string | null | undefined) ?? null,
    closed_at: (raw.closed_at as string | null | undefined) ?? null,
    currency: String(raw.currency ?? 'USD'),
    currency_minor_unit: Number(raw.currency_minor_unit ?? 2),
    subtotal: Number(raw.subtotal ?? 0),
    discount: Number(raw.discount ?? 0),
    tax: Number(raw.tax ?? 0),
    shipping: Number(raw.shipping ?? 0),
    total,
    amount: total,
    billing_address: (raw.billing_address as string | null | undefined) ?? null,
    shipping_address: (raw.shipping_address as string | null | undefined) ?? null,
    payment_terms: (raw.payment_terms as string | null | undefined) ?? null,
    source,
    store: source,
    notes: (raw.notes as string | null | undefined) ?? null,
    owner_id: (raw.owner_id as string | null | undefined) ?? null,
    created_by_member_id: raw.created_by_member_id ? String(raw.created_by_member_id) : undefined,
    updated_by_member_id: (raw.updated_by_member_id as string | null | undefined) ?? null,
    created_by: (raw.created_by as string | null | undefined) ?? null,
    assignee_id: (raw.assignee_id as string | null | undefined) ?? null,
    owner: (raw.owner as Order['owner']) ?? null,
    author: (raw.author as Order['author']) ?? null,
    owner_name: (raw.owner_name as string | null | undefined) ?? null,
    author_name: (raw.author_name as string | null | undefined) ?? null,
    contact_id: (raw.contact_id as string | null | undefined) ?? null,
    contact: (raw.contact as Order['contact']) ?? null,
    contact_name: (raw.contact_name as string | null | undefined) ?? null,
    company_id: (raw.company_id as string | null | undefined) ?? null,
    company: (raw.company as Order['company']) ?? null,
    company_name: (raw.company_name as string | null | undefined) ?? null,
    deal_id: (raw.deal_id as string | null | undefined) ?? null,
    deal: (raw.deal as Order['deal']) ?? null,
    deal_name: (raw.deal_name as string | null | undefined) ?? null,
    line_items: lineItems,
    custom_fields: (raw.custom_fields as Record<string, unknown> | undefined) ?? {},
    created_at: String(raw.created_at ?? ''),
    updated_at: String(raw.updated_at ?? ''),
    version: String(raw.version ?? '1'),
  }
}

export function sanitizeOrderLineItemInput(item: OrderLineItemInput, index?: number): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    quantity: Number(item.quantity),
  }
  if (item.id) payload.id = item.id
  if (item.product_id !== undefined && item.product_id !== null && item.product_id !== '') {
    payload.product_id = item.product_id
  } else if (item.product_id === null) {
    payload.product_id = null
  }
  if (item.name !== undefined) payload.name = item.name
  if (item.sku !== undefined) payload.sku = item.sku
  if (item.description !== undefined) payload.description = item.description
  if (item.unit_price !== undefined) payload.unit_price = item.unit_price
  const discountPercent = item.discount_percent ?? item.discount
  if (discountPercent !== undefined) payload.discount_percent = Number(discountPercent)
  if (item.tax_rate !== undefined) payload.tax_rate = Number(item.tax_rate)
  const pos = item.position ?? item.display_order ?? index
  if (pos !== undefined) payload.position = pos
  return payload
}

function sanitizeOrderPayload(input: Partial<CreateOrderInput> & Record<string, unknown>): Record<string, unknown> {
  const allowedHeaderKeys = new Set([
    'title',
    'order_name',
    'status',
    'stage',
    'order_date',
    'due_date',
    'currency',
    'discount',
    'shipping',
    'billing_address',
    'shipping_address',
    'payment_terms',
    'source',
    'store',
    'notes',
    'owner_id',
    'contact_id',
    'company_id',
    'deal_id',
    'custom_fields',
    'workspace_id',
  ])

  const body: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(input)) {
    if (key === 'line_items' && Array.isArray(value)) {
      body.line_items = value.map((item, idx) => sanitizeOrderLineItemInput(item as OrderLineItemInput, idx))
      continue
    }
    if (!allowedHeaderKeys.has(key) || value === undefined) continue
    body[key] = value
  }
  return body
}

export function buildOrderQueryParams(params: OrderQueryParams = {}): Record<string, string | number | boolean> {
  const q: Record<string, string | number | boolean> = {
    page: Math.max(1, Math.trunc(Number(params.page) || 1)),
    limit: clampLimit(params.limit),
  }

  const search = params.q ?? params.search
  if (search) q.q = search
  if (params.sort_by) q.sort_by = params.sort_by
  if (params.sort_dir) q.sort_dir = params.sort_dir
  if (params.base_view) q.base_view = params.base_view
  if (params.summary) q.summary = params.summary
  if (params.status?.length) q.status = params.status.join(',')
  if (params.stage?.length) q.stage = params.stage.join(',')
  if (params.currency?.length) q.currency = params.currency.join(',')
  if (params.payment_terms?.length) q.payment_terms = params.payment_terms.join(',')
  if (params.source?.length) q.source = params.source.join(',')
  if (params.owner_ids?.length) q.owner_ids = params.owner_ids.join(',')
  if (params.owner_unassigned) q.owner_unassigned = true
  if (params.total_min !== undefined) q.total_min = params.total_min
  if (params.total_max !== undefined) q.total_max = params.total_max
  if (params.order_date_from) q.order_date_from = params.order_date_from
  if (params.order_date_to) q.order_date_to = params.order_date_to
  if (params.due_date_from) q.due_date_from = params.due_date_from
  if (params.due_date_to) q.due_date_to = params.due_date_to
  if (params.created_from) q.created_from = params.created_from
  if (params.created_to) q.created_to = params.created_to
  if (params.contact_id) q.contact_id = params.contact_id
  if (params.company_id) q.company_id = params.company_id
  if (params.deal_id) q.deal_id = params.deal_id
  if (params.filters) q.filters = params.filters

  return q
}

function toArrayQuery(params: OrderQueryParams): Record<string, unknown> {
  const query: Record<string, unknown> = buildOrderQueryParams(params)
  for (const listKey of ['status', 'stage', 'currency', 'payment_terms', 'source', 'owner_ids']) {
    if (typeof query[listKey] === 'string') {
      const targetKey = listKey === 'status' ? 'statuses'
        : listKey === 'stage' ? 'stages'
          : listKey === 'currency' ? 'currencies'
            : listKey === 'source' ? 'sources'
              : listKey
      query[targetKey] = (query[listKey] as string).split(',')
      if (targetKey !== listKey) delete query[listKey]
    }
  }
  return query
}

export const ordersService = {
  async getAll(params: OrderQueryParams = {}, signal?: AbortSignal): Promise<OrderListResult> {
    const page = Math.max(1, Math.trunc(Number(params.page) || 1))
    const limit = clampLimit(params.limit)

    if (isMockMode) {
      return {
        data: mockOrdersStore,
        error: null,
        meta: {
          ...defaultMeta(page, limit),
          total: mockOrdersStore.length,
          view_total: mockOrdersStore.length,
          workspace_total: mockOrdersStore.length,
        },
      }
    }

    const { data, error, status, code } = await api.get<{
      data: Order[]
      meta: OrderListMeta
    }>('/orders', buildOrderQueryParams(params), { signal })

    if (error) {
      return {
        data: [],
        error: toServiceError(error, status, code),
        meta: defaultMeta(page, limit),
      }
    }

    return {
      data: (data?.data ?? []).map((row) => normalizeOrderRecord(row as Order & Record<string, unknown>)),
      error: null,
      meta: data?.meta ?? defaultMeta(page, limit),
    }
  },

  async search(request: Record<string, unknown>, signal?: AbortSignal): Promise<OrderListResult> {
    if (isMockMode) {
      return {
        data: mockOrdersStore,
        error: null,
        meta: {
          ...defaultMeta(),
          total: mockOrdersStore.length,
          view_total: mockOrdersStore.length,
          workspace_total: mockOrdersStore.length,
        },
      }
    }

    const { data, error, status, code } = await api.post<{
      data: Order[]
      meta: OrderListMeta
    }>('/orders/search', request, { signal })

    if (error) {
      return {
        data: [],
        error: toServiceError(error, status, code),
        meta: defaultMeta(),
      }
    }

    return {
      data: (data?.data ?? []).map((row) => normalizeOrderRecord(row as Order & Record<string, unknown>)),
      error: null,
      meta: data?.meta ?? defaultMeta(),
    }
  },

  async getFilterFields(signal?: AbortSignal): Promise<OrderFilterMetadata> {
    if (isMockMode) {
      return {
        fields: [
          { key: 'title', label: 'Order name', group: 'Order information', type: 'text', operators: ['contains', 'equals'], available: true, reason: null },
          { key: 'order_number', label: 'Order number', group: 'Order information', type: 'text', operators: ['contains', 'equals'], available: true, reason: null },
        ],
        date_presets: ['today', 'yesterday', 'this_week', 'last_7_days', 'this_month', 'last_30_days'],
        time_zone: 'UTC',
      }
    }

    const { data, error, status, code } = await api.get<{ data: OrderFilterMetadata }>(
      '/orders/filter-fields',
      undefined,
      { signal }
    )
    if (error || !data?.data) {
      throw thrownServiceError(error || 'Failed to load order filter fields', status, code)
    }
    return data.data
  },

  async getById(id: string, _workspaceId?: string, signal?: AbortSignal): Promise<ServiceResponse<Order>> {
    if (isMockMode) {
      const found = mockOrdersStore.find((o) => o.id === id) ?? null
      return {
        data: found,
        error: found ? null : { message: 'Order not found', status: 404, code: 'order_not_found' },
      }
    }

    const { data, error, status, code } = await api.get<{ data: Order }>(`/orders/${id}`, undefined, { signal })
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return {
      data: data?.data ? normalizeOrderRecord(data.data as Order & Record<string, unknown>) : null,
      error: null,
    }
  },

  async create(input: CreateOrderInput | Record<string, unknown>, signal?: AbortSignal): Promise<ServiceResponse<Order>> {
    const payload = sanitizeOrderPayload(input as Partial<CreateOrderInput> & Record<string, unknown>)

    if (isMockMode) {
      const now = new Date().toISOString()
      const seq = mockOrdersStore.length + 1
      const lineItems = Array.isArray(payload.line_items)
        ? (payload.line_items as OrderLineItemInput[]).map((item, idx) =>
            normalizeOrderLineItem(
              {
                id: `oli-${Date.now()}-${idx}`,
                order_id: `ord-${Date.now()}`,
                product_id: item.product_id ?? null,
                name: item.name ?? 'Item',
                quantity: item.quantity,
                unit_price: item.unit_price ?? 0,
                discount_percent: item.discount_percent ?? 0,
                tax_rate: item.tax_rate ?? 0,
                total: Number(item.quantity) * Number(item.unit_price ?? 0),
                position: idx,
                created_at: now,
                updated_at: now,
              },
              idx
            )
          )
        : []
      const subtotal = lineItems.reduce((sum, li) => sum + li.total, 0)
      const created = normalizeOrderRecord({
        id: `ord-${Date.now()}`,
        order_sequence: seq,
        order_number: `ORD-${String(seq).padStart(5, '0')}`,
        title: String(payload.title || 'Order'),
        status: String(payload.status || 'draft'),
        stage: String(payload.stage || 'new'),
        currency: String(payload.currency || 'USD'),
        subtotal,
        discount: Number(payload.discount ?? 0),
        shipping: Number(payload.shipping ?? 0),
        total: subtotal - Number(payload.discount ?? 0) + Number(payload.shipping ?? 0),
        line_items: lineItems,
        created_at: now,
        updated_at: now,
        version: 'v1',
      })
      mockOrdersStore = [created, ...mockOrdersStore]
      return { data: created, error: null }
    }

    const { data, error, status, code } = await api.post<{ data: Order }>('/orders', payload, { signal })
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return {
      data: data?.data ? normalizeOrderRecord(data.data as Order & Record<string, unknown>) : null,
      error: null,
    }
  },

  async update(
    id: string,
    updates: UpdateOrderInput | Record<string, unknown>,
    workspaceIdOrVersion?: string,
    maybeVersion?: string,
    signal?: AbortSignal
  ): Promise<ServiceResponse<Order>> {
    const payload = sanitizeOrderPayload(updates as Partial<CreateOrderInput> & Record<string, unknown>)

    if (isMockMode) {
      const idx = mockOrdersStore.findIndex((o) => o.id === id)
      if (idx === -1) {
        return { data: null, error: { message: 'Order not found', status: 404, code: 'order_not_found' } }
      }
      const next = normalizeOrderRecord({
        ...mockOrdersStore[idx],
        ...payload,
        updated_at: new Date().toISOString(),
      })
      mockOrdersStore[idx] = next
      return { data: next, error: null }
    }

    let resolvedVersion = resolveExplicitVersion(workspaceIdOrVersion, maybeVersion)
    if (!resolvedVersion) {
      const current = await this.getById(id, undefined, signal)
      if (current.error) return { data: null, error: current.error }
      resolvedVersion = current.data?.version
    }

    const { data, error, status, code } = await api.patch<{ data: Order }>(`/orders/${id}`, payload, {
      ifMatch: formatIfMatch(resolvedVersion),
      signal,
    })
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return {
      data: data?.data ? normalizeOrderRecord(data.data as Order & Record<string, unknown>) : null,
      error: null,
    }
  },

  async replaceLineItems(
    id: string,
    input: ReplaceOrderLineItemsInput,
    version?: string,
    signal?: AbortSignal
  ): Promise<ServiceResponse<Order>> {
    const payload: Record<string, unknown> = {
      line_items: input.line_items.map((item, idx) => sanitizeOrderLineItemInput(item, idx)),
    }
    if (input.discount !== undefined) payload.discount = input.discount
    if (input.shipping !== undefined) payload.shipping = input.shipping

    if (isMockMode) {
      return this.update(id, payload, version, undefined, signal)
    }

    let resolvedVersion = version
    if (!resolvedVersion) {
      const current = await this.getById(id, undefined, signal)
      if (current.error) return { data: null, error: current.error }
      resolvedVersion = current.data?.version
    }

    const { data, error, status, code } = await api.put<{ data: Order }>(`/orders/${id}/line-items`, payload, {
      ifMatch: formatIfMatch(resolvedVersion),
      signal,
    })
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return {
      data: data?.data ? normalizeOrderRecord(data.data as Order & Record<string, unknown>) : null,
      error: null,
    }
  },

  async delete(
    id: string,
    workspaceIdOrVersion?: string,
    maybeVersion?: string,
    signal?: AbortSignal
  ): Promise<{ error: ServiceError | null }> {
    if (isMockMode) {
      mockOrdersStore = mockOrdersStore.filter((o) => o.id !== id)
      return { error: null }
    }

    let resolvedVersion = resolveExplicitVersion(workspaceIdOrVersion, maybeVersion)
    if (!resolvedVersion) {
      const current = await this.getById(id, undefined, signal)
      if (current.error) return { error: current.error }
      resolvedVersion = current.data?.version
    }

    const { error, status, code } = await api.delete(`/orders/${id}`, {
      ifMatch: formatIfMatch(resolvedVersion),
      signal,
    })
    return { error: toServiceError(error, status, code) }
  },

  async bulk(
    action: OrderBulkAction,
    ids: string[],
    options: {
      versions?: string[] | Record<string, string>
      ownerId?: string | null
      status?: string
      stage?: string
      signal?: AbortSignal
    } = {}
  ): Promise<{ data: OrderBulkActionResult | null; error: ServiceError | null }> {
    if (isMockMode) {
      return {
        data: {
          succeeded: ids.length,
          failed: 0,
          results: ids.map((id) => ({ id, ok: true })),
        },
        error: null,
      }
    }

    let versionList: string[] | undefined
    if (Array.isArray(options.versions)) {
      versionList = options.versions.map((v) => formatIfMatch(v) ?? '')
    } else if (options.versions) {
      const map = options.versions
      if (ids.every((id) => Boolean(map[id]))) {
        versionList = ids.map((id) => formatIfMatch(map[id]) ?? '')
      }
    }

    const body: Record<string, unknown> = {
      action,
      ids,
    }
    if (versionList && versionList.length === ids.length && versionList.every(Boolean)) {
      body.versions = versionList
    }
    if (action === 'assign_owner') {
      body.owner_id = options.ownerId ?? null
    }
    if (options.status !== undefined) body.status = options.status
    if (options.stage !== undefined) body.stage = options.stage

    const { data, error, status, code } = await api.post<{ data: OrderBulkActionResult }>(
      '/orders/bulk',
      body,
      { signal: options.signal }
    )
    if (error) return { data: null, error: toServiceError(error, status, code) }
    return { data: data?.data ?? null, error: null }
  },

  async exportCsv(
    filters: OrderQueryParams,
    options: {
      scope: 'all' | 'filtered' | 'selected'
      columns: string[]
      ids?: string[]
      sortBy?: string
      sortDir?: string
      advancedFilter?: unknown
      signal?: AbortSignal
    }
  ): Promise<{ data: OrderExportResult | null; error: ServiceError | null }> {
    if (isMockMode) {
      return {
        data: null,
        error: { message: 'Server export is unavailable in mock mode.', code: 'export_mock_unavailable' },
      }
    }

    const query: Record<string, unknown> = {
      ...toArrayQuery(filters),
      sort_by: options.sortBy || 'created_at',
      sort_dir: options.sortDir || 'desc',
    }
    if (options.advancedFilter) {
      query.filter = options.advancedFilter
      delete query.filters
    }

    const { data, error, status, code } = await api.post<{ data: OrderExportResult }>(
      '/orders/export',
      {
        scope: options.scope,
        columns: options.columns,
        ids: options.ids,
        query,
      },
      { signal: options.signal }
    )
    return { data: data?.data ?? null, error: toServiceError(error, status, code) }
  },

  async getPropertyHistory(id: string, signal?: AbortSignal): Promise<{ data: OrderPropertyChangeItem[]; error: ServiceError | null }> {
    const { data, error, status, code } = await api.get<{ data: OrderPropertyChangeItem[] }>(
      `/orders/${id}/property-history`,
      undefined,
      { signal }
    )
    if (error) return { data: [], error: toServiceError(error, status, code) }
    return { data: data?.data ?? [], error: null }
  },

  async getAudit(id: string, signal?: AbortSignal): Promise<{ data: OrderAuditItem[]; error: ServiceError | null }> {
    const { data, error, status, code } = await api.get<{ data: OrderAuditItem[] }>(
      `/orders/${id}/audit`,
      undefined,
      { signal }
    )
    if (error) return { data: [], error: toServiceError(error, status, code) }
    return { data: data?.data ?? [], error: null }
  },
}
