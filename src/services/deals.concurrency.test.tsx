import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { httpApi, resetApiSession, setApiWorkspace } from '@/lib/http-api'
import { dealsService } from './deals'

let sentTag: string | null
let mutations: number

beforeEach(async () => {
  sentTag = null
  mutations = 0
  vi.stubGlobal('fetch', vi.fn(async (url: string | URL, init: RequestInit = {}) => {
    const path = new URL(String(url), 'http://localhost').pathname
    if (path.endsWith('/auth/csrf')) return Response.json({ data: { token: 'test-csrf' } })
    if (path.endsWith('/auth/login')) return Response.json({ data: {
      access_token: 'test-token', expires_at: '2099-01-01T00:00:00Z', token_type: 'Bearer',
    } })
    if (path.endsWith('/deals')) return Response.json({ data: [{ id: 'd1', amount: 100, version: 'AAAAAAAAAAA=' }], meta: { total: 1 } })
    if (init.method === 'GET') return Response.json({ data: { id: 'd1', amount: 200, version: 'BBBBBBBBBBB=' } })
    mutations++
    sentTag = new Headers(init.headers).get('If-Match')
    return Response.json({ code: 'version_conflict', title: 'Stale record' }, { status: 412 })
  }))
  setApiWorkspace('workspace-a')
  expect((await httpApi.post('/auth/login', {})).error).toBeNull()
})

afterEach(() => { resetApiSession(); vi.unstubAllGlobals() })

it.each(['update', 'move', 'delete'])('keeps the displayed revision for %s after a newer preview read', async action => {
  const displayed = (await dealsService.getAll()).data[0]
  await dealsService.getById('d1', 'workspace-a')
  const options = { ifMatch: `"${displayed.version}"` }
  const result = action === 'update'
    ? await dealsService.update(displayed.id, { amount: 150 }, 'workspace-a', options)
    : action === 'move'
      ? await dealsService.moveStage(displayed.id, { stage_id: 's2' }, 'user-a', 'workspace-a', options)
      : await dealsService.delete(displayed.id, 'workspace-a', options)
  expect(sentTag).toBe('"AAAAAAAAAAA="')
  expect(result.error).toMatchObject({ status: 412, code: 'version_conflict' })
})

it('requires a reload when the displayed row has no revision, even with a cached tag', async () => {
  await dealsService.getById('d1', 'workspace-a')
  const result = await dealsService.update('d1', { amount: 150 }, 'workspace-a', { ifMatch: undefined })
  expect(result.error).toMatchObject({ status: 428, code: 'version_required' })
  expect(mutations).toBe(0)
})
