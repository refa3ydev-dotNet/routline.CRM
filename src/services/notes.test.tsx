import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { httpApi, resetApiSession, setApiWorkspace } from '@/lib/http-api'
import { notesService } from './notes'

vi.mock('@/lib/api-mode', () => ({
  isMockMode: false,
}))

const sampleNote = {
  id: 'note-1',
  title: 'Follow up summary',
  content: '<p>Client requested proposal revision.</p>',
  plain_text: 'Client requested proposal revision.',
  owner_id: 'member-1',
  owner: { id: 'member-1', first_name: 'Nadia', last_name: 'Hassan' },
  author: { id: 'member-1', first_name: 'Nadia', last_name: 'Hassan' },
  contact_id: 'contact-1',
  contact: { id: 'contact-1', name: 'Salma Adel', subtitle: 'salma@example.com' },
  company_id: null,
  company: null,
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

    if (method === 'GET' && path.endsWith('/notes/filter-fields')) {
      return Response.json({
        data: {
          fields: [
            {
              key: 'plain_text',
              label: 'Content',
              group: 'Note information',
              type: 'text',
              operators: ['contains'],
              available: true,
              reason: null,
            },
          ],
          date_presets: ['today', 'last_7_days'],
          time_zone: 'Africa/Cairo',
        },
      })
    }
    if (method === 'GET' && path.endsWith('/notes/note-1/property-history')) {
      return Response.json({
        data: [
          {
            id: 'chg-1',
            property_key: 'title',
            old_value: 'Old title',
            new_value: 'Follow up summary',
            changed_at: '2026-11-13T10:05:00.000Z',
            actor_member_id: 'member-1',
            actor_name: 'Nadia Hassan',
          },
        ],
      })
    }
    if (method === 'GET' && path.endsWith('/notes/note-1/audit')) {
      return Response.json({
        data: [
          {
            id: 'aud-1',
            action: 'note_updated',
            actor_name: 'Nadia Hassan',
            occurred_at: '2026-11-13T10:05:00.000Z',
          },
        ],
      })
    }
    if (method === 'GET' && path.endsWith('/notes/note-1')) {
      return Response.json({ data: sampleNote })
    }
    if (method === 'GET' && path.endsWith('/notes')) {
      return Response.json({
        data: [sampleNote],
        meta: {
          page: 2,
          limit: 100,
          total: 1,
          view_total: 1,
          workspace_total: 1,
          counts: { all: 1, my: 1, linked: 1, unlinked: 0, duplicates: 0 },
        },
      })
    }
    if (method === 'POST' && path.endsWith('/notes')) {
      return Response.json({ data: sampleNote }, { status: 201 })
    }
    if (method === 'PATCH' && path.endsWith('/notes/note-1')) {
      return Response.json({
        data: { ...sampleNote, title: 'Updated summary', version: 'BBBBBBBBBBB=' },
      })
    }
    if (method === 'DELETE' && path.endsWith('/notes/note-1')) {
      return new Response(null, { status: 204 })
    }
    if (method === 'POST' && path.endsWith('/notes/search')) {
      return Response.json({
        data: [sampleNote],
        meta: {
          page: 1,
          limit: 25,
          total: 1,
          view_total: 1,
          workspace_total: 1,
          counts: { all: 1, my: 1, linked: 1, unlinked: 0, duplicates: 0 },
        },
      })
    }
    if (method === 'POST' && path.endsWith('/notes/bulk')) {
      return Response.json({
        data: { succeeded: 1, failed: 0, results: [{ id: 'note-1', ok: true, code: null }] },
      })
    }
    if (method === 'POST' && path.endsWith('/notes/export')) {
      return Response.json({
        data: {
          file_name: 'notes-export.csv',
          csv: 'title,plain_text\nFollow up summary,Client requested proposal revision.',
          count: 1,
        },
      })
    }

    return Response.json({ message: 'Not found' }, { status: 404 })
  })

  vi.stubGlobal('fetch', fetchSpy)
  setApiWorkspace('ws-1')
  await httpApi.post('/auth/login', {})
  fetchSpy.mockClear()
})

afterEach(() => {
  resetApiSession()
  vi.unstubAllGlobals()
})

