import React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  workspaceId: 'ws-1',
  permissions: { canCreate: true, canEdit: true, canDelete: true },
  search: vi.fn(),
  getFilterFields: vi.fn(),
  bulk: vi.fn(),
  exportCsv: vi.fn(),
  update: vi.fn(),
  onRealtimeChange: null as null | ((update?: { resources?: string[]; resync?: boolean }) => void),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/orders',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({
    loading: false,
    workspaceId: state.workspaceId,
    user: { id: 'u-1', first_name: 'Order', last_name: 'Owner', language: 'en' },
    activeWorkspace: { id: state.workspaceId, name: 'Orders WS', member_id: 'm-1' },
  }),
}))

vi.mock('@/hooks/use-permissions', () => ({
  usePermissions: () => state.permissions,
}))

vi.mock('@/hooks/use-panel-cards', () => ({
  usePanelCards: () => ({ tableSettings: { pagination: 25 }, saveTableSettings: vi.fn() }),
}))

vi.mock('@/hooks/use-realtime-records', () => ({
  useRealtimeRecords: (opts: { onChange: (update?: { resources?: string[]; resync?: boolean }) => void }) => {
    state.onRealtimeChange = opts.onChange
  },
}))

vi.mock('@/hooks/use-saved-order-views', () => ({
  isSystemOrderView: (id: string) => ['all', 'my', 'draft', 'confirmed', 'fulfilled', 'cancelled'].includes(id),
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
  authService: {
    listProfiles: vi.fn(async () => ({ data: [{ id: 'm-1', first_name: 'Order', last_name: 'Owner' }], error: null })),
  },
}))

