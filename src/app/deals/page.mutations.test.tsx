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
  update: vi.fn(),
  bulk: vi.fn(),
  workspaceId: 'workspace-a',
  canEdit: true,
  tableProps: null as Record<string, unknown> | null,
}))

vi.mock('next/dynamic', () => ({ default: () => () => null }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }))
vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ workspaceId: state.workspaceId, user: { id: 'user-a' }, loading: false }),
}))
vi.mock('@/hooks/use-permissions', () => ({ usePermissions: () => ({ canCreate: true, canEdit: state.canEdit }) }))
vi.mock('@/hooks/use-properties', () => ({ useProperties: () => ({ properties: [] }) }))
vi.mock('@/hooks/use-panel-cards', () => ({ usePanelCards: () => ({ tableSettings: { pagination: 25 }, saveTableSettings: vi.fn() }) }))
vi.mock('@/components/settings/SettingsLanguageProvider', () => ({ useSettingsLanguage: () => ({ language: 'ar', dir: 'rtl' }) }))
vi.mock('@/services/auth', () => ({ authService: { listProfiles: async () => ({ data: [{ id: 'member-a', first_name: 'Alice', last_name: '' }] }) } }))
vi.mock('@/services/pipelines', () => ({ pipelinesService: { list: state.list, stages: state.stages } }))
vi.mock('@/services/deals', () => ({
  dealsService: { getAll: state.query, board: state.board, moveStage: state.moveStage, update: state.update, bulk: state.bulk, delete: vi.fn() },
}))
vi.mock('@/lib/audit', () => ({ logAudit: vi.fn() }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))
vi.mock('./DealsPageHeader', () => ({ DealsPageHeader: () => null }))
vi.mock('@/components/crm/CrmFilterSidebar', () => ({ CrmFilterSidebar: () => null }))
vi.mock('@/components/crm/CrmColumnEditor', () => ({ CrmColumnEditor: () => null }))
vi.mock('@/components/crm/ExportSlideOver', () => ({ ExportSlideOver: () => null }))
vi.mock('@/components/crm/SummaryStatsBar', () => ({ SummaryStatsBar: () => null }))
vi.mock('@/components/crm/BulkActionToolbar', () => ({
  BulkActionToolbar: ({ count, onDelete, onAssignOwner }: {
    count: number
    onDelete: () => void
    onAssignOwner?: (id: string, name: string) => void
  }) => (
    <div data-testid="toolbar">
      <output data-testid="toolbar-count">{count}</output>
      <button data-testid="bulk-delete" onClick={onDelete}>Delete</button>
      <button data-testid="bulk-assign" onClick={() => onAssignOwner?.('owner-9', 'Bob')}>Assign</button>
    </div>
  ),
}))
vi.mock('@/components/crm/CrmFilterBar', () => ({
  CrmFilterBar: ({ onViewModeChange }: { onViewModeChange: (mode: 'table' | 'board') => void }) =>
    <button data-testid="table-mode" onClick={() => onViewModeChange('table')}>Table</button>,
}))

// The table mock is the seam for selection and inline edits: it hands the real handlers to the test.
vi.mock('./DealsTableView', () => ({
  DealsTableView: (props: Record<string, unknown>) => {
    state.tableProps = props
    const rows = (props.filteredData ?? []) as Deal[]
    const toggleOne = props.toggleOne as (id: string) => void
    const handleUpdateCell = props.handleUpdateCell as (deal: Deal, field: string, value: string | number | boolean | null) => Promise<void>
    const editing = state.canEdit ? (
      <button data-testid="edit-close" onClick={() => handleUpdateCell(rows[0], 'closeDate', '2026-12-31')}>Edit close</button>
    ) : null
    return (
      <div data-testid="table">
        {rows.map(row => <button key={row.id} data-testid={`select-${row.id}`} onClick={() => toggleOne(row.id)}>{row.title}</button>)}
        {editing}
      </div>
    )
  },
}))
vi.mock('./DealsBoardView', () => ({
  DealsBoardView: ({ boardColumns, filteredData, onDragEnd }: {
    boardColumns: { id: string; label: string }[]
    filteredData: Deal[]
    onDragEnd: (result: { active: string; over: string; overColumn: string }) => void
  }) => (
    <div data-testid="board">
      {boardColumns.map(column => <span key={column.id} data-testid={`column-${column.id}`}>{column.label}</span>)}
      {filteredData.map(deal => <span key={deal.id} data-testid={`deal-${deal.id}`} data-version={deal.version} data-probability={deal.probability}>{deal.stage_id}</span>)}
      <button data-testid="move" onClick={() => onDragEnd({ active: 'deal-a', over: 'stage-a-next', overColumn: 'stage-a-next' })}>Move</button>
    </div>
  ),
}))

