import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Deal, PipelineStage } from '@/lib/types/crm'
import { defaultDealDefinition } from '@/lib/saved-deal-view'

const state = vi.hoisted(() => ({
  list: vi.fn(),
  stages: vi.fn(),
  query: vi.fn(),
  board: vi.fn(),
  moveStage: vi.fn(),
  savedList: vi.fn(),
  savedGet: vi.fn(),
  workspaceId: 'workspace-a',
}))

vi.mock('next/dynamic', () => ({ default: () => () => null }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }))
vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ workspaceId: state.workspaceId, user: { id: 'user-a' }, loading: false }),
}))
vi.mock('@/hooks/use-permissions', () => ({ usePermissions: () => ({ canCreate: true, canEdit: true }) }))
vi.mock('@/hooks/use-properties', () => ({ useProperties: () => ({ properties: [] }) }))
vi.mock('@/hooks/use-panel-cards', () => ({ usePanelCards: () => ({ tableSettings: { pagination: 25 }, saveTableSettings: vi.fn() }) }))
vi.mock('@/components/settings/SettingsLanguageProvider', () => ({ useSettingsLanguage: () => ({ language: 'ar', dir: 'rtl' }) }))
vi.mock('@/services/auth', () => ({ authService: { listProfiles: async () => ({ data: [{ id: 'member-a', first_name: 'Alice', last_name: '' }] }) } }))
vi.mock('@/services/pipelines', () => ({ pipelinesService: { list: state.list, stages: state.stages } }))
vi.mock('@/services/deals', () => ({ dealsService: { getAll: state.query, board: state.board, moveStage: state.moveStage } }))
vi.mock('@/services/saved-views', () => ({ savedViewsService: {
  list: state.savedList, get: state.savedGet,
  options: async () => ({ can_create_private: true, can_share: false, teams: [] }),
} }))
vi.mock('@/lib/audit', () => ({ logAudit: vi.fn() }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))
vi.mock('./DealsPageHeader', () => ({ DealsPageHeader: ({ setActiveTab }: { setActiveTab: (id: string) => void }) =>
  <><button data-testid="my-tab" onClick={() => setActiveTab('my')}>My deals</button>
    <button data-testid="saved-tab" onClick={() => setActiveTab('saved')}>Saved view</button></> }))
vi.mock('./DealsTableView', () => ({ DealsTableView: ({ serverPagination }: { serverPagination: { onPageChange: (page: number) => void } }) =>
  <div data-testid="table"><button data-testid="next-page" onClick={() => serverPagination.onPageChange(2)}>Next</button></div> }))
vi.mock('@/components/crm/CrmFilterSidebar', () => ({ CrmFilterSidebar: ({ onAddAdvancedFilter }: {
  onAddAdvancedFilter: (filter: { property: string; operator: string; value: string }) => void
}) => <button data-testid="unsupported" onClick={() => onAddAdvancedFilter({ property: 'unsupported', operator: 'is_known', value: '' })}>Unsupported filter</button> }))
vi.mock('@/components/crm/CrmColumnEditor', () => ({ CrmColumnEditor: () => null }))
vi.mock('@/components/crm/ExportSlideOver', () => ({ ExportSlideOver: () => null }))
vi.mock('@/components/crm/SummaryStatsBar', () => ({ SummaryStatsBar: () => null }))

type Option = { value: string; label: string }
type ActiveFilter = { id: string; options?: Option[]; onChange: (value: string[] | string) => void }
vi.mock('@/components/crm/CrmFilterBar', () => ({
  CrmFilterBar: ({ activeFilters, onPipelineChange, onViewModeChange }: {
    activeFilters: ActiveFilter[]
    onPipelineChange: (id?: string) => void
    onViewModeChange: (mode: 'table' | 'board') => void
  }) => {
    const stageFilter = activeFilters.find(filter => filter.id === 'stage')
    const ownerFilter = activeFilters.find(filter => filter.id === 'owner')
    const dateFilter = activeFilters.find(filter => filter.id === 'closeDate')
    return <div>
      <button data-testid="all" onClick={() => onPipelineChange()}>All</button>
      <button data-testid="pipeline-b" onClick={() => onPipelineChange('pipeline-b')}>Pipeline B</button>
      <button data-testid="table-mode" onClick={() => onViewModeChange('table')}>Table</button>
      <button data-testid="last-seven" onClick={() => dateFilter?.onChange('last_7_days')}>Last seven</button>
      {ownerFilter?.options?.map(option => <button key={option.value} data-testid={`owner-${option.value}`} onClick={() => ownerFilter.onChange([option.value])}>{option.label}</button>)}
      {stageFilter?.options?.map(option => <button key={option.value} data-testid={`filter-${option.value}`} onClick={() => stageFilter.onChange([option.value])}>{option.label}</button>)}
    </div>
  },
}))

