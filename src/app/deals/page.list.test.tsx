import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  list: vi.fn(),
  stages: vi.fn(),
  query: vi.fn(),
  board: vi.fn(),
  tabs: [] as Array<{ id: string; label: string; closable?: boolean; count?: number }>,
  summaryStats: [] as Array<{ key: string; displayValue: () => string }>,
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
vi.mock('@/components/settings/SettingsLanguageProvider', () => ({ useSettingsLanguage: () => ({ language: 'en', dir: 'ltr' }) }))
vi.mock('@/services/auth', () => ({ authService: { listProfiles: async () => ({ data: [{ id: 'member-a', first_name: 'Alice', last_name: '' }] }) } }))
vi.mock('@/services/pipelines', () => ({ pipelinesService: { list: state.list, stages: state.stages } }))
vi.mock('@/services/deals', () => ({ dealsService: { getAll: state.query, board: state.board, moveStage: vi.fn() } }))
vi.mock('@/services/saved-views', () => ({ savedViewsService: {
  list: async () => [], options: async () => ({ can_create_private: true, can_share: false, teams: [] }),
} }))
vi.mock('@/lib/audit', () => ({ logAudit: vi.fn() }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))

vi.mock('./DealsPageHeader', () => ({
  DealsPageHeader: ({ tabItems, setActiveTab }: {
    tabItems: Array<{ id: string; label: string; closable?: boolean; count?: number }>
    setActiveTab: (id: string) => void
  }) => {
    state.tabs = tabItems
    return <div>{tabItems.map(tab =>
      <button key={tab.id} data-testid={`tab-${tab.id}`} onClick={() => setActiveTab(tab.id)}>
        {`${tab.label}#${tab.count ?? 'x'}`}
      </button>)}</div>
  },
}))
vi.mock('./DealsTableView', () => ({ DealsTableView: () => <div data-testid="table" /> }))
vi.mock('./DealsBoardView', () => ({ DealsBoardView: () => <div data-testid="board" /> }))
vi.mock('@/components/crm/SummaryStatsBar', () => ({
  SummaryStatsBar: ({ stats }: { stats: Array<{ key: string; displayValue: () => string }> }) => {
    state.summaryStats = stats
    return <div data-testid="summary-bar" />
  },
}))
vi.mock('@/components/crm/CrmFilterSidebar', () => ({ CrmFilterSidebar: () => null }))
vi.mock('@/components/crm/CrmColumnEditor', () => ({ CrmColumnEditor: () => null }))
vi.mock('@/components/crm/ExportSlideOver', () => ({ ExportSlideOver: () => null }))
vi.mock('@/components/crm/CrmFilterBar', () => ({
  CrmFilterBar: ({ onViewModeChange }: { onViewModeChange: (mode: 'table' | 'board') => void }) =>
    <button data-testid="table-mode" onClick={() => onViewModeChange('table')}>Table</button>,
}))

import { invalidatePipelinesCache } from '@/hooks/use-pipelines'
import DealsPage from './page'

const dealRow = { id: 'deal-a', title: 'Deal', stage: 'new', stage_id: 'stage-a', amount: 10, created_at: '2026-01-01' }

const listResult = (meta: Record<string, unknown>, summary: unknown = null, data: unknown[] = [dealRow]) => ({
  data, error: null, meta, summary,
})

