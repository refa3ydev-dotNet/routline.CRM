import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { httpApi, resetApiSession, setApiWorkspace } from '@/lib/http-api'
import { defaultDealDefinition, decodeDealDefinition, encodeDealDefinition, definitionKey } from '@/lib/saved-deal-view'
import { savedViewsService } from './saved-views'

let sentTag: string | null
let mutations: number
let pages: number[]
beforeEach(async () => {
  sentTag = null; mutations = 0; pages = []
  vi.stubGlobal('fetch', vi.fn(async (url: string | URL, init: RequestInit = {}) => {
    const parsed = new URL(String(url), 'http://localhost'), path = parsed.pathname
    if (path.endsWith('/auth/csrf')) return Response.json({ data: { token: 'test-csrf' } })
    if (path.endsWith('/auth/login')) return Response.json({ data: { access_token: 'test-token', expires_at: '2099-01-01T00:00:00Z', token_type: 'Bearer' } })
    if (path.endsWith('/saved-views') && init.method === 'GET') {
      const page = Number(parsed.searchParams.get('page')); pages.push(page)
      return Response.json({ data: [{ id: `v${page}`, position: page, version: 'AAAAAAAAAAA=' }], meta: { total: 201 } })
    }
    if (init.method === 'GET') return Response.json({ data: { id: 'v1', version: 'BBBBBBBBBBB=' } })
    mutations++; sentTag = new Headers(init.headers).get('If-Match')
    return Response.json({ code: 'version_conflict', title: 'Stale view' }, { status: 412 })
  }))
  setApiWorkspace('workspace-a')
  await httpApi.post('/auth/login', {})
})
afterEach(() => { resetApiSession(); vi.unstubAllGlobals() })
it('reads every summary page without inventing definitions', async () => {
  const views = await savedViewsService.list()
  expect(pages).toEqual([1, 2, 3])
  expect(views.map(view => view.id)).toEqual(['v1', 'v2', 'v3'])
  expect(views[0].definition).toBeUndefined()
})
it.each(['update', 'delete'])('uses the displayed version for %s, regardless of later reads', async action => {
  const displayed = (await savedViewsService.list())[0]
  await savedViewsService.get(displayed.id)
  await expect(action === 'update' ? savedViewsService.update(displayed, { name: 'New' }) : savedViewsService.delete(displayed))
    .rejects.toMatchObject({ status: 412, code: 'version_conflict' })
  expect(sentTag).toBe('"AAAAAAAAAAA="')
  expect(mutations).toBe(1)
})
it('missing versions and nonfinite amounts never send a mutation', async () => {
  await expect(savedViewsService.update({ id: 'v1', version: '' }, { name: 'New' })).rejects.toMatchObject({ status: 428 })
  const definition = defaultDealDefinition(); definition.filters.amount_min = Number.NaN
  await expect(savedViewsService.create({ name: 'Bad amount', visibility: 'private', team_id: null, definition })).rejects.toMatchObject({ code: 'invalid_saved_view' })
  expect(mutations).toBe(0)
})
it('round trips presets, configuration and ordered columns independently of JSONB key order', () => {
  const definition = defaultDealDefinition('won')
  definition.pipeline_id = 'p'; definition.filters.close_date = 'last_30'; definition.filters.amount_min = 12.25
  definition.columns = ['select', 'title', 'internal_property', 'amount']
  const decoded = decodeDealDefinition(definition)
  const encoded = encodeDealDefinition({ filters: decoded.filters, baseView: definition.base_view, viewMode: definition.view_mode,
    pipelineId: definition.pipeline_id, summary: definition.filters.summary, sortBy: definition.sort.field,
    sortDir: definition.sort.direction, columns: definition.columns })
  expect(encoded).toEqual(definition)
  expect(definitionKey({ ...definition, sort: { direction: 'desc', field: 'created_at' } })).toBe(definitionKey(encoded))
})
