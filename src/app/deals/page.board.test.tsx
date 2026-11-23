import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Deal, PipelineStage } from '@/lib/types/crm'

const state = vi.hoisted(() => ({
  list: vi.fn(),
  stages: vi.fn(),
  query: vi.fn(),
  board: vi.fn(),
  moveStage: vi.fn(),
  boardProps: null as Record<string, unknown> | null,
  workspaceId: 'workspace-a',
  realtime: null as { onChange: () => void; onStatus: (status: string) => void } | null,
  tableProps: null as Record<string, unknown> | null,
  exportProps: null as Record<string, unknown> | null,
  export: vi.fn(),
}))

vi.mock('next/dynamic', () => ({ default: () => () => null }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }))
vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ workspaceId: state.workspaceId, user: { id: 'user-a' }, loading: false }),
}))
vi.mock('@/hooks/use-permissions', () => ({ usePermissions: () => ({ canCreate: true, canEdit: true }) }))
vi.mock('@/hooks/use-properties', () => ({ useProperties: () => ({ properties: [] }) }))
vi.mock('@/hooks/use-panel-cards', () => ({ usePanelCards: () => ({ tableSettings: { pagination: 25 }, saveTableSettings: vi.fn() }) }))
vi.mock('@/components/settings/SettingsLanguageProvider', () => ({ useSettingsLanguage: () => ({ language: 'en', dir: 'ltr' }) }))
vi.mock('@/services/auth', () => ({ authService: { listProfiles: async () => ({ data: [{ id: 'member-a', first_name: 'Alice', last_name: '' }] }) } }))
vi.mock('@/services/pipelines', () => ({ pipelinesService: { list: state.list, stages: state.stages } }))
vi.mock('@/services/deals', () => ({ dealsService: { getAll: state.query, board: state.board, moveStage: state.moveStage, export: state.export } }))
vi.mock('@/lib/audit', () => ({ logAudit: vi.fn() }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))
vi.mock('./DealsPageHeader', () => ({ DealsPageHeader: ({ setActiveTab }: { setActiveTab: (id: string) => void }) =>
  <button data-testid="won-view" onClick={() => setActiveTab('won')}>Won</button> }))
vi.mock('./DealsTableView', () => ({ DealsTableView: (props: Record<string, unknown>) => {
  state.tableProps = props
  const editing = props.onEditingChange as (value: boolean) => void
  return <div data-testid="table"><button data-testid="edit-start" onClick={() => editing(true)}>Edit</button>
    <button data-testid="edit-stop" onClick={() => editing(false)}>Stop</button></div>
} }))
vi.mock('@/components/crm/SummaryStatsBar', () => ({ SummaryStatsBar: () => null }))
vi.mock('@/components/crm/CrmFilterSidebar', () => ({ CrmFilterSidebar: () => null }))
vi.mock('@/components/crm/CrmColumnEditor', () => ({ CrmColumnEditor: () => null }))
vi.mock('@/components/crm/ExportSlideOver', () => ({ ExportSlideOver: (props: Record<string, unknown>) => { state.exportProps = props; return null } }))
vi.mock('@/components/crm/CrmFilterBar', () => ({
  CrmFilterBar: ({ onViewModeChange, onSearchChange, onExportClick }: {
    onViewModeChange: (mode: 'table' | 'board') => void
    onSearchChange: (value: string) => void
    onExportClick: () => void
  }) => <>
    <button data-testid="table-mode" onClick={() => onViewModeChange('table')}>Table</button>
    <button data-testid="query-change" onClick={() => onSearchChange('filtered')}>Search</button>
    <button data-testid="export-open" onClick={onExportClick}>Export</button>
  </>,
}))