vi.mock('./DealsBoardView', () => ({
  DealsBoardView: ({ boardColumns, filteredData, onDragEnd }: {
    boardColumns: { id: string; label: string }[]
    filteredData: Deal[]
    onDragEnd: (result: { active: string; over: string; overColumn: string }) => void
  }) => <div data-testid="board">
    {boardColumns.map(column => <span key={column.id} data-testid={`column-${column.id}`}>{column.label}</span>)}
    {filteredData.map(deal => <span key={deal.id} data-testid={`deal-${deal.id}`}>{deal.stage_id}</span>)}
    <button data-testid="move" onClick={() => onDragEnd({ active: 'deal-b', over: 'stage-b-next', overColumn: 'stage-b-next' })}>Move</button>
  </div>,
}))

import { invalidatePipelinesCache } from '@/hooks/use-pipelines'
import DealsPage from './page'

const stages: Record<string, PipelineStage[]> = {
  'pipeline-a': [
    { id: 'stage-a', pipeline_id: 'pipeline-a', code: 'new', name: 'New', stage_order: 1, category: 'open', probability: 10 },
  ],
  'pipeline-b': [
    { id: 'stage-b', pipeline_id: 'pipeline-b', code: 'new', name: 'Custom name', stage_order: 1, category: 'open', probability: 10 },
    { id: 'stage-b-next', pipeline_id: 'pipeline-b', code: 'qualified', name: 'Qualified', stage_order: 2, category: 'open', probability: 25 },
  ],
}

