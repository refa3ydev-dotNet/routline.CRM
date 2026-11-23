import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { SavedView } from '@/services/saved-views'
import { defaultDealDefinition, type SavedDealDefinition } from '@/lib/saved-deal-view'

const mocks = vi.hoisted(() => ({ list: vi.fn(), get: vi.fn(), options: vi.fn(), update: vi.fn(), create: vi.fn(),
  remove: vi.fn(), reorder: vi.fn(), changed: () => {}, status: (_status: string) => {}, pipelines: vi.fn() }))
vi.mock('@/services/saved-views', () => ({ savedViewsService: { list: mocks.list, get: mocks.get, options: mocks.options,
  update: mocks.update, create: mocks.create, delete: mocks.remove, reorder: mocks.reorder } }))
vi.mock('@/services/pipelines', () => ({ pipelinesService: { list: mocks.pipelines, stages: async () => ({ data: [], error: null }) } }))
vi.mock('@/hooks/use-realtime-records', () => ({ useRealtimeRecords: (options: { onChange: () => void; onStatus: (status: string) => void }) => {
  mocks.changed = options.onChange; mocks.status = options.onStatus
} }))
import { useSavedDealViews } from './use-saved-deal-views'
let current: ReturnType<typeof useSavedDealViews>
let setSearch: (q: string) => void
let root: Root
let container: HTMLDivElement
let view: SavedView
let deferApply = false
function Harness() {
  const [activeId, select] = React.useState('all')
  const [definition, setDefinition] = React.useState<SavedDealDefinition>({ ...defaultDealDefinition(), view_mode: 'table' })
  const saved = useSavedDealViews({ workspaceId: 'w', activeId, definition, deferApply,
    apply: (_id, value) => setDefinition(value), select })
  React.useLayoutEffect(() => {
    current = saved
    setSearch = q => setDefinition(previous => ({ ...previous, filters: { ...previous.filters, q } }))
  })
  return <div>{activeId}:{definition.filters.q}:{String(saved.ready)}</div>
}
const flush = async (action: () => void = () => {}) => { await act(async () => { action(); await new Promise(resolve => setTimeout(resolve, 10)) }) }
beforeEach(async () => {
  vi.clearAllMocks()
  deferApply = false
  view = { id: 'v1', workspace_id: 'w', resource: 'deals', owner_member_id: 'm', name: 'Shared name', visibility: 'workspace', team_id: null,
    position: 1024, version: 'original', can_edit: true, can_delete: true,
    definition: { ...defaultDealDefinition(), view_mode: 'table' } }
  mocks.list.mockImplementation(async () => [view])
  mocks.get.mockImplementation(async () => structuredClone(view))
  mocks.options.mockResolvedValue({ can_create_private: true, can_share: false, teams: [] })
  mocks.pipelines.mockResolvedValue({ data: [], error: null })
  container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container)
  await flush(() => root.render(<Harness />))
})
afterEach(() => { act(() => root.unmount()); container.remove() })

it('loads a detail and refreshes a clean active configuration', async () => {
  await flush(() => current.select('v1'))
  expect(current.ready).toBe(true)
  expect(current.dirty).toBe(false)
  view = { ...view, version: 'remote', definition: { ...view.definition!, filters: { ...view.definition!.filters, q: 'remote search' } } }
  await flush(() => mocks.changed())
  expect(container.textContent).toContain('remote search')
  expect(current.active?.version).toBe('remote')
  expect(current.dirty).toBe(false)
})
it('preserves dirty drafts and original versions across invalidation, revocation and tab changes', async () => {
  await flush(() => current.select('v1'))
  await flush(() => setSearch('local draft'))
  expect(current.dirty).toBe(true)
  view = { ...view, version: 'remote' }
  await flush(() => { mocks.status('revoked'); mocks.changed() })
  expect(container.textContent).toContain('local draft')
  expect(current.conflict).toBe(true)
  expect(current.active?.version).toBe('original')
  await flush(() => current.select('all'))
  await flush(() => current.select('v1'))
  expect(container.textContent).toContain('local draft')
  expect(current.conflict).toBe(true)
  await flush(() => current.discard())
  expect(current.dirty).toBe(false)
  expect(current.active?.version).toBe('remote')
})
it('lost visibility clears the draft and returns to an unfiltered system view', async () => {
  await flush(() => current.select('v1'))
  await flush(() => setSearch('secret draft'))
  mocks.list.mockResolvedValue([])
  await flush(() => mocks.changed())
  expect(container.textContent).toBe('all::true')
  expect(current.active).toBeNull()
  expect(current.views).toEqual([])
})
it('missing saved references block records until an explicit repair', async () => {
  view.definition = { ...view.definition!, pipeline_id: 'removed' }
  await flush(() => current.select('v1'))
  expect(current.repair).toBe(true)
  expect(current.active?.definition?.pipeline_id).toBe('removed')
  await flush(() => current.repaired())
  expect(current.repair).toBe(false)
})
it('failed writes preserve the displayed baseline and do not retry or report success', async () => {
  await flush(() => current.select('v1'))
  mocks.update.mockRejectedValue({ message: 'Changed', status: 412, code: 'version_conflict' })
  let result = true
  await act(async () => { result = await current.update(current.active!, { name: 'Rename' }) })
  expect(result).toBe(false)
  expect(current.active?.name).toBe('Shared name')
  expect(mocks.update).toHaveBeenCalledTimes(1)
  expect(current.error?.code).toBe('version_conflict')
})
it('defers remote configuration changes during record edits but never defers lost access', async () => {
  await flush(() => current.select('v1'))
  deferApply = true
  await flush(() => root.render(<Harness />))
  view = { ...view, version: 'remote', definition: { ...view.definition!, filters: { ...view.definition!.filters, q: 'remote search' } } }
  await flush(() => mocks.changed())
  expect(container.textContent).not.toContain('remote search')
  deferApply = false
  await flush(() => root.render(<Harness />))
  expect(container.textContent).toContain('remote search')
  deferApply = true
  await flush(() => root.render(<Harness />))
  mocks.list.mockResolvedValue([])
  await flush(() => mocks.changed())
  expect(container.textContent).toBe('all::true')
})
it('prevents overlapping writes even before the busy state rerenders', async () => {
  await flush(() => current.select('v1'))
  mocks.update.mockResolvedValue(view)
  await act(async () => {
    const results = await Promise.all([current.update(view, { name: 'One' }), current.update(view, { name: 'Two' })])
    expect(results).toEqual([true, false])
  })
  expect(mocks.update).toHaveBeenCalledTimes(1)
})
it('a late detail cannot apply after the user chooses another tab', async () => {
  let resolve!: (value: SavedView) => void
  mocks.get.mockImplementationOnce(() => new Promise<SavedView>(done => { resolve = done }))
  await flush(() => current.select('v1'))
  await flush(() => current.select('won'))
  await flush(() => resolve(view))
  expect(container.textContent).toBe('won::true')
  expect(current.active).toBeNull()
})