describe('notesService', () => {
  it('lists notes with pagination, clamped limit, sort, base_view, and filters', async () => {
    const result = await notesService.getAll({
      q: 'Follow up',
      base_view: 'linked',
      linked: true,
      owner_ids: ['member-1'],
      page: 2,
      limit: 200,
      sort_by: 'title',
      sort_dir: 'asc',
    })

    expect(result.error).toBeNull()
    expect(result.data).toHaveLength(1)
    expect(result.data[0].title).toBe('Follow up summary')
    expect(result.meta.counts?.linked).toBe(1)
    expect(requestedUrl).toContain('q=Follow+up')
    expect(requestedUrl).toContain('base_view=linked')
    expect(requestedUrl).toContain('linked=true')
    expect(requestedUrl).toContain('owner_ids=member-1')
    expect(requestedUrl).toContain('page=2')
    expect(requestedUrl).toContain('limit=100')
    expect(requestedUrl).toContain('sort_by=title')
    expect(requestedUrl).toContain('sort_dir=asc')
  })

  it('returns empty list without calling backend when ticket_id is passed', async () => {
    const result = await notesService.getAll({ ticket_id: 'ticket-1', limit: 200 })
    expect(result.data).toEqual([])
    expect(result.error).toBeNull()
    expect(result.meta.limit).toBe(100)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('fetches single note and filter-fields metadata', async () => {
    const single = await notesService.getById('note-1')
    expect(single.error).toBeNull()
    expect(single.data?.id).toBe('note-1')

    const meta = await notesService.getFilterFields()
    expect(meta.fields[0].key).toBe('plain_text')
    expect(meta.time_zone).toBe('Africa/Cairo')
  })

  it('creates note and forwards payload to POST /notes', async () => {
    const res = await notesService.create({
      title: 'Intro note',
      content: '<p>Details</p>',
      contact_id: 'contact-1',
    })
    expect(res.error).toBeNull()
    expect(res.data?.id).toBe('note-1')
    expect(sentMethod).toBe('POST')
    expect(sentBody).toContain('Intro note')
  })

  it('updates and deletes note with quoted If-Match header and fallback version fetch', async () => {
    const updatedExplicit = await notesService.update(
      'note-1',
      { title: 'Updated summary' },
      undefined,
      'AAAAAAAAAAA='
    )
    expect(updatedExplicit.error).toBeNull()
    expect(updatedExplicit.data?.version).toBe('BBBBBBBBBBB=')
    expect(sentMethod).toBe('PATCH')
    expect(sentHeaders?.get('If-Match')).toBe('"AAAAAAAAAAA="')

    fetchSpy.mockClear()
    const updatedViaFallback = await notesService.update(
      'note-1',
      { title: 'Fallback edit' },
      '11111111-1111-1111-1111-111111111111'
    )
    expect(updatedViaFallback.error).toBeNull()
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(sentHeaders?.get('If-Match')).toBe('"AAAAAAAAAAA="')

    const deleted = await notesService.delete('note-1', undefined, 'BBBBBBBBBBB=')
    expect(deleted.error).toBeNull()
    expect(sentMethod).toBe('DELETE')
    expect(sentHeaders?.get('If-Match')).toBe('"BBBBBBBBBBB="')
  })

  it('runs advanced search, bulk update with versions, CSV export, property history, and audit', async () => {
    const searchRes = await notesService.advancedSearch({
      where: { op: 'and', rules: [{ field: 'plain_text', operator: 'contains', value: 'proposal' }] },
    })
    expect(searchRes.data).toHaveLength(1)

    const bulkRes = await notesService.bulk('assign', ['note-1'], {
      ownerId: 'member-1',
      versions: { 'note-1': 'AAAAAAAAAAA=' },
    })
    expect(bulkRes.data?.succeeded).toBe(1)
    expect(sentBody).toContain('"action":"assign"')
    expect(sentBody).toContain('"\\"AAAAAAAAAAA=\\""')

    const exportRes = await notesService.export(
      { base_view: 'linked' },
      { scope: 'filtered', columns: ['title', 'plain_text'] }
    )
    expect(exportRes.data?.csv).toContain('Follow up summary')
    expect(exportRes.data?.count).toBe(1)

    const historyRes = await notesService.getPropertyHistory('note-1')
    expect(historyRes.error).toBeNull()
    expect(historyRes.data).toHaveLength(1)

    const auditRes = await notesService.getAudit('note-1')
    expect(auditRes.error).toBeNull()
    expect(auditRes.data[0].action).toBe('note_updated')
  })
})
