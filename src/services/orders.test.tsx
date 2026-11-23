import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { httpApi, resetApiSession, setApiWorkspace } from '@/lib/http-api'

vi.mock('@/lib/api', async () => ({ api: (await import('@/lib/http-api')).httpApi }))

import { ordersService } from '@/services/orders'
import type { Order } from '@/lib/types/crm'

let sentHeaders: Headers | null = null
let sentMethod: string | null = null
let sentBody: string | null = null
let requestedUrl: string | null = null
let nextOrderGetError = false

const sampleOrder: Order = {
  id: 'ord-1',
  workspace_id: 'ws-1',
  order_sequence: 1,
  order_number: 'ORD-0001',
  title: 'Enterprise Subscription',
  status: 'confirmed',
  stage: 'processing',
  currency: 'USD',
  currency_minor_unit: 2,
  subtotal: 200,
  discount: 10,
  tax: 26.6,
  shipping: 15,
  total: 231.6,
  amount: 231.6,
  order_date: '2026-11-14',
  due_date: '2026-11-30',
  closed_at: null,
  payment_terms: 'Net 30',
  source: 'direct',
  billing_address: null,
  shipping_address: null,
  notes: null,
  owner_id: null,
  contact_id: null,
  company_id: null,
  deal_id: null,
  line_items: [
    {
      id: 'li-1',
      order_id: 'ord-1',
      product_id: null,
      name: 'License',
      sku: 'LIC-1',
      description: null,
      quantity: 2,
      unit_price: 100,
      discount_percent: 0,
      tax_rate: 14,
      subtotal: 200,
      allocated_discount: 10,
      tax_amount: 26.6,
      total: 216.6,
      position: 0,
      created_at: '2026-11-14T10:00:00Z',
      updated_at: '2026-11-14T10:00:00Z',
    },
  ],
  created_at: '2026-11-14T10:00:00Z',
  updated_at: '2026-11-14T10:00:00Z',
  version: 'AAAAAAAAAAA=',
}

beforeEach(async () => {
  sentHeaders = null
  sentMethod = null
  sentBody = null
  requestedUrl = null
  nextOrderGetError = false

  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string | URL, init: RequestInit = {}) => {
      requestedUrl = String(url)
      sentMethod = init.method || 'GET'
      sentHeaders = new Headers(init.headers)
      sentBody = init.body ? String(init.body) : null

      const path = new URL(String(url), 'http://localhost').pathname

      if (path.endsWith('/auth/csrf')) {
        return Response.json({ data: { token: 'test-csrf' } })
      }
      if (path.endsWith('/auth/login')) {
        return Response.json({
          data: { access_token: 'test-token', expires_at: '2099-01-01T00:00:00Z', token_type: 'Bearer' },
        })
      }
      if (sentMethod === 'GET' && path.endsWith('/orders') && nextOrderGetError) {
        return Response.json({ code: 'permission_denied', message: 'Denied' }, { status: 403 })
      }
      if (sentMethod === 'POST' && path.endsWith('/orders/search')) {
        return Response.json({
          data: [sampleOrder],
          meta: {
            page: 1,
            limit: 25,
            total: 1,
            view_total: 1,
            workspace_total: 1,
            counts: { all: 1, total: 1, my: 0, draft: 0, confirmed: 1, fulfilled: 0, cancelled: 0, unassigned: 1, open: 1 },
            currency_totals: [{ currency: 'USD', total_amount: 231.6, order_count: 1 }],
          },
        })
      }
      if (sentMethod === 'POST' && path.endsWith('/orders')) {
        return Response.json({ data: sampleOrder }, { status: 201 })
      }
      if (sentMethod === 'PUT' && path.endsWith('/orders/ord-1/line-items')) {
        return Response.json({ data: { ...sampleOrder, version: 'BBBBBBBBBBB=' } })
      }
      if (sentMethod === 'PATCH' && path.endsWith('/orders/ord-1')) {
        return Response.json({ data: { ...sampleOrder, title: 'Renamed Order', version: 'CCCCCCCCCCC=' } })
      }
      if (sentMethod === 'POST' && path.endsWith('/orders/bulk')) {
        return Response.json({
          data: {
            succeeded: 1,
            failed: 1,
            results: [
              { id: 'ord-1', ok: true },
              { id: 'ord-2', ok: false, code: 'invalid_state' },
            ],
          },
        })
      }
      if (sentMethod === 'POST' && path.endsWith('/orders/export')) {
        return Response.json({ data: { file_name: 'orders.csv', csv: '\uFEFFOrder Number,Title\r\nORD-0001,Enterprise\r\n', row_count: 1 } })
      }
      if (sentMethod === 'GET' && path.endsWith('/orders/ord-1/property-history')) {
        return Response.json({ data: [{ id: 'ph-1', property_key: 'status', changed_to: 'confirmed', changed_at: '2026-11-14T10:00:00Z' }] })
      }
      if (sentMethod === 'GET' && path.endsWith('/orders/ord-1/audit')) {
        return Response.json({ data: [{ id: 'au-1', action: 'Create', actor_name: 'Admin', changed_at: '2026-11-14T10:00:00Z' }] })
      }
      return Response.json({ data: sampleOrder })
    })
  )

  resetApiSession()
  setApiWorkspace('ws-1')
  await httpApi.post('/auth/login', {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  resetApiSession()
})

