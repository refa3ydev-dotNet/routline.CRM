import { beforeEach, expect, it, vi } from 'vitest'
const post = vi.hoisted(() => vi.fn())
vi.mock('@/lib/api', () => ({ api: { post } }))
import { dealsService } from './deals'
beforeEach(() => post.mockReset())

it('exports the typed filters without pagination or translated values', async () => {
  post.mockResolvedValue({ data: { data: { file_name: 'deals.csv', csv: 'CSV', count: 75 } }, error: null })
  const result = await dealsService.export({ search: 'صفقة', baseView: 'mine', pipelineId: 'pipeline', stageIds: ['stage'], ownerIds: ['member'], summary: 'unassigned' },
    { scope: 'filtered', columns: ['title', 'currency'], sortBy: 'amount', sortDir: 'asc' })
  expect(post).toHaveBeenCalledWith('/deals/export', {
    scope: 'filtered', columns: ['title', 'currency'], ids: undefined,
    query: { q: 'صفقة', base_view: 'mine', pipeline_id: 'pipeline', stage_ids: ['stage'], owner_ids: ['member'], summary: 'unassigned', sort_by: 'amount', sort_dir: 'asc' },
  }, { signal: undefined })
  expect(result.data?.count).toBe(75)
})

it('preserves the server status and code without returning a fallback CSV', async () => {
  post.mockResolvedValue({ data: null, error: 'Limit exceeded', status: 413, code: 'export_limit_exceeded' })
  const result = await dealsService.export({}, { scope: 'all', columns: ['title'] })
  expect(result.data).toBeNull()
  expect(result.error).toMatchObject({ status: 413, code: 'export_limit_exceeded' })
})
