import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  getAll: vi.fn(),
  advancedSearch: vi.fn(),
  getFilterFields: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  bulk: vi.fn(),
  export: vi.fn(),
  listProfiles: vi.fn(),
  realtimeCalls: [] as Array<{ workspaceId?: string | null; resources: string[]; onChange: () => void }>,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ workspaceId: 'ws-1', loading: false, user: { id: 'u-1', profileId: 'm-1' } }),
}))

vi.mock('@/hooks/use-permissions', () => ({
  usePermissions: () => ({ canEdit: true, canCreate: true, canDelete: true }),
}))

vi.mock('@/hooks/use-panel-cards', () => ({
  usePanelCards: () => ({ tableSettings: { pagination: 25 }, saveTableSettings: vi.fn() }),
}))

vi.mock('@/hooks/use-settings-language', () => ({
  useSettingsLanguage: () => ({ language: 'en' as const, dir: 'ltr' as const }),
}))

vi.mock('@/hooks/use-realtime-records', () => ({
  useRealtimeRecords: (args: { workspaceId?: string | null; resources: string[]; onChange: () => void }) => {
    state.realtimeCalls.push(args)
  },
}))

vi.mock('@/services/auth', () => ({
  authService: { listProfiles: state.listProfiles },
}))

vi.mock('@/services/saved-views', () => ({
  savedViewsService: {
    list: vi.fn(async () => []),
    options: vi.fn(async () => ({ can_create_private: true, can_share: false, teams: [] })),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    reorder: vi.fn(),
  },
}))

vi.mock('@/services/tickets', () => ({
  ticketsService: {
    getAll: state.getAll,
    advancedSearch: state.advancedSearch,
    getFilterFields: state.getFilterFields,
    update: state.update,
    delete: state.delete,
    bulk: state.bulk,
    export: state.export,
  },
}))

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}))

vi.mock('./create-ticket-sheet', () => ({ CreateTicketSheet: () => null }))
vi.mock('./SavedViewDialog', () => ({ SavedViewDialog: () => null }))
vi.mock('@/components/crm/RecordPreviewPanel', () => ({ RecordPreviewPanel: () => null }))
vi.mock('@/components/crm/PropertyHistoryPanel', () => ({ PropertyHistoryPanel: () => null }))

import TicketsPage from './page'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

const sampleTickets = [
  {
    id: 'tkt-1',
    subject: 'Billing invoice mismatch',
    content: 'Customer charged twice for May',
    status: 'open',
    priority: 'high',
    pipeline: 'Support Pipeline',
    source: 'email',
    category: 'Billing',
    resolution: '',
    owner_id: 'm-1',
    owner: { id: 'm-1', first_name: 'Nadia', last_name: 'Hassan' },
    contact_id: 'c-1',
    contact: { id: 'c-1', name: 'Mona Ali', subtitle: 'mona@acme.com' },
    company_id: 'comp-1',
    company: { id: 'comp-1', name: 'Acme Corp', subtitle: 'acme.com' },
    deal_id: null,
    deal: null,
    assigned_teams: [],
    close_date: null,
    last_closed_date: null,
    created_at: '2026-11-12T10:00:00.000Z',
    updated_at: '2026-11-12T10:00:00.000Z',
    version: 'v-1',
  },
  {
    id: 'tkt-2',
    subject: 'SSO callback timeout',
    content: 'Timeout when exchanging SAML token',
    status: 'waiting',
    priority: 'urgent',
    pipeline: 'Support Pipeline',
    source: 'chat',
    category: 'Technical',
    resolution: '',
    owner_id: null,
    owner: null,
    contact_id: null,
    contact: null,
    company_id: null,
    company: null,
    deal_id: null,
    deal: null,
    assigned_teams: [],
    close_date: null,
    last_closed_date: null,
    created_at: '2026-11-12T09:00:00.000Z',
    updated_at: '2026-11-12T09:00:00.000Z',
    version: 'v-2',
  },
]

beforeEach(() => {
  localStorage.clear()
  state.realtimeCalls = []
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: () => ({
      matches: false,
      media: '',
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  })
  if (typeof URL.createObjectURL !== 'function') {
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:mock') })
  } else {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock')
  }
  if (typeof URL.revokeObjectURL !== 'function') {
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
  } else {
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  }
  state.listProfiles.mockResolvedValue({
    data: [
      { id: 'm-1', first_name: 'Nadia', last_name: 'Hassan' },
      { id: 'm-2', first_name: 'Omar', last_name: 'Khaled' },
    ],
    error: null,
  })
  state.getFilterFields.mockResolvedValue({
    fields: [],
    date_presets: ['today', 'this_week'],
    time_zone: 'Africa/Cairo',
    pipelines: ['Support Pipeline'],
    categories: ['Billing', 'Technical'],
  })
  state.getAll.mockResolvedValue({
    data: sampleTickets,
    error: null,
    meta: {
      page: 1,
      limit: 25,
      total: 2,
      view_total: 2,
      workspace_total: 2,
      workspace_today: '2026-11-13',
      counts: {
        all: 2,
        my: 1,
        unassigned: 1,
        open: 2,
        closed: 0,
        waiting: 1,
        duplicates: 0,
      },
    },
  })
  state.update.mockResolvedValue({ data: { ...sampleTickets[0], status: 'closed', version: 'v-1b' }, error: null })
  state.delete.mockResolvedValue({ error: null })
  state.bulk.mockResolvedValue({ data: { action: 'delete', succeeded: 1, failed: 0, errors: [] }, error: null })
  state.export.mockResolvedValue({
    data: { csv: 'Subject,Status\nBilling invoice mismatch,new\n', count: 2, truncated: false, file_name: 'tickets.csv' },
    error: null,
  })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  vi.clearAllMocks()
})