// The board view is the seam for D5: it hands the enriched columns, the loaded cards and the
// load-more / drag handlers straight to the test.
vi.mock('./DealsBoardView', () => ({
  DealsBoardView: (props: Record<string, unknown>) => {
    state.boardProps = props
    const columns = (props.boardColumns ?? []) as Array<{
      id: string
      label: string
      count?: number
      nextPage?: number | null
      totalsByCurrency?: Array<{ currency: string; amount: number }>
    }>
    const rows = (props.filteredData ?? []) as Deal[]
    const onLoadMore = props.onLoadMore as ((stageId: string) => void) | undefined
    const onDragEnd = props.onDragEnd as
      ((result: { active: string; over: string | null; overColumn?: string }) => void) | undefined
    return <div data-testid="board">
      {columns.map(column => (
        <span
          key={column.id}
          data-testid={`column-${column.id}`}
          data-count={column.count}
          data-next={String(column.nextPage)}
          data-totals={JSON.stringify(column.totalsByCurrency ?? null)}
        >{column.label}</span>
      ))}
      {rows.map(row => <span key={row.id} data-testid={`deal-${row.id}`}>{row.stage_id}</span>)}
      <button data-testid="load-more" onClick={() => onLoadMore?.('stage-a')}>More</button>
      <button data-testid="drag" onClick={() => onDragEnd?.({ active: 'deal-a', over: 'stage-a-next', overColumn: 'stage-a-next' })}>Drag</button>
      <button data-testid="drag-in" onClick={() => onDragEnd?.({ active: 'foreign', over: 'stage-a', overColumn: 'stage-a' })}>Drag in</button>
      <button data-testid="drag-b" onClick={() => onDragEnd?.({ active: 'deal-b', over: 'stage-a-next', overColumn: 'stage-a-next' })}>Drag B</button>
    </div>
  },
}))

import { invalidatePipelinesCache } from '@/hooks/use-pipelines'
import { toast } from 'sonner'
import DealsPage from './page'

const stageList: PipelineStage[] = [
  { id: 'stage-a', pipeline_id: 'pipeline-a', code: 'new', name: 'New', stage_order: 1, category: 'open', probability: 10 },
  { id: 'stage-a-next', pipeline_id: 'pipeline-a', code: 'qualified', name: 'Qualified', stage_order: 2, category: 'open', probability: 25 },
]

const dealA = { id: 'deal-a', title: 'Deal A', amount: 100, stage: 'new', stage_id: 'stage-a', probability: 10,
  created_at: '2026-01-01', updated_at: '2026-01-01', version: 'AAAAAAAAAAA=' } as Deal
const dealB = { ...dealA, id: 'deal-b', title: 'Deal B', amount: 200 } as Deal
const dealC = { ...dealA, id: 'deal-c', title: 'Deal C', amount: 300 } as Deal
const dealMoved = { ...dealA, stage: 'qualified', stage_id: 'stage-a-next', probability: 25, version: 'BBBBBBBBBBB=' } as Deal

type ColumnSpec = { stage: PipelineStage; count: number; items: Deal[]; next_page: number | null }

const boardResult = (columns: ColumnSpec[], total: number) => ({
  meta: { page: 1, limit: 20, total, workspaceTotal: total, counts: { all: total, mine: 0, won: 0, lost: 0 } },
  columns: columns.map(column => ({
    stage: column.stage,
    count: column.count,
    totals_by_currency: [{ currency: 'USD', amount: column.items.reduce((sum, row) => sum + row.amount, 0), weighted: 0 }],
    items: column.items,
    next_page: column.next_page,
  })),
  error: null,
})

const listPage = (data: Deal[], page: number, total: number) => ({
  data,
  error: null,
  meta: { page, limit: 20, total, workspaceTotal: total, counts: { all: total, mine: 0, won: 0, lost: 0 } },
  summary: null,
})

