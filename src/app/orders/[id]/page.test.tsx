import React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  getById: vi.fn(),
  update: vi.fn(),
  replaceLineItems: vi.fn(),
  deleteOrder: vi.fn(),
  getAudit: vi.fn(),
  onRealtimeChange: null as null | (() => void),
}))

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'ord-1' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/orders/ord-1',
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({
    loading: false,
    workspaceId: 'ws-1',
    user: { id: 'u-1', first_name: 'Order', last_name: 'Owner', language: 'en' },
    activeWorkspace: { id: 'ws-1', name: 'Orders WS', member_id: 'm-1' },
  }),
}))

vi.mock('@/hooks/use-permissions', () => ({
  usePermissions: () => ({ canCreate: true, canEdit: true, canDelete: true }),
}))

// The overview columns are ordered by the server layout; expose the default regions so the page's
// save/lock contracts remain under test.
vi.mock('@/hooks/use-record-page-layout', () => ({
  useRecordPageLayout: () => ({
    draft: [
      { id: 'main', cards: ['order-details', 'line-items'].map((id) => ({ id, enabled: true })) },
      { id: 'sidebar', cards: ['associations', 'metadata', 'activities'].map((id) => ({ id, enabled: true })) },
    ],
  }),
}))

vi.mock('@/hooks/use-realtime-records', () => ({
  useRealtimeRecords: (opts: { onChange: () => void }) => {
    state.onRealtimeChange = opts.onChange
  },
}))

vi.mock('@/services/orders', () => ({
  ordersService: {
    getById: state.getById,
    update: state.update,
    replaceLineItems: state.replaceLineItems,
    delete: state.deleteOrder,
    getAudit: state.getAudit,
  },
}))

vi.mock('@/services/auth', () => ({
  authService: { listProfiles: vi.fn(async () => ({ data: [{ id: 'm-1', first_name: 'Order', last_name: 'Owner' }], error: null })) },
}))
vi.mock('@/services/currencies', () => ({
  currenciesService: { list: vi.fn(async () => [{ code: 'USD', name: 'US Dollar', symbol: '$', minor_unit: 2 }]) },
}))
vi.mock('@/services/contacts', () => ({
  contactsService: { getAll: vi.fn(async () => ({ data: [], error: null })) },
}))
vi.mock('@/services/companies', () => ({
  companiesService: { getAll: vi.fn(async () => ({ data: [], error: null })) },
}))
vi.mock('@/services/deals', () => ({
  dealsService: { getAll: vi.fn(async () => ({ data: [], error: null })) },
}))
vi.mock('@/services/products', () => ({
  productsService: { getAll: vi.fn(async () => ({ data: [], error: null })) },
}))

import OrderDetailPage from '@/app/orders/[id]/page'
import { SettingsLanguageProvider } from '@/components/settings/SettingsLanguageProvider'
import type { Order } from '@/lib/types/crm'

let dispose: (() => Promise<void>) | undefined

const redactedOrder: Order = {
  id: 'ord-1',
  workspace_id: 'ws-1',
  order_sequence: 1,
  order_number: 'ORD-0001',
  title: 'Partner License',
  status: 'confirmed',
  stage: 'processing',
  currency: 'USD',
  currency_minor_unit: 2,
  subtotal: 200,
  discount: 0,
  tax: 0,
  shipping: 10,
  total: 210,
  amount: 210,
  order_date: '2026-11-14',
  due_date: null,
  closed_at: null,
  payment_terms: 'Net 30',
  source: 'direct',
  billing_address: null,
  shipping_address: null,
  notes: null,
  owner_id: 'm-1',
  owner: { id: 'm-1', first_name: 'Order', last_name: 'Owner', role: 'owner', created_at: '2026-11-14T10:00:00Z' },
  contact_id: null,
  contact: null,
  company_id: null,
  company: null,
  deal_id: null,
  deal: null,
  line_items: [
    {
      id: 'li-1',
      order_id: 'ord-1',
      product_id: null,
      name: 'Core Seat',
      sku: 'SEAT-1',
      description: null,
      quantity: 2,
      unit_price: 100,
      discount_percent: 0,
      tax_rate: 0,
      subtotal: 200,
      allocated_discount: 0,
      tax_amount: 0,
      total: 200,
      position: 0,
      created_at: '2026-11-14T10:00:00Z',
      updated_at: '2026-11-14T10:00:00Z',
    },
  ],
  created_at: '2026-11-14T10:00:00Z',
  updated_at: '2026-11-14T10:00:00Z',
  version: 'v-1',
}

beforeEach(() => {
  localStorage.clear()
  state.getById.mockResolvedValue({ data: redactedOrder, error: null })
  state.getAudit.mockResolvedValue({ data: [], error: null })
  state.update.mockResolvedValue({
    data: { ...redactedOrder, title: 'Updated Order Title', version: 'v-2' },
    error: null,
  })
  state.replaceLineItems.mockResolvedValue({
    data: { ...redactedOrder, total: 310, subtotal: 300, version: 'v-2' },
    error: null,
  })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  vi.clearAllMocks()
})

async function renderDetail() {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  dispose = async () => {
    await act(async () => root.unmount())
    host.remove()
  }
  await act(async () => {
    root.render(
      <SettingsLanguageProvider scoped={false}>
        <OrderDetailPage />
      </SettingsLanguageProvider>
    )
  })
  await act(async () => {})
  return host
}

describe('OrderDetailPage integrity and locking', () => {
  it('omits unchanged redacted link fields when saving only a title edit and shows Reload banner on realtime conflict', async () => {
    const host = await renderDetail()

    const titleInput = host.querySelector('input') as HTMLInputElement | null
    expect(titleInput).not.toBeNull()

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(titleInput, 'Updated Order Title')
      titleInput?.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => {})

    await act(async () => {
      state.onRealtimeChange?.()
    })
    await act(async () => {})
    const conflictBanner = host.querySelector('[role="alert"]')
    expect(conflictBanner).not.toBeNull()
    expect(conflictBanner?.textContent).toContain('Reload')
    expect(titleInput?.value).toBe('Updated Order Title')

    const saveBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Save changes')
    )
    expect(saveBtn).toBeDefined()

    await act(async () => {
      saveBtn?.click()
    })
    await act(async () => {})

    expect(state.update).toHaveBeenCalledTimes(1)
    const payload = state.update.mock.calls[0][1] as Record<string, unknown>
    expect(payload.title).toBe('Updated Order Title')
    expect('contact_id' in payload).toBe(false)
    expect('company_id' in payload).toBe(false)
    expect('deal_id' in payload).toBe(false)
  })

  it('locks financial and line item controls when order status is fulfilled', async () => {
    state.getById.mockResolvedValue({
      data: { ...redactedOrder, status: 'fulfilled', stage: 'delivered', closed_at: '2026-11-14T12:00:00Z' },
      error: null,
    })

    const host = await renderDetail()
    expect(host.querySelector('[data-testid="order-terminal-lock-banner"]')).not.toBeNull()
    expect(host.textContent).toContain('Locked')

    const addLineBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Add line item')
    )
    expect(addLineBtn).toBeUndefined()
  })
})