it('sanitizes create payload and line items without sending server-managed totals or order_number', async () => {
  const res = await ordersService.create({
    title: 'New Deal Order',
    currency: 'USD',
    amount: 999,
    subtotal: 999,
    tax: 99,
    total: 1098,
    order_number: 'FAKE-01',
    quote_id: 'q-1',
    line_items: [
      {
        name: 'Widget',
        quantity: 2,
        unit_price: 50,
        line_total: 999,
      } as never,
    ],
  } as never)

  expect(res.error).toBeNull()
  expect(res.data?.order_number).toBe('ORD-0001')
  const body = JSON.parse(sentBody || '{}')
  expect(body.title).toBe('New Deal Order')
  expect('amount' in body).toBe(false)
  expect('subtotal' in body).toBe(false)
  expect('tax' in body).toBe(false)
  expect('total' in body).toBe(false)
  expect('order_number' in body).toBe(false)
  expect('quote_id' in body).toBe(false)
  expect('line_total' in (body.line_items?.[0] ?? {})).toBe(false)
})

it('sends quoted If-Match for update and atomic replaceLineItems', async () => {
  const upd = await ordersService.update('ord-1', { title: 'Renamed Order' }, undefined, 'v-raw-1')
  expect(upd.error).toBeNull()
  expect(sentMethod).toBe('PATCH')
  expect(sentHeaders?.get('If-Match')).toBe('"v-raw-1"')

  const rep = await ordersService.replaceLineItems(
    'ord-1',
    { line_items: [{ name: 'Seat', quantity: 3, unit_price: 40 }], discount: 5, shipping: 10 },
    'v-raw-2'
  )
  expect(rep.error).toBeNull()
  expect(sentMethod).toBe('PUT')
  expect(requestedUrl).toContain('/orders/ord-1/line-items')
  expect(sentHeaders?.get('If-Match')).toBe('"v-raw-2"')
  const repBody = JSON.parse(sentBody || '{}')
  expect(repBody.discount).toBe(5)
  expect(repBody.shipping).toBe(10)
  expect(repBody.line_items).toHaveLength(1)
})

it('maps bulk versions record positionally matching ids and handles export/history/audit', async () => {
  const bulkRes = await ordersService.bulk('update_status', ['ord-1', 'ord-2'], {
    status: 'confirmed',
    versions: { 'ord-2': 'v2', 'ord-1': 'v1' },
  })
  expect(bulkRes.data?.succeeded).toBe(1)
  expect(bulkRes.data?.failed).toBe(1)
  const bulkBody = JSON.parse(sentBody || '{}')
  expect(bulkBody.versions).toEqual(['"v1"', '"v2"'])

  const exp = await ordersService.exportCsv(
    { q: '100%', status: ['confirmed'] },
    {
      scope: 'filtered',
      columns: ['order_number', 'title'],
    }
  )
  expect(exp.data?.csv).toContain('ORD-0001')
  const expBody = JSON.parse(sentBody || '{}')
  expect(expBody.scope).toBe('filtered')
  expect(expBody.query.q).toBe('100%')

  const hist = await ordersService.getPropertyHistory('ord-1')
  expect(hist.data).toHaveLength(1)
  const audit = await ordersService.getAudit('ord-1')
  expect(audit.data).toHaveLength(1)
})

it('returns structured error without falling back to mock data when HTTP request fails', async () => {
  nextOrderGetError = true
  const res = await ordersService.getAll({ page: 1, limit: 25 })
  expect(res.data).toEqual([])
  expect(res.error?.status).toBe(403)
  expect(res.error?.code).toBe('permission_denied')
})