describe('Deals server board (D5)', () => {
  let container: HTMLDivElement
  let root: Root

  const click = async (id: string) => {
    const button = container.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)
    expect(button).not.toBeNull()
    await act(async () => { button!.click() })
  }

  const column = (id: string) => container.querySelector(`[data-testid="column-${id}"]`)

  beforeEach(() => {
    localStorage.clear()
    state.workspaceId = 'workspace-a'
    invalidatePipelinesCache()
    vi.mocked(toast.success).mockClear()
    vi.mocked(toast.error).mockClear()
    state.boardProps = null
    state.list.mockReset().mockResolvedValue({ data: [{ id: 'pipeline-a', name: 'A', is_default: true }], error: null })
    state.stages.mockReset().mockResolvedValue({ data: stageList, error: null })
    state.query.mockReset().mockResolvedValue(listPage([], 1, 0))
    state.board.mockReset()
    state.moveStage.mockReset().mockResolvedValue({ data: dealMoved, error: null })
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    invalidatePipelinesCache()
  })

  it('reads the server board instead of the flat list and shows whole-column figures', async () => {
    state.board.mockResolvedValue(boardResult([
      { stage: stageList[0], count: 42, items: [dealA, dealB], next_page: 2 },
      { stage: stageList[1], count: 0, items: [], next_page: null },
    ], 42))

    await act(async () => { root.render(<DealsPage />) })

    expect(state.board).toHaveBeenCalledWith(
      expect.objectContaining({ baseView: 'all', pipelineId: 'pipeline-a' }),
      expect.objectContaining({ itemsLimit: 20 })
    )
    // The board never falls back to the paged list endpoint.
    expect(state.query).not.toHaveBeenCalled()
    // The header count and money are the server's whole-column numbers, not the loaded cards.
    expect(column('stage-a')?.getAttribute('data-count')).toBe('42')
    expect(column('stage-a')?.getAttribute('data-next')).toBe('2')
    expect(column('stage-a')?.getAttribute('data-totals')).toBe(JSON.stringify([{ currency: 'USD', amount: 300, weighted: 0 }]))
    expect(column('stage-a-next')?.getAttribute('data-count')).toBe('0')
    expect(container.querySelectorAll('[data-testid^="deal-"]')).toHaveLength(2)
  })

  it('loads the next page of one column through the list endpoint and stops when nothing is left', async () => {
    state.board.mockResolvedValue(boardResult([
      { stage: stageList[0], count: 42, items: [dealA, dealB], next_page: 2 },
      { stage: stageList[1], count: 0, items: [], next_page: null },
    ], 42))
    state.query.mockResolvedValue(listPage([dealC], 2, 42))

    await act(async () => { root.render(<DealsPage />) })
    await click('load-more')

    expect(state.query).toHaveBeenCalledWith(
      expect.objectContaining({ stageIds: ['stage-a'] }),
      expect.objectContaining({ page: 2, limit: 20 })
    )
    expect(container.querySelector('[data-testid="deal-deal-c"]')).not.toBeNull()
    // The column still reports the server's 42 rows, now with one more page behind it.
    expect(column('stage-a')?.getAttribute('data-count')).toBe('42')
    expect(column('stage-a')?.getAttribute('data-next')).toBe('3')

    // A page that adds nothing (already-loaded ids) ends the column instead of looping.
    await click('load-more')
    expect(container.querySelectorAll('[data-testid="deal-deal-c"]')).toHaveLength(1)
    expect(column('stage-a')?.getAttribute('data-next')).toBe('null')
  })

  it('refetches only the two affected columns after a drag and merges them', async () => {
    state.board.mockResolvedValue(boardResult([
      { stage: stageList[0], count: 2, items: [dealA, dealB], next_page: null },
      { stage: stageList[1], count: 0, items: [], next_page: null },
    ], 2))
    state.moveStage.mockImplementation(async () => {
      state.board.mockResolvedValue(boardResult([
        { stage: stageList[0], count: 1, items: [dealB], next_page: null },
        { stage: stageList[1], count: 1, items: [dealMoved], next_page: null },
      ], 2))
      return { data: dealMoved, error: null }
    })

    await act(async () => { root.render(<DealsPage />) })
    await click('drag')

    expect(state.moveStage).toHaveBeenCalledWith('deal-a', { stage_id: 'stage-a-next' }, 'user-a', 'workspace-a',
      { ifMatch: '"AAAAAAAAAAA="' })
    // One targeted board refresh (the two stages) — no full reload, no list request.
    expect(state.board).toHaveBeenCalledTimes(2)
    expect(state.board).toHaveBeenLastCalledWith(
      expect.objectContaining({ pipelineId: 'pipeline-a' }),
      expect.objectContaining({ boardStages: ['stage-a', 'stage-a-next'], itemsLimit: 20 })
    )
    expect(state.query).not.toHaveBeenCalled()
    // The moved card and both column figures come from the refreshed server copy.
    expect(container.querySelector('[data-testid="deal-deal-a"]')?.textContent).toBe('stage-a-next')
    expect(column('stage-a')?.getAttribute('data-count')).toBe('1')
    expect(column('stage-a-next')?.getAttribute('data-count')).toBe('1')
    expect(vi.mocked(toast.success).mock.calls.map(call => call[0]).join('')).toContain('Moved Deal A to')
  })

  it('aborts and discards a load-more response after the search changes', async () => {
    const initial = boardResult([
      { stage: stageList[0], count: 42, items: [dealA], next_page: 2 },
      { stage: stageList[1], count: 0, items: [], next_page: null },
    ], 42)
    const filtered = boardResult([
      { stage: stageList[0], count: 1, items: [dealB], next_page: null },
      { stage: stageList[1], count: 0, items: [], next_page: null },
    ], 1)
    state.board.mockImplementation(async (filters: { search?: string }) => filters.search === 'filtered' ? filtered : initial)
    let finish!: (value: ReturnType<typeof listPage>) => void
    state.query.mockImplementation(() => new Promise(resolve => { finish = resolve }))
    await act(async () => { root.render(<DealsPage />) })
    await click('load-more')
    const signal = state.query.mock.calls[0][1].signal as AbortSignal
    await click('query-change')
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 700)) })
    expect(state.board).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'filtered' }), expect.anything())
    expect(signal.aborted).toBe(true)
    await act(async () => { finish(listPage([dealC], 2, 42)) })
    expect(container.querySelector('[data-testid="deal-deal-c"]')).toBeNull()
    expect(column('stage-a')?.getAttribute('data-count')).toBe('1')
  })

  it('re-reads the expanded column window after a move and can load every remaining row', async () => {
    const rows = Array.from({ length: 60 }, (_, i) => ({ ...dealA, id: `a-${String(i).padStart(3, '0')}`, title: `Row ${i}` }))
    const foreign = { ...dealA, id: 'foreign', title: 'Foreign', stage: 'qualified', stage_id: 'stage-a-next', created_at: '2026-01-02' }
    const moved = { ...foreign, stage: 'new', stage_id: 'stage-a', version: 'BBBBBBBBBBB=' }
    state.board.mockResolvedValue(boardResult([
      { stage: stageList[0], count: 60, items: rows.slice(0, 20), next_page: 2 },
      { stage: stageList[1], count: 1, items: [foreign], next_page: null },
    ], 61))
    state.query.mockResolvedValueOnce(listPage(rows.slice(20, 40), 2, 60))
    await act(async () => { root.render(<DealsPage />) })
    await click('load-more')
    expect(column('stage-a')?.getAttribute('data-next')).toBe('3')
    state.query.mockImplementation(async (_filters: unknown, options: { page: number }) => {
      const items = options.page === 2 ? rows.slice(19, 39) : options.page === 3 ? rows.slice(39, 59) : rows.slice(59)
      return listPage(items, options.page, 61)
    })
    state.moveStage.mockImplementation(async () => {
      state.board.mockResolvedValue(boardResult([
        { stage: stageList[0], count: 61, items: [moved, ...rows.slice(0, 19)], next_page: 2 },
        { stage: stageList[1], count: 0, items: [], next_page: null },
      ], 61))
      return { data: moved, error: null }
    })
    await click('drag-in')
    expect(column('stage-a')?.getAttribute('data-next')).toBe('3')
    expect((state.boardProps!.filteredData as Deal[])).toHaveLength(40)
    await click('load-more')
    expect(column('stage-a')?.getAttribute('data-next')).toBe('4')
    await click('load-more')
    expect(column('stage-a')?.getAttribute('data-next')).toBe('null')
    const loaded = state.boardProps!.filteredData as Deal[]
    expect(new Set(loaded.map(row => row.id))).toEqual(new Set(['foreign', ...rows.map(row => row.id)]))
    expect(loaded).toHaveLength(61)
  })

  it('removes a card that leaves the closed-won view after a successful move', async () => {
    const wonStage: PipelineStage = { ...stageList[0], code: 'closed_won', category: 'won', probability: 100 }
    const wonDeal = { ...dealA, stage: 'closed_won', probability: 100 }
    state.stages.mockResolvedValue({ data: [wonStage, stageList[1]], error: null })
    state.board.mockResolvedValue(boardResult([
      { stage: wonStage, count: 1, items: [wonDeal], next_page: null },
      { stage: stageList[1], count: 0, items: [], next_page: null },
    ], 1))
    await act(async () => { root.render(<DealsPage />) })
    await click('won-view')
    state.moveStage.mockImplementation(async () => {
      const refreshed = boardResult([
        { stage: wonStage, count: 0, items: [], next_page: null },
        { stage: stageList[1], count: 0, items: [], next_page: null },
      ], 0)
      refreshed.meta.workspaceTotal = 1
      state.board.mockResolvedValue(refreshed)
      return { data: dealMoved, error: null }
    })
    await click('drag')
    expect(state.board).toHaveBeenLastCalledWith(expect.objectContaining({ baseView: 'won' }), expect.anything())
    expect(column('stage-a-next')?.getAttribute('data-count')).toBe('0')
    expect(container.querySelector('[data-testid="deal-deal-a"]')).toBeNull()
  })

  it('discards a pending load-more response when a move replaces the same column', async () => {
    state.board.mockResolvedValue(boardResult([
      { stage: stageList[0], count: 42, items: [dealA, dealB], next_page: 2 },
      { stage: stageList[1], count: 0, items: [], next_page: null },
    ], 42))
    let finish!: (value: ReturnType<typeof listPage>) => void
    state.query.mockImplementation(() => new Promise(resolve => { finish = resolve }))
    await act(async () => { root.render(<DealsPage />) })
    await click('load-more')
    const signal = state.query.mock.calls[0][1].signal as AbortSignal
    state.moveStage.mockImplementation(async () => {
      state.board.mockResolvedValue(boardResult([
        { stage: stageList[0], count: 41, items: [dealB], next_page: 2 },
        { stage: stageList[1], count: 1, items: [dealMoved], next_page: null },
      ], 42))
      return { data: dealMoved, error: null }
    })
    await click('drag')
    expect(signal.aborted).toBe(true)
    await act(async () => { finish(listPage([dealC], 2, 42)) })
    expect(container.querySelector('[data-testid="deal-deal-c"]')).toBeNull()
    expect(column('stage-a')?.getAttribute('data-count')).toBe('41')
  })

  it('defers realtime reads while an inline draft is open and refreshes after editing ends', async () => {
    state.board.mockResolvedValue(boardResult([{ stage: stageList[0], count: 1, items: [dealA], next_page: null }], 1))
    state.query.mockResolvedValue(listPage([dealA], 1, 1))
    await act(async () => { root.render(<DealsPage />) })
    await click('table-mode')
    await click('edit-start')
    const before = state.query.mock.calls.length
    await act(async () => { state.realtime!.onChange() })
    expect(state.query).toHaveBeenCalledTimes(before)
    expect(container.textContent).toContain('Updates available.')
    await click('edit-stop')
    expect(state.query).toHaveBeenCalledTimes(before + 1)
    expect(container.querySelector('[data-testid="table"]')).not.toBeNull()
  })

  it('preserves expanded board columns on a quiet realtime refresh', async () => {
    const first = Array.from({ length: 20 }, (_, i) => ({ ...dealA, id: `record-${i}` }))
    const second = Array.from({ length: 20 }, (_, i) => ({ ...dealA, id: `record-${i + 20}` }))
    state.board.mockResolvedValue(boardResult([{ stage: stageList[0], count: 45, items: first, next_page: 2 }], 45))
    state.query.mockResolvedValue(listPage(second, 2, 45))
    await act(async () => { root.render(<DealsPage />) })
    await click('load-more')
    expect(container.querySelectorAll('[data-testid^="deal-"]')).toHaveLength(40)
    await act(async () => { state.realtime!.onChange() })
    expect(container.querySelectorAll('[data-testid^="deal-"]')).toHaveLength(40)
    expect(column('stage-a')?.getAttribute('data-next')).toBe('3')
    expect(state.query).toHaveBeenLastCalledWith(expect.objectContaining({ stageIds: ['stage-a'] }), expect.objectContaining({ page: 2 }))
  })

  it('exports the current server query and leaves the dialog open on failure', async () => {
    state.board.mockResolvedValue(boardResult([{ stage: stageList[0], count: 45, items: [dealA], next_page: 2 }], 45))
    state.export.mockResolvedValue({ data: null, error: { message: 'Limit reached', status: 413, code: 'export_limit_exceeded' } })
    await act(async () => { root.render(<DealsPage />) })
    await click('export-open')
    expect(state.exportProps!.filteredCount).toBe(45)
    expect(state.exportProps!.totalCount).toBe(45)
    const handler = state.exportProps!.onExport as (format: string, columns: string[], scope: string) => Promise<boolean>
    expect(await handler('csv', ['title', 'currency'], 'filtered')).toBe(false)
    expect(state.export).toHaveBeenCalledWith(expect.objectContaining({ pipelineId: 'pipeline-a', baseView: 'all' }),
      expect.objectContaining({ scope: 'filtered', columns: ['title', 'currency'] }))
    expect(toast.error).toHaveBeenCalled()
  })

  it('serializes overlapping column refreshes after two different cards move', async () => {
    const initial = boardResult([
      { stage: stageList[0], count: 2, items: [dealA, dealB], next_page: null },
      { stage: stageList[1], count: 0, items: [], next_page: null },
    ], 2)
    let finish!: (value: ReturnType<typeof boardResult>) => void
    const movedB = { ...dealMoved, id: dealB.id }
    state.board.mockResolvedValueOnce(initial)
      .mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
      .mockResolvedValue(boardResult([
        { stage: stageList[0], count: 0, items: [], next_page: null },
        { stage: stageList[1], count: 2, items: [dealMoved, movedB], next_page: null },
      ], 2))
    state.moveStage.mockResolvedValueOnce({ data: dealMoved, error: null }).mockResolvedValueOnce({ data: movedB, error: null })
    await act(async () => { root.render(<DealsPage />) })
    await click('drag')
    await click('drag-b')
    expect(state.board).toHaveBeenCalledTimes(2)
    await act(async () => { finish(boardResult([
      { stage: stageList[0], count: 1, items: [dealB], next_page: null },
      { stage: stageList[1], count: 1, items: [dealMoved], next_page: null },
    ], 2)) })
    expect(state.board).toHaveBeenCalledTimes(3)
    expect(column('stage-a-next')?.getAttribute('data-count')).toBe('2')
    expect(container.querySelector('[data-testid="deal-deal-b"]')?.textContent).toBe('stage-a-next')
  })
})

vi.mock('@/hooks/use-realtime-records', () => ({ useRealtimeRecords: (props: typeof state.realtime) => { state.realtime = props } }))
