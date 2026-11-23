import { beforeEach, describe, expect, it, vi } from 'vitest'

const get = vi.hoisted(() => vi.fn())

vi.mock('@/lib/api', () => ({
  api: {
    get,
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    upload: vi.fn(),
    download: vi.fn(),
  },
}))

import { dealsService } from '@/services/deals'
import type { Deal } from '@/lib/types/crm'

const deal = (id: string, amount: number): Deal =>
  ({ id, title: id, amount, stage: 'new', stage_id: 'stage-a', probability: 10, created_at: '2026-01-01', updated_at: '2026-01-01' }) as Deal

const stage = (id: string) =>
  ({ id, pipeline_id: 'pipeline-a', code: 'new', name: 'New', stage_order: 1, category: 'open', probability: 10 })

const wireBoard = () => ({
  meta: {
    page: 1,
    limit: 20,
    total: 42,
    view_total: 40,
    workspace_total: 60,
    workspace_today: '2026-11-05',
    counts: { all: 42, mine: 7, won: 3, lost: 5 },
  },
  columns: [
    {
      stage: stage('stage-a'),
      count: 42,
      totals: [{ currency: 'USD', amount: 600, weighted: 300 }],
      items: [deal('deal-a', 100), deal('deal-b', 200)],
      next_page: 2,
    },
    { stage: stage('stage-b'), count: 0, totals: [], items: [], next_page: null },
  ],
})

describe('dealsService.board (real transport)', () => {
  beforeEach(() => {
    get.mockReset()
  })

  it('sends the shared filters with items_limit and board_stages and maps the wire columns', async () => {
    get.mockResolvedValue({ data: wireBoard(), error: null })
    const signal = new AbortController().signal

    const result = await dealsService.board(
      {
        search: 'acme',
        pipelineId: 'pipeline-a',
        ownerIds: ['member-1'],
        stageIds: ['stage-a'],
        amountMin: 5,
        summary: 'stages',
      },
      { itemsLimit: 20, boardStages: ['stage-a', 'stage-b'], sortBy: 'amount', sortDir: 'asc', signal }
    )

    expect(result.error).toBeNull()
    expect(get).toHaveBeenCalledWith('/deals/board', {
      q: 'acme',
      pipeline_id: 'pipeline-a',
      owner_ids: 'member-1',
      stage_ids: 'stage-a',
      amount_min: 5,
      items_limit: 20,
      board_stages: 'stage-a,stage-b',
      sort_by: 'amount',
      sort_dir: 'asc',
    }, { signal })

    // Page, limit and summary belong to the list endpoint; the board never sends them.
    const params = get.mock.calls[0][1] as Record<string, unknown>
    expect(params).not.toHaveProperty('page')
    expect(params).not.toHaveProperty('limit')
    expect(params).not.toHaveProperty('summary')

    // The meta is the list meta, so the tabs read the same numbers they always did.
    expect(result.meta.total).toBe(42)
    expect(result.meta.view_total).toBe(40)
    expect(result.meta.workspace_total).toBe(60)
    expect(result.meta.workspaceToday).toBe('2026-11-05')
    expect(result.meta.counts).toEqual({ all: 42, mine: 7, won: 3, lost: 5 })

    const [first, second] = result.columns
    expect(first.stage.id).toBe('stage-a')
    expect(first.count).toBe(42)
    expect(first.totals_by_currency).toEqual([{ currency: 'USD', amount: 600, weighted: 300 }])
    expect(first.items.map(row => row.id)).toEqual(['deal-a', 'deal-b'])
    expect(first.next_page).toBe(2)
    expect(second.count).toBe(0)
    expect(second.totals_by_currency).toEqual([])
    expect(second.next_page).toBeNull()
  })

  it('defaults items_limit and omits board_stages when the whole board is asked for', async () => {
    get.mockResolvedValue({ data: { ...wireBoard(), columns: [] }, error: null })

    const result = await dealsService.board({ pipelineId: 'pipeline-a' })

    expect(get).toHaveBeenCalledWith('/deals/board', expect.objectContaining({
      pipeline_id: 'pipeline-a',
      items_limit: 20,
      sort_by: 'created_at',
      sort_dir: 'desc',
    }), expect.anything())
    const params = get.mock.calls[0][1] as Record<string, unknown>
    expect(params).not.toHaveProperty('board_stages')
    expect(result.columns).toEqual([])
  })

  it('keeps the transport status and machine code when the board is refused', async () => {
    get.mockResolvedValue({ data: null, error: 'Pipeline is required.', status: 400, code: 'invalid_record' })

    const result = await dealsService.board({})

    expect(result.columns).toEqual([])
    expect(result.meta.total).toBe(0)
    expect(result.error).toEqual({ message: 'Pipeline is required.', status: 400, code: 'invalid_record' })
  })
})
