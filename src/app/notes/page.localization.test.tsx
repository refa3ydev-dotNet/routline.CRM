import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  language: 'en' as 'en' | 'ar',
  getAll: vi.fn(),
  getFilterFields: vi.fn(),
  listProfiles: vi.fn(),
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
    get: vi.fn(async () => ({ language: state.language })),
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

vi.mock('@/services/notes', () => ({
  notesService: {
    getAll: state.getAll,
    getFilterFields: state.getFilterFields,
    update: vi.fn(),
    bulk: vi.fn(),
    export: vi.fn(),
  },
}))

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}))

vi.mock('./create-note-sheet', () => ({ CreateNoteSheet: () => null }))
vi.mock('@/components/crm/RecordPreviewPanel', () => ({ RecordPreviewPanel: () => null }))
vi.mock('@/components/crm/PropertyHistoryPanel', () => ({ PropertyHistoryPanel: () => null }))

import { SettingsLanguageProvider } from '@/components/settings/SettingsLanguageProvider'
import NotesPage from './page'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

const sampleNotes = [
  {
    id: 'note-1',
    title: 'ملاحظة المتابعة 0',
    content: '<p>تفاصيل الاجتماع الأول</p>',
    plain_text: 'تفاصيل الاجتماع الأول',
    owner_id: 'm-1',
    owner: { id: 'm-1', first_name: 'نادية', last_name: 'حسن' },
    author: { id: 'm-1', first_name: 'نادية', last_name: 'حسن' },
    contact_id: null,
    contact: null,
    company_id: null,
    company: null,
    deal_id: null,
    deal: null,
    custom_fields: {},
    created_at: '2026-11-12T10:00:00.000Z',
    updated_at: '2026-11-12T10:00:00.000Z',
    version: 'v-1',
  },
]

beforeEach(() => {
  localStorage.clear()
  state.language = 'en'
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
    data: [{ id: 'm-1', first_name: 'نادية', last_name: 'حسن' }],
    error: null,
  })
  state.getFilterFields.mockResolvedValue({
    fields: [],
    date_presets: ['today'],
    time_zone: 'Africa/Cairo',
  })
  state.getAll.mockResolvedValue({
    data: sampleNotes,
    error: null,
    meta: {
      page: 1,
      limit: 25,
      total: 1,
      view_total: 1,
      workspace_total: 1,
      workspace_today: '2026-11-13',
      counts: { all: 1, my: 1, linked: 0, unlinked: 1, duplicates: 0 },
    },
  })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  vi.clearAllMocks()
})

async function renderNotesPage(language: 'en' | 'ar') {
  state.language = language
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
        <NotesPage />
      </SettingsLanguageProvider>
    )
  })
  await act(async () => {})
  return host
}

describe('NotesPage localization', () => {
  it('renders full Arabic RTL labels, tabs, columns, and Latin numerals', async () => {
    const host = await renderNotesPage('ar')
    const rootEl = host.querySelector('[dir]')
    expect(rootEl?.getAttribute('dir')).toBe('rtl')
    expect(rootEl?.getAttribute('lang')).toBe('ar')

    const text = host.textContent || ''
    expect(text).toContain('الملاحظات')
    expect(text).toContain('إنشاء ملاحظة')
    expect(text).toContain('كل الملاحظات')
    expect(text).toContain('ملاحظاتي')
    expect(text).toContain('مرتبطة')
    expect(text).toContain('غير مرتبطة')
    expect(text).toContain('عنوان الملاحظة')
    expect(text).toContain('محتوى الملاحظة')
    expect(text).toContain('ملاحظة المتابعة 0')
    expect(text).not.toMatch(/[٠-٩]/)
  })

  it('renders English LTR labels when language is en', async () => {
    const host = await renderNotesPage('en')
    const rootEl = host.querySelector('[dir]')
    expect(rootEl?.getAttribute('dir')).toBe('ltr')
    const text = host.textContent || ''
    expect(text).toContain('Notes')
    expect(text).toContain('Create note')
    expect(text).toContain('All notes')
  })
})
