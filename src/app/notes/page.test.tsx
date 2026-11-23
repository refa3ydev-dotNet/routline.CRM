import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  getAll: vi.fn(),
  advancedSearch: vi.fn(),
  getFilterFields: vi.fn(),
  update: vi.fn(),
  bulk: vi.fn(),
  export: vi.fn(),
  listProfiles: vi.fn(),
  onRealtimeChange: null as (() => void) | null,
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
  useRealtimeRecords: (opts: { onChange: () => void }) => {
    state.onRealtimeChange = opts.onChange
  },
}))

vi.mock('@/components/settings/SettingsLanguageProvider', () => ({
  useSettingsLanguage: () => ({ language: 'en', dir: 'ltr' }),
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

vi.mock('@/services/notes', () => ({
  notesService: {
    getAll: state.getAll,
    advancedSearch: state.advancedSearch,
    getFilterFields: state.getFilterFields,
    update: state.update,
    bulk: state.bulk,
    export: state.export,
  },
}))

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}))

vi.mock('./create-note-sheet', () => ({ CreateNoteSheet: () => null }))
vi.mock('@/components/crm/RecordPreviewPanel', () => ({ RecordPreviewPanel: () => null }))
vi.mock('@/components/crm/PropertyHistoryPanel', () => ({ PropertyHistoryPanel: () => null }))

import NotesPage from './page'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root

const makeNote = (i: number) => ({
  id: `note-${i}`,
  title: `Note title ${i}`,
  content: `<p>Note body ${i}</p>`,
  plain_text: `Note body ${i}`,
  owner_id: 'm-1',
  owner: { id: 'm-1', first_name: 'Nadia', last_name: 'Hassan' },
  author: { id: 'm-1', first_name: 'Nadia', last_name: 'Hassan' },
  contact_id: null,
  contact: null,
  company_id: null,
  company: null,
  deal_id: null,
  deal: null,
  custom_fields: {},
  created_at: '2026-11-12T10:00:00.000Z',
  updated_at: '2026-11-12T10:00:00.000Z',
  version: `v-${i}`,
})

const makeListResponse = (count = 2) => ({
  data: Array.from({ length: count }, (_, i) => makeNote(i)),
  error: null,
  meta: {
    page: 1,
    limit: 25,
    total: count,
    view_total: count,
    workspace_total: count,
    workspace_today: '2026-11-13',
    counts: { all: count, my: 1, linked: 0, unlinked: count, duplicates: 0 },
  },
})

beforeEach(() => {
  localStorage.clear()
  state.onRealtimeChange = null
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
    data: [{ id: 'm-1', first_name: 'Nadia', last_name: 'Hassan' }],
    error: null,
  })
  state.getFilterFields.mockResolvedValue({
    fields: [],
    date_presets: ['today'],
    time_zone: 'UTC',
  })
  state.getAll.mockResolvedValue(makeListResponse(2))
  state.update.mockResolvedValue({
    data: { ...makeNote(0), title: 'Updated note 0', version: 'v-new' },
    error: null,
  })
  state.bulk.mockResolvedValue({
    data: { succeeded: 1, failed: 0, results: [{ id: 'note-0', ok: true, code: null }] },
    error: null,
  })
  state.export.mockResolvedValue({
    data: { file_name: 'notes.csv', csv: 'title\nNote title 0', count: 1 },
    error: null,
  })

  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => {
    root.unmount()
  })
  container.remove()
  vi.clearAllMocks()
})

describe('NotesPage', () => {
  it('renders notes with /notes/[id] links, real members, and inline title edit with version', async () => {
    await act(async () => {
      root.render(<NotesPage />)
    })
    await act(async () => {})

    expect(state.getAll).toHaveBeenCalledTimes(1)
    expect(container.textContent).toContain('Note title 0')
    expect(container.textContent).toContain('Nadia Hassan')

    const titleLink = container.querySelector('a[href="/notes/note-0"]')
    expect(titleLink).not.toBeNull()

    const editBtn = container.querySelector('button[aria-label="Edit title"]') as HTMLButtonElement
    expect(editBtn).not.toBeNull()
    await act(async () => {
      editBtn.click()
    })

    const input = container.querySelector('td input') as HTMLInputElement
    expect(input).not.toBeNull()
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
        input,
        'Updated note 0'
      )
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })

    await act(async () => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    await act(async () => {})

    expect(state.update).toHaveBeenCalledWith(
      'note-0',
      { title: 'Updated note 0' },
      undefined,
      'v-0'
    )
  })

  it('switches base tabs and refreshes on SignalR realtime notification', async () => {
    await act(async () => {
      root.render(<NotesPage />)
    })
    await act(async () => {})

    const unlinkedTab = Array.from(container.querySelectorAll('[role="tab"]')).find((b) =>
      b.textContent?.includes('Unlinked')
    ) as HTMLElement | undefined
    expect(unlinkedTab).toBeDefined()

    await act(async () => {
      unlinkedTab?.click()
    })
    await act(async () => {})

    expect(state.getAll).toHaveBeenLastCalledWith(
      expect.objectContaining({ base_view: 'unlinked' }),
      expect.anything()
    )

    const beforeCalls = state.getAll.mock.calls.length
    await act(async () => {
      state.onRealtimeChange?.()
    })
    await act(async () => {})
    expect(state.getAll.mock.calls.length).toBeGreaterThan(beforeCalls)
  })
})
