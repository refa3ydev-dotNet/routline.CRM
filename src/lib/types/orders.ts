import type { PaginationMeta, Profile, ServiceError, ServiceListResponse, ServiceResponse } from './crm'

export type OrderStatus = 'draft' | 'confirmed' | 'fulfilled' | 'cancelled'
export type OrderStage = 'new' | 'processing' | 'shipped' | 'delivered' | 'cancelled'

export interface OrderLinkedRecord {
  id: string
  name: string
  subtitle?: string | null
}

export interface OrderLineItem {
  id: string
  order_id: string
  product_id?: string | null
  name: string
  sku?: string | null
  description?: string | null
  quantity: number
  unit_price: number
  discount_percent: number
  discount?: number
  tax_rate: number
  subtotal: number
  allocated_discount: number
  tax_amount: number
  total: number
  position: number
  display_order?: number
  created_at: string
  updated_at: string
}

export interface OrderLineItemInput {
  id?: string
  product_id?: string | null
  name?: string | null
  sku?: string | null
  description?: string | null
  quantity: number
  unit_price?: number | null
  discount_percent?: number
  discount?: number
  tax_rate?: number
  position?: number
  display_order?: number
}

export interface Order {
  id: string
  workspace_id?: string
  type?: 'order'
  order_sequence: number
  order_number: string
  title: string
  order_name?: string
  status: OrderStatus | string
  stage: OrderStage | string
  order_date?: string | null
  due_date?: string | null
  closed_at?: string | null
  currency: string
  currency_minor_unit: number
  subtotal: number
  discount: number
  tax: number
  shipping: number
  total: number
  amount?: number
  billing_address?: string | null
  shipping_address?: string | null
  payment_terms?: string | null
  source?: string | null
  store?: string | null
  notes?: string | null
  owner_id?: string | null
  created_by_member_id?: string
  updated_by_member_id?: string | null
  created_by?: string | null
  assignee_id?: string | null
  owner?: Profile | null
  author?: Profile | null
  owner_name?: string | null
  author_name?: string | null
  contact_id?: string | null
  contact?: OrderLinkedRecord | null
  contact_name?: string | null
  company_id?: string | null
  company?: OrderLinkedRecord | null
  company_name?: string | null
  deal_id?: string | null
  deal?: OrderLinkedRecord | null
  deal_name?: string | null
  line_items: OrderLineItem[]
  custom_fields?: Record<string, unknown>
  metadata?: Record<string, unknown>
  created_at: string
  updated_at: string
  version: string
}

export type OrderRecord = Order
export type OrderWithLineItems = Order

export interface OrderScopeCounts {
  all: number
  total?: number
  my: number
  draft: number
  confirmed: number
  fulfilled: number
  cancelled: number
  unassigned: number
  open: number
}

export interface OrderCurrencyTotal {
  currency: string
  total_amount: number
  order_count: number
}

export interface OrderListMeta extends PaginationMeta {
  view_total?: number
  workspace_total?: number
  counts?: OrderScopeCounts
  summary?: OrderScopeCounts
  currency_totals?: OrderCurrencyTotal[]
  workspace_today?: string
}

export interface OrderListResult extends ServiceListResponse<Order> {
  meta: OrderListMeta
}

export interface OrderQueryParams {
  page?: number
  limit?: number
  q?: string
  search?: string
  sort_by?: string
  sort_dir?: 'asc' | 'desc'
  base_view?: 'all' | 'my' | 'draft' | 'confirmed' | 'fulfilled' | 'cancelled' | 'open' | 'unassigned' | string
  summary?: string | null
  status?: string[]
  stage?: string[]
  currency?: string[]
  payment_terms?: string[]
  source?: string[]
  owner_ids?: string[]
  owner_unassigned?: boolean
  total_min?: number
  total_max?: number
  order_date_from?: string
  order_date_to?: string
  due_date_from?: string
  due_date_to?: string
  created_from?: string
  created_to?: string
  contact_id?: string
  company_id?: string
  deal_id?: string
  filters?: string
  workspace_id?: string
}

export interface CreateOrderInput {
  title: string
  status?: OrderStatus | string
  stage?: OrderStage | string
  order_date?: string | null
  due_date?: string | null
  currency?: string
  discount?: number
  shipping?: number
  billing_address?: string | null
  shipping_address?: string | null
  payment_terms?: string | null
  source?: string | null
  notes?: string | null
  owner_id?: string | null
  contact_id?: string | null
  company_id?: string | null
  deal_id?: string | null
  line_items?: OrderLineItemInput[]
  custom_fields?: Record<string, unknown>
}

export type UpdateOrderInput = Partial<CreateOrderInput>

export interface ReplaceOrderLineItemsInput {
  line_items: OrderLineItemInput[]
  discount?: number
  shipping?: number
}

export type OrderBulkAction = 'assign_owner' | 'update_status' | 'update_stage' | 'delete'

export interface OrderBulkItemResult {
  id: string
  ok: boolean
  code?: string | null
  message?: string | null
}

export interface OrderBulkActionResult {
  succeeded: number
  failed: number
  results: OrderBulkItemResult[]
}

export interface OrderExportResult {
  file_name: string
  csv: string
  row_count: number
}

export interface OrderFilterOption {
  value: string
  label: string
}

export interface OrderFilterField {
  key: string
  label: string
  group: string
  type: string
  operators: string[]
  available: boolean
  reason: string | null
  storage_key?: string | null
  options?: OrderFilterOption[] | null
}

export interface OrderFilterMetadata {
  fields: OrderFilterField[]
  date_presets: string[]
  time_zone: string
}

export interface OrderPropertyChangeItem {
  id: string
  entity_type: string
  entity_id: string
  field_name: string
  old_value: string | null
  new_value: string | null
  changed_by_name?: string | null
  created_at: string
}

export interface OrderAuditItem {
  id: string
  entity_id: string
  action: string
  category: string
  subcategory: string
  user_name?: string | null
  created_at: string
  updated_at?: string | null
}

export type OrderServiceResponse<T> = ServiceResponse<T>
export type OrderServiceError = ServiceError
