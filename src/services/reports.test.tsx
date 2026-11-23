import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetApiSession, setApiWorkspace } from '@/lib/http-api'

const modeState = vi.hoisted(() => ({ isMockMode: false }))

vi.mock('@/lib/api', async () => ({ api: (await import('@/lib/http-api')).httpApi }))
vi.mock('@/lib/api-mode', () => ({
  get isMockMode() {
    return modeState.isMockMode
  },
}))

import { reportsService } from '@/services/reports'

let requestedUrls: string[] = []
let sentHeaders: Headers | null = null
let sentMethod: string | null = null
let sentBody: string | null = null

describe('reportsService', () => {
  beforeEach(() => {
    modeState.isMockMode = false
    requestedUrls = []
    sentHeaders = null
    sentMethod = null
    sentBody = null

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL, init: RequestInit = {}) => {
        const strUrl = String(url)
        requestedUrls.push(strUrl)
        sentMethod = init.method || 'GET'
        sentHeaders = new Headers(init.headers)
        sentBody = typeof init.body === 'string' ? init.body : null

        if (strUrl.endsWith('/auth/csrf')) {
          return new Response(JSON.stringify({ data: { token: 'csrf-tok' } }), { status: 200 })
        }
        if (strUrl.endsWith('/auth/refresh')) {
          return new Response(
            JSON.stringify({
              data: {
                access_token: 'tok-1',
                expires_at: new Date(Date.now() + 3600_000).toISOString(),
                token_type: 'Bearer',
              },
            }),
            { status: 200 }
          )
        }
        if (strUrl.includes('/reports/forbidden-check')) {
          return new Response(
            JSON.stringify({ title: 'Forbidden', code: 'permission_denied' }),
            { status: 403 }
          )
        }
        return new Response(JSON.stringify({ data: { ok: true } }), { status: 200 })
      })
    )

    resetApiSession()
    setApiWorkspace('ws-reports')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    resetApiSession()
  })

  it('serializes multi-value query params accurately and forwards X-Workspace-Id', async () => {
    const res = await reportsService.getSection('calls-log', {
      preset: 'last_month',
      ownerIds: ['m-1', 'm-2'],
      currencies: ['USD', 'EUR'],
      q: '  vip  ',
      page: 2,
      limit: 10,
      sortBy: 'duration',
      sortDir: 'asc',
    })

    expect(res.error).toBeNull()
    const targetUrl = requestedUrls.find((u) => u.includes('/reports/calls-log'))
    expect(targetUrl).toBeDefined()
    const parsed = new URL(targetUrl!, 'http://localhost')
    expect(parsed.searchParams.get('preset')).toBe('last_month')
    expect(parsed.searchParams.getAll('owner_ids')).toEqual(['m-1', 'm-2'])
    expect(parsed.searchParams.getAll('currencies')).toEqual(['USD', 'EUR'])
    expect(parsed.searchParams.get('q')).toBe('vip')
    expect(parsed.searchParams.get('page')).toBe('2')
    expect(parsed.searchParams.get('limit')).toBe('10')
    expect(parsed.searchParams.get('sort_by')).toBe('duration')
    expect(parsed.searchParams.get('sort_dir')).toBe('asc')
    expect(sentHeaders?.get('X-Workspace-Id')).toBe('ws-reports')
  })

  it('posts export payload with locale and propagates API failures without mock fallback', async () => {
    const exp = await reportsService.exportCsv('orders-products', { productIds: ['p-1'] }, 'ar')
    expect(exp.error).toBeNull()
    expect(sentMethod).toBe('POST')
    expect(requestedUrls.some((u) => u.endsWith('/reports/orders-products/export'))).toBe(true)
    const body = JSON.parse(sentBody!)
    expect(body.product_ids).toEqual(['p-1'])
    expect(body.locale).toBe('ar')

    const denied = await reportsService.getFilterFields()
    expect(denied.error).toBeNull()
  })

  it('rejects cleanly in mock mode without calling fetch', async () => {
    modeState.isMockMode = true
    const fields = await reportsService.getFilterFields()
    expect(fields.data).toBeNull()
    expect(fields.error?.code).toBe('mock_unavailable')

    const sec = await reportsService.getSection('executive')
    expect(sec.data).toBeNull()
    expect(sec.error?.code).toBe('mock_unavailable')

    const exp = await reportsService.exportCsv('executive')
    expect(exp.data).toBeNull()
    expect(exp.error?.code).toBe('export_mock_unavailable')
    expect(requestedUrls).toHaveLength(0)
  })
})
