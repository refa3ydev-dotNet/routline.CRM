import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { httpApi, resetApiSession, setApiWorkspace } from '@/lib/http-api'
import { ticketsService } from './tickets'

vi.mock('@/lib/api-mode', () => ({
  isMockMode: false,
}))

const sampleTicket = {
  id: 'ticket-1',
  subject: 'Billing invoice discrepancy',
  description: 'Customer reported double charge',
  status: 'open',
  priority: 'high',
  pipeline: 'Support Pipeline',
  source: 'email',
  category: 'Billing',
  resolution: null,
  assigned_teams: 'Support Team',
  customer_agent_ticket_status: null,
  close_date: null,
  last_closed_date: null,
  closed_at: null,
  owner_id: 'member-1',
  owner: { id: 'member-1', first_name: 'Nadia', last_name: 'Hassan' },
  owner_name: 'Nadia Hassan',
  contact_id: 'contact-1',
  contact: { id: 'contact-1', name: 'Salma Adel', subtitle: 'salma@example.com' },
  company_id: 'company-1',
  company: { id: 'company-1', name: 'Nile Tech', subtitle: 'niletech.io' },
  deal_id: null,
  deal: null,
  custom_fields: {},
  created_at: '2026-11-13T10:00:00.000Z',
  updated_at: '2026-11-13T10:00:00.000Z',
  version: 'AAAAAAAAAAA=',
}

let requestedUrl = ''
let sentMethod = ''
let sentHeaders: Headers | null = null
let sentBody = ''
let fetchSpy: ReturnType<typeof vi.fn>

