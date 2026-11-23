import React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  language: 'en' as 'en' | 'ar',
  search: vi.fn(),
  getFilterFields: vi.fn(),
  listProfiles: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/orders',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({
    loading: false,
    workspaceId: 'ws-1',
    user: { id: 'u-1', first_name: 'أحمد', last_name: 'سالم', language: state.language },
    activeWorkspace: { id: 'ws-1', name: 'Routine', member_id: 'm-1' },
  }),
}))

vi.mock('@/hooks/use-permissions', () => ({
  usePermissions: () => ({ canCreate: true, canEdit: true, canDelete: true }),
}))

vi.mock('@/hooks/use-panel-cards', () => ({
  usePanelCards: () => ({ tableSettings: { pagination: 25 }, saveTableSettings: vi.fn() }),
}))

vi.mock('@/hooks/use-realtime-records', () => ({
  useRealtimeRecords: () => {},
}))

vi.mock('@/hooks/use-saved-order-views', () => ({
  isSystemOrderView: () => true,
  useSavedOrderViews: () => ({
    views: [],
    activeId: 'all',
    active: null,
    dirty: false,
    conflict: false,
    busy: false,
    select: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    reorder: vi.fn(),
    discard: vi.fn(),
  }),
}))

vi.mock('@/services/auth', () => ({
  authService: { listProfiles: state.listProfiles },
}))

vi.mock('@/services/personal-profile', () => ({
  personalProfileService: {
    get: vi.fn(async () => ({ language: state.language })),
  },
}))

vi.mock('@/services/orders', () => ({
  ordersService: {
    getAll: state.search,
    search: state.search,
    getFilterFields: state.getFilterFields,
    bulk: vi.fn(),
    exportCsv: vi.fn(),
    update: vi.fn(),
  },
}))

vi.mock('@/components/orders/CreateOrderSheet', () => ({
  CreateOrderSheet: () => null,
}))

import OrdersPage from '@/app/orders/page'
import { SettingsLanguageProvider } from '@/components/settings/SettingsLanguageProvider'
import type { Order } from '@/lib/types/crm'

let dispose: (() => Promise<void>) | undefined

const sampleOrders: Order[] = [
  {
    id: 'ord-1',
    workspace_id: 'ws-1',
    order_sequence: 1,
    order_number: 'ORD-0001',
    title: 'اشتراك المؤسسات السنوي',
    status: 'draft',
    stage: 'new',
    currency: 'EGP',
    currency_minor_unit: 2,
    subtotal: 1200,
    discount: 0,
    tax: 0,
    shipping: 0,
    total: 1200,
    amount: 1200,
    order_date: '2026-11-14',
    due_date: null,
    closed_at: null,
    payment_terms: 'Net 30',
    source: 'direct',
    billing_address: null,
    shipping_address: null,
    notes: null,
    owner_id: 'm-1',
    owner: { id: 'm-1', first_name: 'أحمد', last_name: 'سالم', role: 'owner', created_at: '2026-11-14T10:00:00Z' },
    contact_id: null,
    company_id: null,
    deal_id: null,
    line_items: [],
    created_at: '2026-11-14T10:00:00Z',
    updated_at: '2026-11-14T10:00:00Z',
    version: 'v-1',
  },
]

beforeEach(() => {
  localStorage.clear()
  state.language = 'en'
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: () => ({
      matches: false,
      media: '',
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  })
  state.listProfiles.mockResolvedValue({
    data: [{ id: 'm-1', first_name: 'أحمد', last_name: 'سالم' }],
    error: null,
  })
  state.getFilterFields.mockResolvedValue({
    fields: [],
    date_presets: ['today'],
    time_zone: 'Africa/Cairo',
  })
  state.search.mockResolvedValue({
    data: sampleOrders,
    error: null,
    meta: {
      page: 1,
      limit: 25,
      total: 1,
      view_total: 1,
      workspace_total: 1,
      counts: { all: 1, total: 1, my: 1, draft: 1, confirmed: 0, fulfilled: 0, cancelled: 0, unassigned: 0, open: 1 },
      currency_totals: [{ currency: 'EGP', total_amount: 1200, order_count: 1 }],
    },
  })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  vi.clearAllMocks()
})

async function renderOrders(language: 'en' | 'ar') {
  state.language = language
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
        <OrdersPage />
      </SettingsLanguageProvider>
    )
  })
  await act(async () => {})
  return host
}

describe('OrdersPage Arabic and RTL localization', () => {
  it('renders readable English labels via codeLabel in LTR', async () => {
    const host = await renderOrders('en')
    const root = host.querySelector('[lang="en"][dir="ltr"]')
    expect(root).not.toBeNull()
    expect(host.textContent).toContain('Orders')
    expect(host.textContent).toContain('All orders')
    expect(host.textContent).toContain('Draft')
    expect(host.textContent).toContain('New')
    expect(host.textContent).not.toContain('order.status.')
    expect(host.textContent).not.toContain('order.stage.')
  })

  it('renders translated Arabic UI in RTL with Latin numerals and bdi isolation', async () => {
    const host = await renderOrders('ar')
    const root = host.querySelector('[lang="ar"][dir="rtl"]')
    expect(root).not.toBeNull()

    expect(host.textContent).toContain('الطلبات')
    expect(host.textContent).toContain('كل الطلبات')
    expect(host.textContent).toContain('طلباتي')
    expect(host.textContent).toContain('مسودة')
    expect(host.textContent).toContain('مؤكد')
    expect(host.textContent).toContain('مكتمل التنفيذ')
    expect(host.textContent).toContain('جديد')
    expect(host.textContent).toContain('إنشاء طلب')
    expect(host.textContent).toContain('الإجمالي حسب العملة')
    expect(host.textContent).toContain('ORD-0001')
    expect(host.textContent).not.toMatch(/[٠-٩]/)
    expect(host.querySelectorAll('bdi').length).toBeGreaterThanOrEqual(2)
  })
})
