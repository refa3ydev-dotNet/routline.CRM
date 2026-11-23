/**
 * @deprecated Compatibility shim delegating to `@/services/orders`.
 * Prefer importing `ordersService` from `@/services/orders` directly.
 */
import { ordersService as canonicalOrdersService } from '@/services/orders'
import type {
  CreateOrderInput,
  Order,
  OrderLineItem,
  OrderLineItemInput,
  OrderWithLineItems,
  ServiceResponse,
  UpdateOrderInput,
} from '@/lib/types/crm'

export type { Order, OrderLineItem, OrderWithLineItems }

export const ordersService = {
  async list(_workspaceId?: string): Promise<Order[]> {
    const res = await canonicalOrdersService.getAll({ limit: 100 })
    if (res.error) throw new Error(res.error.message)
    return res.data
  },

  async get(id: string, workspaceId?: string): Promise<ServiceResponse<OrderWithLineItems>> {
    return canonicalOrdersService.getById(id, workspaceId)
  },

  async create(order: CreateOrderInput | Record<string, unknown>, lineItems: OrderLineItemInput[] = []): Promise<Order> {
    const payload = {
      ...order,
      ...(lineItems.length > 0 && !(order as { line_items?: unknown }).line_items ? { line_items: lineItems } : {}),
    }
    const res = await canonicalOrdersService.create(payload)
    if (res.error || !res.data) throw new Error(res.error?.message || 'Failed to create order')
    return res.data
  },

  async update(
    id: string,
    updates: UpdateOrderInput | Record<string, unknown>,
    workspaceIdOrVersion?: string,
    maybeVersion?: string
  ): Promise<Order> {
    const res = await canonicalOrdersService.update(id, updates, workspaceIdOrVersion, maybeVersion)
    if (res.error || !res.data) throw new Error(res.error?.message || 'Failed to update order')
    return res.data
  },

  async delete(id: string, workspaceIdOrVersion?: string, _actorOrVersion?: unknown): Promise<void> {
    const version = typeof _actorOrVersion === 'string' ? _actorOrVersion : workspaceIdOrVersion
    const res = await canonicalOrdersService.delete(id, version)
    if (res.error) throw new Error(res.error.message)
  },

  async upsertLineItems(orderId: string, items: OrderLineItemInput[], version?: string): Promise<Order> {
    const res = await canonicalOrdersService.replaceLineItems(orderId, { line_items: items }, version)
    if (res.error || !res.data) throw new Error(res.error?.message || 'Failed to update line items')
    return res.data
  },
}