import { invalidatePipelinesCache } from '@/hooks/use-pipelines'
import { toast } from 'sonner'
import DealsPage from './page'

const stageList: PipelineStage[] = [
  { id: 'stage-a', pipeline_id: 'pipeline-a', code: 'new', name: 'New', stage_order: 1, category: 'open', probability: 10 },
  { id: 'stage-a-next', pipeline_id: 'pipeline-a', code: 'qualified', name: 'Qualified', stage_order: 2, category: 'open', probability: 25 },
]

const dealRow: Deal = {
  id: 'deal-a', title: 'Deal A', amount: 100, stage: 'new', stage_id: 'stage-a', probability: 10,
  created_at: '2026-01-01', updated_at: '2026-01-01', version: 'AAAAAAAAAAA=',
} as Deal

const movedRow = { ...dealRow, stage: 'qualified', stage_id: 'stage-a-next', probability: 25, version: 'BBBBBBBBBBB=' }

const listResult = (data: Deal[]) => ({
  data,
  error: null,
  meta: { page: 1, limit: 25, total: data.length, workspaceTotal: data.length,
    counts: { all: data.length, mine: 0, won: 0, lost: 0 } },
  summary: null,
})

describe('Deals D4 mutations', () => {
  let container: HTMLDivElement
  let root: Root

  const click = async (id: string) => {
    const button = container.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)
    expect(button).not.toBeNull()
    await act(async () => { button!.click() })
  }

  const errorToast = () => vi.mocked(toast.error).mock.calls.map(call => call[0]).join(' | ')
  const successToast = () => vi.mocked(toast.success).mock.calls.map(call => call[0]).join(' | ')

  beforeEach(() => {
    localStorage.clear()
    state.workspaceId = 'workspace-a'
    state.canEdit = true
    state.tableProps = null
    invalidatePipelinesCache()
    vi.mocked(toast.error).mockClear()
    vi.mocked(toast.success).mockClear()
    state.list.mockReset().mockResolvedValue({ data: [
      { id: 'pipeline-a', name: 'A', is_default: true },
    ], error: null })
    state.stages.mockReset().mockResolvedValue({ data: stageList, error: null })
    state.query.mockReset().mockResolvedValue(listResult([dealRow]))
    // The board fetches its own endpoint; it delegates to the same list mock, so a move's
    // reload assertions keep counting the calls this page really made.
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
    state.moveStage.mockReset().mockImplementation(async () => {
      state.query.mockResolvedValue(listResult([movedRow]))
      return { data: movedRow, error: null }
    })
    state.update.mockReset().mockResolvedValue({ data: null, error: null })
    state.bulk.mockReset().mockResolvedValue({ data: { results: [], succeeded: 0, failed: 0 }, error: null })
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    invalidatePipelinesCache()
  })

  it('rolls back a drag on a version conflict, speaks the code, and reloads the list', async () => {
    state.moveStage.mockResolvedValue({ data: null, error: { message: 'stale', status: 412, code: 'version_conflict' } })
    await act(async () => { root.render(<DealsPage />) })
    expect(container.querySelector('[data-testid="deal-deal-a"]')?.textContent).toBe('stage-a')

    await click('move')
    // The optimistic move is reverted: the card is back on the original stage.
    expect(container.querySelector('[data-testid="deal-deal-a"]')?.textContent).toBe('stage-a')
    // Arabic reads the machine code, not the transport's English sentence.
    expect(errorToast()).toContain('عُدّل هذا السجل في مكان آخر')
    // A conflict means the list is stale too.
    const callsAfterConflict = state.query.mock.calls.length
    expect(callsAfterConflict).toBeGreaterThan(1)
  })

  it('uses the displayed revision for a move and reloads server state and counts after success', async () => {
    await act(async () => { root.render(<DealsPage />) })
    await click('move')
    expect(state.moveStage).toHaveBeenCalledWith('deal-a', { stage_id: 'stage-a-next' }, 'user-a', 'workspace-a',
      { ifMatch: '"AAAAAAAAAAA="' })
    expect(container.querySelector('[data-testid="deal-deal-a"]')?.textContent).toBe('stage-a-next')
    expect(container.querySelector('[data-testid="deal-deal-a"]')?.getAttribute('data-version')).toBe('BBBBBBBBBBB=')
    expect(container.querySelector('[data-testid="deal-deal-a"]')?.getAttribute('data-probability')).toBe('25')
    expect(state.query.mock.calls.length).toBeGreaterThan(1)
    expect(successToast()).toContain('تم نقل Deal A إلى')
  })

  it('refuses the drag before any request when the member cannot edit', async () => {
    state.canEdit = false
    await act(async () => { root.render(<DealsPage />) })
    await click('move')
    expect(state.moveStage).not.toHaveBeenCalled()
    expect(container.querySelector('[data-testid="deal-deal-a"]')?.textContent).toBe('stage-a')
    expect(errorToast()).toContain('ليس لديك إذن لتعديل الصفقات')
  })

  it('maps the closeDate column to close_date and reloads on a conflict', async () => {
    await act(async () => { root.render(<DealsPage />) })
    await click('table-mode')
    expect(state.tableProps).not.toBeNull()

    await click('edit-close')
    expect(state.update).toHaveBeenCalledWith('deal-a', { close_date: '2026-12-31' }, 'workspace-a',
      { ifMatch: '"AAAAAAAAAAA="' })
    expect(successToast()).toContain('تم تحديث الصفقة')

    vi.mocked(toast.success).mockClear()
    state.update.mockResolvedValue({ data: null, error: { message: 'stale', status: 412, code: 'version_conflict' } })
    await click('edit-close')
    expect(errorToast()).toContain('عُدّل هذا السجل في مكان آخر')
    expect(state.query.mock.calls.length).toBeGreaterThan(2)
  })

  it('reports bulk delete through the server counts and clears the selection', async () => {
    state.bulk.mockResolvedValue({
      data: {
        results: [{ id: 'deal-a', ok: false, code: 'version_conflict' }],
        succeeded: 0, failed: 1,
      },
      error: null,
    })
    await act(async () => { root.render(<DealsPage />) })
    await click('table-mode')
    await click('select-deal-a')
    expect(container.querySelector('[data-testid="toolbar-count"]')?.textContent).toBe('1')

    await click('bulk-delete')
    expect(state.bulk).toHaveBeenCalledWith('delete', [expect.objectContaining({ id: 'deal-a' })], 'workspace-a')
    expect(errorToast()).toContain('تعذّر حذف 1 من الصفقات')
    // One refused record leaves nothing selected: the counts came from the server, not the UI.
    expect(container.querySelector('[data-testid="toolbar"]')).toBeNull()
  })

  it('surfaces a whole-batch refusal (viewer) as one translated message', async () => {
    state.bulk.mockResolvedValue({ data: null, error: { message: 'denied', status: 403, code: 'permission_denied' } })
    await act(async () => { root.render(<DealsPage />) })
    await click('table-mode')
    await click('select-deal-a')

    await click('bulk-delete')
    expect(errorToast()).toContain('لا تملك صلاحية لهذا الإجراء.')
    // The server refused before touching data, so the selection stays for the user to reconsider.
    expect(container.querySelector('[data-testid="toolbar-count"]')?.textContent).toBe('1')
    expect(successToast()).toBe('')
  })

  it('assigns the whole selection through one bulk call', async () => {
    state.bulk.mockResolvedValue({ data: { results: [], succeeded: 1, failed: 0 }, error: null })
    await act(async () => { root.render(<DealsPage />) })
    await click('table-mode')
    await click('select-deal-a')

    await click('bulk-assign')
    expect(state.bulk).toHaveBeenCalledWith('assign', [expect.objectContaining({ id: 'deal-a' })], 'workspace-a',
      { ownerId: 'owner-9' })
    expect(successToast()).toContain('تم تعيين 1 من الصفقات إلى Bob')
    expect(container.querySelector('[data-testid="toolbar"]')).toBeNull()
  })

  it.each([400, 403, 409, 428])('rolls back a refused drag with status %s', async status => {
    state.moveStage.mockResolvedValue({ data: null, error: { message: 'Refused', status,
      code: status === 428 ? 'version_required' : status === 403 ? 'permission_denied' : 'invalid_record' } })
    await act(async () => { root.render(<DealsPage />) })
    await click('move')
    expect(container.querySelector('[data-testid="deal-deal-a"]')?.textContent).toBe('stage-a')
    expect(errorToast()).not.toBe('')
    expect(successToast()).toBe('')
  })

  it('ignores a move response after switching workspace', async () => {
    let finish!: (value: { data: Deal; error: null }) => void
    state.moveStage.mockImplementation(() => new Promise(resolve => { finish = resolve }))
    await act(async () => { root.render(<DealsPage />) })
    await click('move')
    state.workspaceId = 'workspace-b'
    state.query.mockResolvedValue(listResult([{ ...dealRow, version: 'CCCCCCCCCCC=' }]))
    await act(async () => { root.render(<DealsPage />) })
    await act(async () => { finish({ data: movedRow, error: null }) })
    expect(container.querySelector('[data-testid="deal-deal-a"]')?.getAttribute('data-version')).toBe('CCCCCCCCCCC=')
    expect(successToast()).toBe('')
  })
})

vi.mock('@/hooks/use-realtime-records', () => ({ useRealtimeRecords: () => {} }))