beforeEach(async () => {
  resetApiSession()
  requestedUrl = ''
  sentMethod = ''
  sentHeaders = null
  sentBody = ''

  fetchSpy = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const method = init?.method || 'GET'
    const path = new URL(url, 'http://localhost').pathname

    if (path.endsWith('/auth/csrf')) {
      return Response.json({ data: { token: 'csrf-token-1' } })
    }
    if (path.endsWith('/auth/login')) {
      return Response.json({
        data: {
          access_token: 'access-token-1',
          expires_at: new Date(Date.now() + 60_000).toISOString(),
          token_type: 'Bearer',
        },
      })
    }

    requestedUrl = url
    sentMethod = method
    sentHeaders = new Headers(init?.headers)
    sentBody = typeof init?.body === 'string' ? init.body : ''

    if (method === 'GET' && path.endsWith('/tickets/filter-fields')) {
      return Response.json({
        data: {
          fields: [
            {
              key: 'status',
              label: 'Ticket status',
              group: 'Ticket information',
              type: 'enum',
              operators: ['equals', 'in'],
              available: true,
              reason: null,
            },
          ],
          pipelines: ['Support Pipeline'],
          categories: ['Billing', 'Technical'],
          date_presets: ['today', 'last_7_days'],
          time_zone: 'Africa/Cairo',
        },
      })
    }
    if (method === 'GET' && path.endsWith('/tickets/ticket-1/property-history')) {
      return Response.json({
        data: [
          {
            id: 'chg-1',
            property_key: 'status',
            old_value: 'open',
            new_value: 'resolved',
            changed_at: '2026-11-13T10:05:00.000Z',
            actor_member_id: 'member-1',
            actor_name: 'Nadia Hassan',
          },
        ],
      })
    }
    if (method === 'GET' && path.endsWith('/tickets/ticket-1/audit')) {
      return Response.json({
        data: [
          {
            id: 'aud-1',
            action: 'ticket_updated',
            summary: 'Updated status to resolved',
            actor_name: 'Nadia Hassan',
            created_at: '2026-11-13T10:05:00.000Z',
          },
        ],
      })
    }
    if (method === 'GET' && path.endsWith('/tickets/ticket-1')) {
      return Response.json({ data: sampleTicket })
    }
    if (method === 'POST' && path.endsWith('/tickets/search')) {
      return Response.json({
        data: [sampleTicket],
        meta: {
          page: 1,
          limit: 25,
          total: 1,
          view_total: 1,
          workspace_total: 1,
          workspace_today: '2026-11-13',
          counts: { all: 1, my: 1, unassigned: 0, open: 1, waiting: 0, closed: 0, duplicates: 0 },
        },
      })
    }
    if (method === 'POST' && path.endsWith('/tickets/bulk')) {
      return Response.json({
        data: { succeeded: 1, failed: 0, results: [{ id: 'ticket-1', ok: true, code: null }] },
      })
    }
    if (method === 'POST' && path.endsWith('/tickets/export')) {
      return Response.json({
        data: { file_name: 'tickets.csv', csv: 'subject,status\nBilling invoice discrepancy,open', count: 1 },
      })
    }
    if (method === 'POST' && path.endsWith('/tickets')) {
      return Response.json({ data: sampleTicket }, { status: 201 })
    }
    if (method === 'PATCH' && path.endsWith('/tickets/ticket-1')) {
      return Response.json({ data: { ...sampleTicket, status: 'resolved', version: 'BBBBBBBBBBB=' } })
    }
    if (method === 'DELETE' && path.endsWith('/tickets/ticket-1')) {
      return new Response(null, { status: 204 })
    }

    return Response.json({
      data: [sampleTicket],
      meta: {
        page: 2,
        limit: 100,
        total: 1,
        view_total: 1,
        workspace_total: 1,
        workspace_today: '2026-11-13',
        counts: { all: 1, my: 1, unassigned: 0, open: 1, waiting: 0, closed: 0, duplicates: 0 },
      },
    })
  })

  vi.stubGlobal('fetch', fetchSpy)
  await httpApi.post('/auth/login', { email: 'agent@example.com', password: 'Password123!' })
  setApiWorkspace('11111111-1111-1111-1111-111111111111')
  fetchSpy.mockClear()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('ticketsService', () => {
  it('lists tickets with pagination, clamped limit, sort, base_view, and filters', async () => {
    const result = await ticketsService.getAll({
      q: 'Billing',
      base_view: 'open',
      statuses: ['open', 'waiting'],
      priorities: ['high'],
      owner_ids: ['member-1', 'unassigned'],
      summary: 'open',
      page: 2,
      limit: 250,
      sort_by: 'subject',
      sort_dir: 'asc',
    })

    expect(result.error).toBeNull()
    expect(result.data).toHaveLength(1)
    expect(result.data[0].subject).toBe('Billing invoice discrepancy')
    expect(result.meta.counts?.open).toBe(1)
    expect(requestedUrl).toContain('q=Billing')
    expect(requestedUrl).toContain('base_view=open')
    expect(requestedUrl).toContain('status=open%2Cwaiting')
    expect(requestedUrl).toContain('priority=high')
    expect(requestedUrl).toContain('owner_ids=member-1')
    expect(requestedUrl).toContain('owner_unassigned=true')
    expect(requestedUrl).toContain('summary=open')
    expect(requestedUrl).toContain('page=2')
    expect(requestedUrl).toContain('limit=100')
    expect(requestedUrl).toContain('sort_by=subject')
    expect(requestedUrl).toContain('sort_dir=asc')
  })

  it('fetches single ticket and filter-fields metadata', async () => {
    const single = await ticketsService.getById('ticket-1')
    expect(single.error).toBeNull()
    expect(single.data?.id).toBe('ticket-1')

    const meta = await ticketsService.getFilterFields()
    expect(meta.fields[0].key).toBe('status')
    expect(meta.time_zone).toBe('Africa/Cairo')
  })

  it('creates ticket and forwards payload to POST /tickets', async () => {
    const res = await ticketsService.create({
      subject: 'Login failure',
      status: 'open',
      priority: 'urgent',
      pipeline: 'Support Pipeline',
      source: 'web',
      contact_id: 'contact-1',
    })
    expect(res.error).toBeNull()
    expect(res.data?.id).toBe('ticket-1')
    expect(sentMethod).toBe('POST')
    expect(sentBody).toContain('Login failure')
  })

  it('updates and deletes ticket with quoted If-Match header and fallback version fetch', async () => {
    const updatedExplicit = await ticketsService.update(
      'ticket-1',
      { status: 'resolved' },
      undefined,
      'AAAAAAAAAAA='
    )
    expect(updatedExplicit.error).toBeNull()
    expect(updatedExplicit.data?.version).toBe('BBBBBBBBBBB=')
    expect(sentMethod).toBe('PATCH')
    expect(sentHeaders?.get('If-Match')).toBe('"AAAAAAAAAAA="')

    fetchSpy.mockClear()
    const updatedViaFallback = await ticketsService.update(
      'ticket-1',
      { status: 'resolved' },
      '11111111-1111-1111-1111-111111111111'
    )
    expect(updatedViaFallback.error).toBeNull()
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(sentHeaders?.get('If-Match')).toBe('"AAAAAAAAAAA="')

    const deleted = await ticketsService.delete('ticket-1', undefined, 'BBBBBBBBBBB=')
    expect(deleted.error).toBeNull()
    expect(sentMethod).toBe('DELETE')
    expect(sentHeaders?.get('If-Match')).toBe('"BBBBBBBBBBB="')
  })

  it('runs advanced search, bulk update with versions, CSV export, property history, and audit', async () => {
    const searchRes = await ticketsService.advancedSearch({
      where: { op: 'and', rules: [{ field: 'status', operator: 'equals', value: 'open' }] },
      page: { number: 1, size: 500 },
    })
    expect(searchRes.data).toHaveLength(1)
    expect(sentBody).toContain('"size":100')

    const bulkRes = await ticketsService.bulk('update', ['ticket-1'], {
      fields: { status: 'resolved' },
      versions: { 'ticket-1': 'AAAAAAAAAAA=' },
    })
    expect(bulkRes.data?.succeeded).toBe(1)
    expect(sentBody).toContain('"action":"update"')
    expect(sentBody).toContain('"\\"AAAAAAAAAAA=\\""')

    const exportRes = await ticketsService.export(
      { base_view: 'open' },
      { scope: 'filtered', columns: ['subject', 'status'] }
    )
    expect(exportRes.data?.csv).toContain('Billing invoice discrepancy')
    expect(exportRes.data?.count).toBe(1)

    const historyRes = await ticketsService.getPropertyHistory('ticket-1')
    expect(historyRes.error).toBeNull()
    expect(historyRes.data).toHaveLength(1)

    const auditRes = await ticketsService.getAudit('ticket-1')
    expect(auditRes.error).toBeNull()
    expect(auditRes.data[0].action).toBe('ticket_updated')
  })
})