describe('Deals server list', () => {
  let container: HTMLDivElement
  let root: Root

  const click = async (id: string) => {
    const button = container.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)
    expect(button).not.toBeNull()
    await act(async () => { button!.click() })
  }

  const tabLabel = (id: string) => container.querySelector(`[data-testid="tab-${id}"]`)?.textContent

  beforeEach(() => {
    localStorage.clear()
    state.workspaceId = 'workspace-a'
    invalidatePipelinesCache()
    state.list.mockReset().mockResolvedValue({ data: [{ id: 'pipeline-a', name: 'A', is_default: true }], error: null })
    state.stages.mockReset().mockResolvedValue({ data: [
      { id: 'stage-a', pipeline_id: 'pipeline-a', code: 'new', name: 'New', stage_order: 1, category: 'open', probability: 10 },
    ], error: null })
    state.query.mockReset()
    // The board fetches its own endpoint; it delegates to the same list mock so each test's
    // configuration drives both, grouped into columns the way the server returns them.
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
    state.tabs = []
    state.summaryStats = []
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    invalidatePipelinesCache()
  })

  it('takes every tab count from meta.counts instead of the current total', async () => {
    state.query.mockResolvedValue(listResult({
      page: 1, limit: 25, total: 1, workspaceTotal: 9, viewTotal: 1,
      counts: { all: 5, mine: 2, won: 1, lost: 3 },
    }))
    await act(async () => { root.render(<DealsPage />) })
    expect(tabLabel('all')).toContain('#5')
    expect(tabLabel('my')).toContain('#2')
    expect(tabLabel('won')).toContain('#1')
    expect(tabLabel('lost')).toContain('#3')
  })

  it('offers the first-run empty state only when the workspace has no deals', async () => {
    state.query.mockResolvedValue(listResult({
      page: 1, limit: 25, total: 0, workspaceTotal: 0,
      counts: { all: 0, mine: 0, won: 0, lost: 0 },
    }, null, []))
    await act(async () => { root.render(<DealsPage />) })
    expect(container.textContent).toContain('No deals yet')
    expect(container.textContent).not.toContain('No deals found')
  })

  it('shows the filtered empty state when the workspace still has deals', async () => {
    state.query.mockResolvedValue(listResult({
      page: 1, limit: 25, total: 0, workspaceTotal: 5,
      counts: { all: 0, mine: 0, won: 0, lost: 0 },
    }, { count: 0, totals_by_currency: [], no_close_date: 0, duplicates: 0, unassigned: 0 }, []))
    await act(async () => { root.render(<DealsPage />) })
    await click('table-mode')
    expect(container.textContent).toContain('No deals found')
    expect(container.textContent).not.toContain('No deals yet')
  })

  it('feeds the summary bar from the server summary instead of local math', async () => {
    state.query.mockResolvedValue(listResult({
      page: 1, limit: 25, total: 1, workspaceTotal: 9, viewTotal: 1,
      counts: { all: 1, mine: 0, won: 0, lost: 0 },
    }, {
      count: 3,
      totals_by_currency: [{ currency: 'USD', amount: 30, weighted: 12 }],
      no_close_date: 7, duplicates: 2, unassigned: 4,
    }))
    await act(async () => { root.render(<DealsPage />) })
    await click('table-mode')
    expect(container.querySelector('[data-testid="summary-bar"]')).not.toBeNull()
    const stat = (key: string) => state.summaryStats.find(item => item.key === key)
    expect(stat('all')?.displayValue()).toBe('1')
    expect(stat('no_close_date')?.displayValue()).toBe('7')
    expect(stat('unassigned')?.displayValue()).toBe('4')
    expect(stat('duplicates')?.displayValue()).toBe('2')
  })

  it('ignores legacy tab storage without reading or mutating it and keeps immutable system tabs', async () => {
    const legacy = JSON.stringify([{ id: 'vip', label: 'VIP deals', closable: true }])
    localStorage.setItem('crm_deal_tabs', legacy)
    localStorage.setItem('deals-pinned-filters_data', 'untouched filters')
    localStorage.setItem('crm_deal_visible_columns', 'untouched columns')
    const reads = vi.spyOn(Storage.prototype, 'getItem')
    const writes = vi.spyOn(Storage.prototype, 'setItem')
    const deletes = vi.spyOn(Storage.prototype, 'removeItem')
    state.query.mockResolvedValue(listResult({
      page: 1, limit: 25, total: 1, workspaceTotal: 9,
      counts: { all: 1, mine: 0, won: 0, lost: 0 },
    }))
    await act(async () => { root.render(<DealsPage />) })
    const ids = state.tabs.map(tab => tab.id)
    expect(ids).toEqual(['all', 'my', 'won', 'lost'])
    expect(state.tabs.every(tab => tab.closable === false)).toBe(true)
    for (const key of ['crm_deal_tabs', 'deals-pinned-filters_data', 'crm_deal_visible_columns']) {
      expect(reads.mock.calls.some(([read]) => read === key)).toBe(false)
      expect(writes.mock.calls.some(([written]) => written === key)).toBe(false)
      expect(deletes.mock.calls.some(([removed]) => removed === key)).toBe(false)
    }
    reads.mockRestore(); writes.mockRestore(); deletes.mockRestore()
    expect(localStorage.getItem('crm_deal_tabs')).toBe(legacy)
    expect(tabLabel('all')).not.toContain('Local view')
  })
})

vi.mock('@/hooks/use-realtime-records', () => ({ useRealtimeRecords: () => {} }))