async function renderTicketsPage() {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  dispose = async () => {
    await act(async () => root.unmount())
    host.remove()
  }
  await act(async () => {
    root.render(<TicketsPage />)
  })
  await act(async () => {})
  return host
}

describe('TicketsPage', () => {
  it('renders tickets table links, summary stats, and switches base_view tabs', async () => {
    const host = await renderTicketsPage()

    const link = host.querySelector('a[href="/tickets/tkt-1"]')
    expect(link?.textContent).toContain('Billing invoice mismatch')
    expect(host.textContent).toContain('Nadia Hassan')
    expect(host.textContent).toContain('Mona Ali')
    expect(host.textContent).toContain('Acme Corp')

    const openTab = Array.from(host.querySelectorAll('[role="tab"]')).find((el) =>
      el.textContent?.includes('Open tickets')
    ) as HTMLElement | undefined
    expect(openTab).toBeTruthy()

    await act(async () => {
      openTab!.click()
    })
    await act(async () => {})

    expect(state.getAll).toHaveBeenLastCalledWith(
      expect.objectContaining({ baseView: 'open' }),
      expect.any(Object)
    )
  })

  it('subscribes to tickets and saved_views realtime updates and refreshes on change', async () => {
    await renderTicketsPage()

    const ticketsSub = state.realtimeCalls.find(
      (call) => call.resources.includes('tickets') && call.resources.includes('saved_views')
    )
    expect(ticketsSub?.workspaceId).toBe('ws-1')
    expect(ticketsSub?.resources).toEqual(['tickets', 'saved_views'])
    const callsBefore = state.getAll.mock.calls.length

    await act(async () => {
      ticketsSub?.onChange()
    })
    await act(async () => {})

    expect(state.getAll.mock.calls.length).toBeGreaterThan(callsBefore)
  })

  it('supports inline status update with If-Match version, bulk delete with versions, and CSV export', async () => {
    const host = await renderTicketsPage()

    const rows = Array.from(host.querySelectorAll('tbody tr'))
    expect(rows.length).toBe(2)

    const statusCell = Array.from(rows[0].querySelectorAll('td')).find((td) => td.textContent?.trim() === 'Open')
    const inlineEditBtn = statusCell?.querySelector('button')
    expect(inlineEditBtn).toBeTruthy()

    await act(async () => {
      inlineEditBtn!.click()
    })
    await act(async () => {})

    const closedMenuItem = Array.from(document.body.querySelectorAll('[role="menuitem"]')).find((el) =>
      el.textContent?.includes('Closed')
    )
    expect(closedMenuItem).toBeTruthy()

    await act(async () => {
      ;(closedMenuItem as HTMLElement).click()
    })
    await act(async () => {})
    await act(async () => {})

    expect(state.update).toHaveBeenCalledWith('tkt-1', { status: 'closed' }, undefined, 'v-1')

    const rowCheckbox = host.querySelector('tbody tr [aria-label="Select row"]') as HTMLElement | null
    expect(rowCheckbox).toBeTruthy()
    await act(async () => {
      rowCheckbox!.click()
    })
    await act(async () => {})

    expect(host.textContent).toContain('1 ticket selected')

    const toolbar = host.querySelector('[aria-label="Bulk actions"]')
    const bulkDeleteBtn = Array.from(toolbar?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes('Delete')
    )
    expect(bulkDeleteBtn).toBeTruthy()

    await act(async () => {
      bulkDeleteBtn!.click()
    })
    await act(async () => {})

    const confirmDeleteBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'Delete 1 ticket'
    )
    expect(confirmDeleteBtn).toBeTruthy()

    await act(async () => {
      confirmDeleteBtn!.click()
    })
    await act(async () => {})

    expect(state.bulk).toHaveBeenCalledWith('delete', ['tkt-1'], { versions: { 'tkt-1': 'v-1' } })

    const exportBtn = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes('Export'))
    expect(exportBtn).toBeTruthy()

    await act(async () => {
      exportBtn!.click()
    })
    await act(async () => {})

    const exportSubmitBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Export 2 records')
    )
    expect(exportSubmitBtn).toBeTruthy()

    await act(async () => {
      exportSubmitBtn!.click()
    })
    await act(async () => {})

    expect(state.export).toHaveBeenCalled()
  })
})