describe('Deals pipeline selection', () => {
  let container: HTMLDivElement
  let root: Root

  const click = async (id: string) => {
    const button = container.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)
    expect(button).not.toBeNull()
    await act(async () => { button!.click() })
  }

  beforeEach(() => {
    localStorage.clear()
    state.workspaceId = 'workspace-a'
    state.savedList.mockReset().mockResolvedValue([])
    state.savedGet.mockReset()
    invalidatePipelinesCache()
    state.list.mockReset().mockResolvedValue({ data: [
      { id: 'pipeline-a', name: 'A', is_default: true },
      { id: 'pipeline-b', name: 'B', is_default: false },
    ], error: null })
    state.stages.mockReset().mockImplementation(async (id: string) => ({ data: stages[id], error: null }))
    state.moveStage.mockReset().mockResolvedValue({ data: null, error: { message: 'conflict' } })
    state.query.mockReset().mockImplementation(async (filters: { pipelineId?: string }) => ({
      data: [{ id: filters.pipelineId === 'pipeline-b' ? 'deal-b' : 'deal-a', title: 'Deal', stage: 'new',
        stage_id: filters.pipelineId === 'pipeline-b' ? 'stage-b' : 'stage-a', amount: 10, created_at: '2026-01-01', version: 'AAAAAAAAAAA=' }],
      error: null,
      meta: { page: 1, limit: 25, total: 1, workspaceTotal: 2, workspaceToday: '2026-11-05', counts: { all: 1, mine: 0, won: 0, lost: 0 } },
      summary: null,
    }))
    // The board fetches its own endpoint; it delegates to the same list mock so each test's
    // filter assertions keep describing the request the page actually sent.
    state.board.mockReset().mockImplementation(async (filters: unknown, options: unknown) => {
      const list = await state.query(filters, options)
      const rows = (list?.data ?? []) as Array<{ stage_id?: string; amount?: number }>
      const byStage = new Map<string, typeof rows>()
      for (const row of rows) {
        const key = row.stage_id ?? ''
        const bucket = byStage.get(key)
        if (bucket) bucket.push(row)
        else byStage.set(key, [row])
      }
      return {
        meta: list?.meta,
        columns: [...byStage].map(([stageId, items]) => ({
          stage: { id: stageId },
          count: items.length,
          totals_by_currency: [{ currency: 'USD', amount: items.reduce((sum, row) => sum + (row.amount ?? 0), 0), weighted: 0 }],
          items,
          next_page: null,
        })),
        error: list?.error ?? null,
      }
    })
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    invalidatePipelinesCache()
  })

  it('uses stage IDs, switches the board pipeline, and keeps custom names', async () => {
    await act(async () => { root.render(<DealsPage />) })
    expect(state.query).toHaveBeenLastCalledWith(expect.objectContaining({ pipelineId: 'pipeline-a' }), expect.anything())
    expect(container.querySelector('[data-testid="column-stage-a"]')?.textContent).toBe('جديدة')

    await click('filter-stage-a')
    expect(state.query).toHaveBeenLastCalledWith(expect.objectContaining({ stageIds: ['stage-a'] }), expect.anything())

    await click('pipeline-b')
    expect(state.query).toHaveBeenLastCalledWith(expect.objectContaining({ pipelineId: 'pipeline-b', stageIds: undefined }), expect.anything())
    expect(container.querySelector('[data-testid="column-stage-a"]')).toBeNull()
    expect(container.querySelector('[data-testid="column-stage-b"]')?.textContent).toBe('Custom name')

    await click('move')
    expect(state.moveStage).toHaveBeenCalledWith('deal-b', { stage_id: 'stage-b-next' }, 'user-a', 'workspace-a',
      { ifMatch: '"AAAAAAAAAAA="' })
    expect(container.querySelector('[data-testid="deal-deal-b"]')?.textContent).toBe('stage-b')

    await click('all')
    await click('table-mode')
    expect(state.query).toHaveBeenLastCalledWith(expect.objectContaining({ pipelineId: undefined }), expect.anything())
  })

  it('shows a retry when pipeline loading fails', async () => {
    state.list.mockReset().mockResolvedValueOnce({ data: null, error: { message: 'unavailable' } })
      .mockResolvedValueOnce({ data: [{ id: 'pipeline-a', name: 'A', is_default: true }], error: null })
    await act(async () => { root.render(<DealsPage />) })
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('تعذر تحميل مسارات العمل')
    expect(state.query).not.toHaveBeenCalled()

    const retry = container.querySelector<HTMLButtonElement>('[role="alert"] button')!
    await act(async () => { retry.click() })
    expect(container.querySelector('[role="alert"]')).toBeNull()
    expect(state.query).toHaveBeenCalled()
  })

  it('sends member IDs, the my-deals view and server page, cancelling superseded requests', async () => {
    await act(async () => { root.render(<DealsPage />) })
    const firstSignal = state.query.mock.calls.at(-1)![1].signal as AbortSignal
    await click('table-mode')
    expect(firstSignal.aborted).toBe(true)
    await click('my-tab')
    expect(state.query).toHaveBeenLastCalledWith(expect.objectContaining({ baseView: 'mine' }), expect.anything())
    await click('owner-member-a')
    expect(state.query).toHaveBeenLastCalledWith(expect.objectContaining({ ownerIds: ['member-a'] }), expect.anything())
    await click('last-seven')
    expect(state.query).toHaveBeenLastCalledWith(expect.objectContaining({ closeDateFrom: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), closeDateTo: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) }), expect.anything())
    const dates = state.query.mock.calls.at(-1)![0]
    expect(dates.closeDateTo).toBe('2026-11-05')
    expect((Date.parse(dates.closeDateTo) - Date.parse(dates.closeDateFrom)) / 86400000).toBe(6)
    await click('next-page')
    expect(state.query).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ page: 2 }))
    const priorSignal = state.query.mock.calls.at(-1)![1].signal as AbortSignal
    state.workspaceId = 'workspace-b'
    await act(async () => { root.render(<DealsPage />) })
    expect(priorSignal.aborted).toBe(true)
  })

  it('shows list errors instead of stale rows and reloads on retry', async () => {
    state.query.mockResolvedValueOnce({ data: [], error: { message: 'unavailable', status: 503 }, meta: { total: 0 }, summary: null })
    await act(async () => { root.render(<DealsPage />) })
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('تعذّر تحميل الصفقات')
    expect(container.querySelector('[data-testid="board"]')).toBeNull()
    const retry = container.querySelector<HTMLButtonElement>('[role="alert"] button')!
    await act(async () => { retry.click() })
    expect(container.querySelector('[role="alert"]')).toBeNull()
    expect(container.querySelector('[data-testid="board"]')).not.toBeNull()
  })

  it('does not present unsupported draft filters as applied', async () => {
    await act(async () => { root.render(<DealsPage />) })
    state.query.mockClear()
    await click('unsupported')
    expect(state.query).not.toHaveBeenCalled()
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('الفلاتر غير مدعومة')
    const clear = container.querySelector<HTMLButtonElement>('[role="alert"] button')!
    await act(async () => { clear.click() })
    expect(container.querySelector('[role="alert"]')).toBeNull()
  })

  it('loads the workspace calendar before applying a saved relative date', async () => {
    const definition = defaultDealDefinition()
    definition.pipeline_id = 'pipeline-a'
    definition.filters.close_date = 'today'
    const view = { id: 'saved', name: 'Today', version: 'AAAAAAAAAAA=', definition, can_edit: true, can_delete: true }
    state.savedList.mockResolvedValue([view])
    state.savedGet.mockResolvedValue(view)
    await act(async () => { root.render(<DealsPage />) })
    await click('saved-tab')
    expect(state.savedGet).toHaveBeenCalledWith('saved', expect.any(AbortSignal))
    expect(state.query).toHaveBeenLastCalledWith(expect.objectContaining({
      closeDateFrom: '2026-11-05', closeDateTo: '2026-11-05',
    }), expect.anything())
  })
})

vi.mock('@/hooks/use-realtime-records', () => ({ useRealtimeRecords: () => {} }))
