import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  getAll: vi.fn(),
  search: vi.fn(),
  getFilterFields: vi.fn(),
  bulk: vi.fn(),
  exportCsv: vi.fn(),
  listProfiles: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  toastInfo: vi.fn(),
  sidebarProps: null as null | {
    onUpdateText?: (prop: string, val: string) => void
    onUpdateNumber?: (prop: string, bound: 'min' | 'max', val: string) => void
    onUpdateDate?: (prop: string, val: string) => void
    onAddAdvancedFilter?: (f: { id: string; property: string; operator: string; value: string }) => void
  },
  exportProps: null as null | {
    open: boolean
    onExport: (format: 'csv' | 'xlsx' | 'pdf', columnIds: string[], scope: 'all' | 'filtered' | 'selected') => Promise<void | boolean>
  },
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
  usePanelCards: () => ({ tableSettings: {}, saveTableSettings: vi.fn() }),
}))

vi.mock('@/hooks/use-realtime-records', () => ({
  useRealtimeRecords: () => {},
}))

vi.mock('@/services/personal-profile', () => ({
  personalProfileService: {
    get: vi.fn(async () => ({ language: 'en' })),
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

vi.mock('@/services/calls', () => ({
  callsService: {
    getAll: state.getAll,
    search: state.search,
    getFilterFields: state.getFilterFields,
    update: vi.fn(),
    bulk: state.bulk,
    exportCsv: state.exportCsv,
  },
}))

vi.mock('sonner', () => ({
  toast: {
    success: state.toastSuccess,
    error: state.toastError,
    info: state.toastInfo,
  },
}))

vi.mock('./create-call-sheet', () => ({ CreateCallSheet: () => null }))
vi.mock('@/components/crm/RecordPreviewPanel', () => ({ RecordPreviewPanel: () => null }))
vi.mock('@/components/crm/PropertyHistoryPanel', () => ({ PropertyHistoryPanel: () => null }))

vi.mock('@/components/crm/CrmFilterSidebar', () => ({
  CrmFilterSidebar: (props: NonNullable<typeof state.sidebarProps>) => {
    state.sidebarProps = props
    return null
  },
}))

vi.mock('@/components/crm/ExportSlideOver', () => ({
  ExportSlideOver: (props: NonNullable<typeof state.exportProps>) => {
    state.exportProps = props
    return null
  },
}))

import { SettingsLanguageProvider } from '@/components/settings/SettingsLanguageProvider'
import DateTimePicker from '@/components/shared/date-time-picker'
import { formatLocalCallDateTime, pickerCallDateTimeToIso } from '@/lib/field-configs/calls'
import CallsPage from './page'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

const sampleCalls = [
  {
    id: 'call-1',
    workspace_id: 'ws-1',
    type: 'call' as const,
    title: 'VIP follow up',
    description: 'Discuss contract',
    call_direction: 'inbound' as const,
    call_outcome: 'connected' as const,
    duration_seconds: 180,
    call_duration: '03:00',
    phone_number: '+201001234567',
    recording_url: null,
    call_recording_url: null,
    call_at: '2026-11-12T10:17:00.000Z',
    completed: true,
    owner_id: 'm-1',
    owner: { id: 'm-1', first_name: 'Ahmed', last_name: 'Salem' },
    contact_id: null,
    contact: null,
    company_id: null,
    company: null,
    deal_id: null,
    ticket_id: null,
    created_at: '2026-11-12T10:17:00.000Z',
    updated_at: '2026-11-12T10:17:00.000Z',
    version: 'v-1',
  },
  {
    id: 'call-2',
    workspace_id: 'ws-1',
    type: 'call' as const,
    title: 'Renewal check-in',
    description: 'Follow up later',
    call_direction: 'outbound' as const,
    call_outcome: 'no_answer' as const,
    duration_seconds: 45,
    call_duration: '00:45',
    phone_number: '+201009998877',
    recording_url: null,
    call_recording_url: null,
    call_at: '2026-11-12T12:00:00.000Z',
    completed: true,
    owner_id: 'm-1',
    owner: { id: 'm-1', first_name: 'Ahmed', last_name: 'Salem' },
    contact_id: null,
    contact: null,
    company_id: null,
    company: null,
    deal_id: null,
    ticket_id: null,
    created_at: '2026-11-12T12:00:00.000Z',
    updated_at: '2026-11-12T12:00:00.000Z',
    version: 'v-2',
  },
]

function makeListResponse(items = sampleCalls) {
  return {
    data: items,
    error: null,
    meta: {
      page: 1,
      limit: 25,
      total: items.length,
      view_total: items.length,
      workspace_total: items.length,
      workspace_today: '2026-11-14',
      counts: {
        all: items.length,
        total: items.length,
        my: items.length,
        recorded: 0,
        inbound: 1,
        outbound: 1,
        outgoing: 1,
        unassigned: 0,
        duplicates: 0,
      },
    },
  }
}

beforeEach(() => {
  localStorage.clear()
  state.sidebarProps = null
  state.exportProps = null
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
  state.listProfiles.mockResolvedValue({
    data: [{ id: 'm-1', first_name: 'Ahmed', last_name: 'Salem' }],
    error: null,
  })
  state.getFilterFields.mockResolvedValue({
    fields: [],
    date_presets: ['today', 'yesterday', 'last_7_days'],
    time_zone: 'Africa/Cairo',
  })
  state.getAll.mockResolvedValue(makeListResponse())
  state.search.mockResolvedValue(makeListResponse())
  state.exportCsv.mockResolvedValue({ error: null, filename: 'calls.csv' })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  vi.clearAllMocks()
})

async function renderCallsPage() {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  dispose = async () => {
    await act(async () => root.unmount())
    host.remove()
  }
  await act(async () => {
    root.render(
      <SettingsLanguageProvider scoped={false}>
        <CallsPage />
      </SettingsLanguageProvider>
    )
  })
  await act(async () => {})
  return host
}

function findButtonByText(root: ParentNode, text: string): HTMLButtonElement | undefined {
  return Array.from(root.querySelectorAll('button')).find((b) =>
    b.textContent?.includes(text)
  ) as HTMLButtonElement | undefined
}

describe('Call timestamp timezone and minute precision', () => {
  it('converts local picker datetime strings to UTC ISO timestamps without drift', () => {
    const formatted = formatLocalCallDateTime('2026-11-12T10:17:00.000Z')
    expect(formatted).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:17 (AM|PM)$/)

    const iso = pickerCallDateTimeToIso(formatted)
    expect(iso).toBe('2026-11-12T10:17:00.000Z')

    const localIso = pickerCallDateTimeToIso('2026-11-14 02:17 PM')
    expect(localIso).toBe(new Date(2026, 10, 14, 14, 17, 0, 0).toISOString())
  })

  it('preserves arbitrary non-30-minute values in DateTimePicker', async () => {
    const onChange = vi.fn()
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    dispose = async () => {
      await act(async () => root.unmount())
      host.remove()
    }
    await act(async () => {
      root.render(<DateTimePicker value="2026-11-12 02:17 PM" onChange={onChange} />)
    })
    expect(host.querySelector('[data-field="h"]')?.textContent).toBe('02')
    expect(host.querySelector('[data-field="m"]')?.textContent).toBe('17')
    expect(host.querySelector('[data-field="ap"]')?.textContent).toBe('PM')
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('CallsPage filtered export and bulk failure handling', () => {
  it('forwards sidebar extra filters, relative date rules, and advancedFilters to filtered CSV export', async () => {
    await renderCallsPage()
    expect(state.sidebarProps).not.toBeNull()

    await act(async () => {
      state.sidebarProps?.onUpdateText?.('title', 'VIP')
      state.sidebarProps?.onUpdateNumber?.('duration_seconds', 'min', '60')
      state.sidebarProps?.onUpdateDate?.('created_at', 'today')
      state.sidebarProps?.onAddAdvancedFilter?.({
        id: 'adv-1',
        property: 'phone_number',
        operator: 'contains',
        value: '+2010',
      })
    })
    await act(async () => {})

    expect(state.search).toHaveBeenCalled()
    const lastSearchArg = state.search.mock.calls.at(-1)?.[0]
    expect(lastSearchArg?.where?.rules).toEqual(
      expect.arrayContaining([
        { field: 'title', operator: 'contains', value: 'VIP' },
        { field: 'duration_seconds', operator: 'greater_or_equal', value: 60 },
        { field: 'created_at', operator: 'relative', value: 'today' },
        { field: 'phone_number', operator: 'contains', value: '+2010' },
      ])
    )

    expect(state.exportProps).not.toBeNull()
    await act(async () => {
      await state.exportProps?.onExport('csv', ['title', 'call_at'], 'filtered')
    })

    expect(state.exportCsv).toHaveBeenCalledTimes(1)
    const exportCall = state.exportCsv.mock.calls[0]
    expect(exportCall[1]).toMatchObject({ scope: 'filtered', columns: ['title', 'call_at'] })
    const exportedWhere = JSON.parse(exportCall[0].filters)
    expect(exportedWhere.op).toBe('and')
    expect(exportedWhere.rules).toEqual(
      expect.arrayContaining([
        { field: 'title', operator: 'contains', value: 'VIP' },
        { field: 'duration_seconds', operator: 'greater_or_equal', value: 60 },
        { field: 'created_at', operator: 'relative', value: 'today' },
        { field: 'phone_number', operator: 'contains', value: '+2010' },
      ])
    )
  })

  it('does not toast false success and keeps failed IDs selected after bulk delete failures', async () => {
    const host = await renderCallsPage()

    // Select both rows via row checkboxes (index 0 is header select-all, 1 and 2 are call-1 and call-2).
    const checkboxes = Array.from(host.querySelectorAll('[role="checkbox"]')) as HTMLElement[]
    expect(checkboxes.length).toBeGreaterThanOrEqual(3)

    await act(async () => {
      checkboxes[1].click()
      checkboxes[2].click()
    })
    await act(async () => {})
    expect(host.textContent).toContain('2 calls selected')

    // Case 1: All selected rows fail on bulk delete -> no success toast, error toast, both remain selected.
    state.bulk.mockResolvedValueOnce({
      data: {
        operation: 'delete',
        total: 2,
        succeeded: 0,
        failed: 2,
        results: [
          { id: 'call-1', ok: false, code: 'forbidden' },
          { id: 'call-2', ok: false, code: 'conflict' },
        ],
      },
      error: null,
    })

    const bulkDeleteTrigger = findButtonByText(host, 'Delete')
    expect(bulkDeleteTrigger).toBeDefined()
    await act(async () => {
      bulkDeleteTrigger?.click()
    })
    await act(async () => {})

    const confirmDeleteBtn = Array.from(document.body.querySelectorAll('[role="alertdialog"] button')).find(
      (b) => b.textContent?.includes('Delete') && !b.textContent?.includes('Cancel')
    ) as HTMLButtonElement | undefined
    expect(confirmDeleteBtn).toBeDefined()

    await act(async () => {
      confirmDeleteBtn?.click()
    })
    await act(async () => {})

    expect(state.bulk).toHaveBeenCalledWith('delete', ['call-1', 'call-2'], {
      versions: { 'call-1': 'v-1', 'call-2': 'v-2' },
    })
    expect(state.toastSuccess).not.toHaveBeenCalled()
    expect(state.toastError).toHaveBeenCalledTimes(1)
    expect(host.textContent).toContain('2 calls selected')

    // Case 2: Partial failure (call-1 succeeds, call-2 fails) -> keeps ONLY call-2 selected.
    vi.clearAllMocks()
    state.getAll.mockResolvedValue(makeListResponse())
    state.bulk.mockResolvedValueOnce({
      data: {
        operation: 'delete',
        total: 2,
        succeeded: 1,
        failed: 1,
        results: [
          { id: 'call-1', ok: true, id_resolved: 'call-1' },
          { id: 'call-2', ok: false, code: 'forbidden' },
        ],
      },
      error: null,
    })

    const retryDeleteTrigger = findButtonByText(host, 'Delete')
    await act(async () => {
      retryDeleteTrigger?.click()
    })
    await act(async () => {})

    const retryConfirmBtn = Array.from(document.body.querySelectorAll('[role="alertdialog"] button')).find(
      (b) => b.textContent?.includes('Delete') && !b.textContent?.includes('Cancel')
    ) as HTMLButtonElement | undefined
    await act(async () => {
      retryConfirmBtn?.click()
    })
    await act(async () => {})

    expect(state.toastSuccess).toHaveBeenCalledTimes(1)
    expect(state.toastError).toHaveBeenCalledTimes(1)
    expect(host.textContent).toContain('1 call selected')
  })

  it('omits date_from and date_to from filtered CSV export when this_month is combined with a title filter', async () => {
    await renderCallsPage()
    expect(state.sidebarProps).not.toBeNull()

    await act(async () => {
      state.sidebarProps?.onUpdateText?.('title', 'VIP')
      state.sidebarProps?.onUpdateDate?.('callDate', 'this_month')
    })
    await act(async () => {})

    await act(async () => {
      await state.exportProps?.onExport('csv', ['title', 'call_at'], 'filtered')
    })

    expect(state.exportCsv).toHaveBeenCalledTimes(1)
    const exportQueryArg = state.exportCsv.mock.calls[0][0]
    expect(exportQueryArg.date_from).toBeUndefined()
    expect(exportQueryArg.date_to).toBeUndefined()
    const exportedWhere = JSON.parse(exportQueryArg.filters)
    expect(exportedWhere.rules).toEqual(
      expect.arrayContaining([
        { field: 'title', operator: 'contains', value: 'VIP' },
        { field: 'call_at', operator: 'relative', value: 'this_month' },
      ])
    )
  })
})