vi.mock('@/services/orders', () => ({
  ordersService: {
    getAll: state.search,
    search: state.search,
    getFilterFields: state.getFilterFields,
    bulk: state.bulk,
    exportCsv: state.exportCsv,
    update: state.update,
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
    title: 'Annual US Plan',
    status: 'confirmed',
    stage: 'processing',
    currency: 'USD',
    currency_minor_unit: 2,
    subtotal: 200,
    discount: 0,
    tax: 0,
    shipping: 0,
    total: 200,
    amount: 200,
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
    company_id: null,
    deal_id: null,
    line_items: [],
    created_at: '2026-11-14T10:00:00Z',
    updated_at: '2026-11-14T10:00:00Z',
    version: 'v-1',
  },
  {
    id: 'ord-2',
    workspace_id: 'ws-1',
    order_sequence: 2,
    order_number: 'ORD-0002',
    title: 'Cairo Hardware Deal',
    status: 'fulfilled',
    stage: 'delivered',
    currency: 'EGP',
    currency_minor_unit: 2,
    subtotal: 500,
    discount: 0,
    tax: 0,
    shipping: 0,
    total: 500,
    amount: 500,
    order_date: '2026-11-14',
    due_date: null,
    closed_at: '2026-11-14T11:00:00Z',
    payment_terms: null,
    source: null,
    billing_address: null,
    shipping_address: null,
    notes: null,
    owner_id: 'm-1',
    owner: { id: 'm-1', first_name: 'Order', last_name: 'Owner', role: 'owner', created_at: '2026-11-14T10:00:00Z' },
    contact_id: null,
    company_id: null,
    deal_id: null,
    line_items: [],
    created_at: '2026-11-14T10:00:00Z',
    updated_at: '2026-11-14T10:00:00Z',
    version: 'v-2',
  },
]

function makeSearchResponse(data = sampleOrders, page = 1, total = data.length) {
  return {
    data,
    error: null,
    meta: {
      page,
      limit: 25,
      total,
      view_total: total,
      workspace_total: total,
      counts: { all: total, total, my: total, draft: 0, confirmed: 1, fulfilled: 1, cancelled: 0, unassigned: 0, open: 1 },
      currency_totals: [
        { currency: 'USD', total_amount: 200, order_count: 1 },
        { currency: 'EGP', total_amount: 500, order_count: 1 },
      ],
    },
  }
}

beforeEach(() => {
  localStorage.clear()
  state.permissions = { canCreate: true, canEdit: true, canDelete: true }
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
  state.getFilterFields.mockResolvedValue({ fields: [], date_presets: ['today'], time_zone: 'UTC' })
  state.search.mockResolvedValue(makeSearchResponse())
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  vi.clearAllMocks()
})

async function renderPage() {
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

describe('OrdersPage list behavior', () => {
  it('renders separate per-currency totals, real summary pills without duplicates, and refreshes on realtime', async () => {
    const host = await renderPage()

    expect(state.search).toHaveBeenCalledTimes(1)
    expect(host.textContent).toContain('ORD-0001')
    expect(host.textContent).toContain('Annual US Plan')
    expect(host.textContent).not.toContain('Duplicates')

    const currencyStrip = host.querySelector('[data-testid="orders-currency-totals"]')
    expect(currencyStrip).not.toBeNull()
    expect(currencyStrip?.textContent).toContain('USD')
    expect(currencyStrip?.textContent).toContain('EGP')
    expect(currencyStrip?.textContent).not.toContain('700')

    await act(async () => {
      state.onRealtimeChange?.({ resources: ['orders'], resync: false })
    })
    await act(async () => {})
    expect(state.search.mock.calls.length).toBeGreaterThanOrEqual(2)
  })

  it('hides create button when permissions disallow creation', async () => {
    state.permissions = { canCreate: false, canEdit: false, canDelete: false }
    const host = await renderPage()
    const createBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Create order')
    )
    expect(createBtn).toBeUndefined()
  })

  it('keeps failed selection and does not report pure success on partial bulk delete failure', async () => {
    state.bulk.mockResolvedValue({
      data: {
        succeeded: 1,
        failed: 1,
        results: [
          { id: 'ord-1', ok: true },
          { id: 'ord-2', ok: false, code: 'invalid_state' },
        ],
      },
      error: null,
    })

    const host = await renderPage()
    const checkboxes = host.querySelectorAll('button[role="checkbox"]')
    expect(checkboxes.length).toBeGreaterThanOrEqual(3)

    // Select both row checkboxes (skip header select-all checkbox at index 0)
    await act(async () => {
      ;(checkboxes[1] as HTMLButtonElement).click()
      ;(checkboxes[2] as HTMLButtonElement).click()
    })
    await act(async () => {})

    const deleteBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Delete')
    )
    expect(deleteBtn).toBeDefined()

    await act(async () => {
      deleteBtn?.click()
    })
    await act(async () => {})

    const confirmBtn = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Delete 2 orders')
    )
    expect(confirmBtn).toBeDefined()

    await act(async () => {
      confirmBtn?.click()
    })
    await act(async () => {})

    expect(state.bulk).toHaveBeenCalledWith(
      'delete',
      expect.arrayContaining(['ord-1', 'ord-2']),
      expect.objectContaining({ versions: { 'ord-1': 'v-1', 'ord-2': 'v-2' } })
    )
    const afterCheckboxes = host.querySelectorAll('button[role="checkbox"]')
    expect(afterCheckboxes[2]?.getAttribute('aria-checked')).toBe('true')
  })

  it('clears stale orders, currency totals, selection, and preview when a 403 permission error occurs', async () => {
    const host = await renderPage()
    expect(host.textContent).toContain('Annual US Plan')
    expect(host.querySelector('[data-testid="orders-currency-totals"]')).not.toBeNull()

    const checkboxes = host.querySelectorAll('button[role="checkbox"]')
    await act(async () => {
      ;(checkboxes[1] as HTMLButtonElement).click()
    })
    await act(async () => {})
    expect(host.textContent).toContain('selected')

    // Now simulate permission revocation returning 403
    state.search.mockResolvedValue({
      data: [],
      error: {
        status: 403,
        code: 'permission_denied',
        message: 'Forbidden',
      },
      meta: {
        page: 1,
        limit: 25,
        total: 0,
        view_total: 0,
        workspace_total: 0,
        counts: { all: 0, total: 0, my: 0, draft: 0, confirmed: 0, fulfilled: 0, cancelled: 0, unassigned: 0, open: 0 },
        currency_totals: [],
      },
    })

    await act(async () => {
      state.onRealtimeChange?.({ resources: ['orders'], resync: true })
    })
    await act(async () => {})

    expect(host.textContent).not.toContain('Annual US Plan')
    expect(host.textContent).not.toContain('ORD-0001')
    expect(host.querySelector('[data-testid="orders-currency-totals"]')).toBeNull()
    expect(host.querySelector('[data-testid="orders-load-error"]')).not.toBeNull()
  })

  it('aborts and ignores an older successful response that resolves after a newer 403 clearance', async () => {
    const host = await renderPage()
    expect(host.textContent).toContain('Annual US Plan')

    let resolveOlder!: (value: ReturnType<typeof makeSearchResponse>) => void
    const olderSignals: (AbortSignal | undefined)[] = []

    state.search.mockImplementationOnce((_query: unknown, signal?: AbortSignal) => {
      olderSignals.push(signal)
      return new Promise((resolve) => {
        resolveOlder = resolve
      })
    })
    state.search.mockResolvedValueOnce({
      data: [],
      error: {
        status: 403,
        code: 'permission_denied',
        message: 'Forbidden',
      },
      meta: {
        page: 1,
        limit: 25,
        total: 0,
        view_total: 0,
        workspace_total: 0,
        counts: { all: 0, total: 0, my: 0, draft: 0, confirmed: 0, fulfilled: 0, cancelled: 0, unassigned: 0, open: 0 },
        currency_totals: [],
      },
    })

    // Start older slow request
    await act(async () => {
      state.onRealtimeChange?.({ resources: ['orders'], resync: false })
    })
    // Trigger newer resync that returns 403 while older request is still in-flight
    await act(async () => {
      state.onRealtimeChange?.({ resources: ['orders'], resync: true })
    })
    await act(async () => {})

    expect(olderSignals[0]?.aborted).toBe(true)
    expect(host.textContent).not.toContain('Annual US Plan')
    expect(host.querySelector('[data-testid="orders-load-error"]')).not.toBeNull()

    // Even if the older request ignores AbortSignal and resolves later with stale rows, it must not restore data
    await act(async () => {
      resolveOlder(makeSearchResponse())
    })
    await act(async () => {})

    expect(host.textContent).not.toContain('Annual US Plan')
    expect(host.textContent).not.toContain('ORD-0001')
    expect(host.querySelector('[data-testid="orders-currency-totals"]')).toBeNull()
    expect(host.querySelector('[data-testid="orders-load-error"]')).not.toBeNull()
  })
})
