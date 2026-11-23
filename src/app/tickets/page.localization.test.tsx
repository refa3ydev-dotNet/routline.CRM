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
  usePanelCards: () => ({ tableSettings: { pagination: 25 }, saveTableSettings: vi.fn() }),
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

vi.mock('@/services/tickets', () => ({
  ticketsService: {
    getAll: state.getAll,
    advancedSearch: vi.fn(),
    getFilterFields: state.getFilterFields,
    update: vi.fn(),
    delete: vi.fn(),
    bulk: vi.fn(),
    export: vi.fn(),
  },
}))

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}))

vi.mock('./create-ticket-sheet', () => ({ CreateTicketSheet: () => null }))
vi.mock('./SavedViewDialog', () => ({ SavedViewDialog: () => null }))
vi.mock('@/components/crm/RecordPreviewPanel', () => ({ RecordPreviewPanel: () => null }))
vi.mock('@/components/crm/PropertyHistoryPanel', () => ({ PropertyHistoryPanel: () => null }))

import { SettingsLanguageProvider } from '@/components/settings/SettingsLanguageProvider'
import TicketsPage from './page'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

const sampleTickets = [
  {
    id: 'tkt-1',
    subject: 'تحديث الفاتورة',
    content: 'تفاصيل التذكرة',
    status: 'open',
    priority: 'high',
    pipeline: 'Support Pipeline',
    source: 'email',
    category: 'Billing',
    resolution: '',
    owner_id: 'm-1',
    owner: { id: 'm-1', first_name: 'نادية', last_name: 'حسن' },
    contact_id: null,
    contact: null,
    company_id: null,
    company: null,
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
    subject: 'مشكلة تسجيل الدخول',
    content: 'انقطاع الجلسة',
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
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  vi.clearAllMocks()
})

async function renderTicketsPage(language: 'en' | 'ar') {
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
        <TicketsPage />
      </SettingsLanguageProvider>
    )
  })
  await act(async () => {})
  return host
}

describe('TicketsPage localization', () => {
  it('renders full Arabic RTL labels, tabs, status/priority badges, and Latin numerals', async () => {
    const host = await renderTicketsPage('ar')
    const rootEl = host.querySelector('[dir]')
    expect(rootEl?.getAttribute('dir')).toBe('rtl')
    expect(rootEl?.getAttribute('lang')).toBe('ar')

    const text = host.textContent || ''
    expect(text).toContain('التذاكر')
    expect(text).toContain('إنشاء تذكرة')
    expect(text).toContain('كل التذاكر')
    expect(text).toContain('تذاكري')
    expect(text).toContain('التذاكر المفتوحة')
    expect(text).toContain('التذاكر المغلقة')
    expect(text).toContain('بانتظار الرد')
    expect(text).toContain('مكرر')
    expect(text).toContain('تحديث الفاتورة')
    expect(text).toContain('مفتوحة')
    expect(text).toContain('بانتظار العميل')
    expect(text).toContain('مسار عمل الدعم')
    expect(text).toContain('عالية')
    expect(text).toContain('عاجلة')
    expect(text).toContain('بريد إلكتروني')
    expect(text).not.toMatch(/[٠-٩]/)
  })

  it('renders English LTR labels when language is en', async () => {
    const host = await renderTicketsPage('en')
    const rootEl = host.querySelector('[dir]')
    expect(rootEl?.getAttribute('dir')).toBe('ltr')
    const text = host.textContent || ''
    expect(text).toContain('Tickets')
    expect(text).toContain('Create ticket')
    expect(text).toContain('All tickets')
    expect(text).toContain('Open tickets')
    expect(text).toContain('Closed tickets')
    expect(text).toContain('High')
    expect(text).toContain('Email')
  })
})
