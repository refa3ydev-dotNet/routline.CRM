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

vi.mock('@/services/calls', () => ({
  callsService: {
    getAll: state.getAll,
    search: vi.fn(),
    getFilterFields: state.getFilterFields,
    update: vi.fn(),
    bulk: vi.fn(),
    exportCsv: vi.fn(),
  },
}))

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}))

vi.mock('./create-call-sheet', () => ({ CreateCallSheet: () => null }))
vi.mock('@/components/crm/RecordPreviewPanel', () => ({ RecordPreviewPanel: () => null }))
vi.mock('@/components/crm/PropertyHistoryPanel', () => ({ PropertyHistoryPanel: () => null }))

import { SettingsLanguageProvider } from '@/components/settings/SettingsLanguageProvider'
import CallsPage from './page'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

const sampleCalls = [
  {
    id: 'call-1',
    workspace_id: 'ws-1',
    type: 'call' as const,
    title: 'مكالمة متابعة العميل',
    description: 'مناقشة بنود التعاقد',
    call_direction: 'inbound' as const,
    call_outcome: 'connected' as const,
    duration_seconds: 330,
    call_duration: '05:30',
    phone_number: '+201001234567',
    recording_url: 'https://example.com/rec-1.mp3',
    call_recording_url: 'https://example.com/rec-1.mp3',
    call_at: '2026-11-12T10:00:00.000Z',
    completed: true,
    owner_id: 'm-1',
    owner: { id: 'm-1', first_name: 'أحمد', last_name: 'سالم' },
    contact_id: 'c-1',
    contact: { id: 'c-1', name: 'سارة علي', first_name: 'سارة', last_name: 'علي' },
    company_id: null,
    company: null,
    deal_id: null,
    ticket_id: null,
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
    data: [{ id: 'm-1', first_name: 'أحمد', last_name: 'سالم' }],
    error: null,
  })
  state.getFilterFields.mockResolvedValue({
    fields: [],
    date_presets: ['today'],
    time_zone: 'Africa/Cairo',
  })
  state.getAll.mockResolvedValue({
    data: sampleCalls,
    error: null,
    meta: {
      page: 1,
      limit: 25,
      total: 1,
      view_total: 1,
      workspace_total: 1,
      workspace_today: '2026-11-14',
      counts: {
        all: 1,
        total: 1,
        my: 1,
        recorded: 1,
        inbound: 1,
        outbound: 0,
        outgoing: 0,
        unassigned: 0,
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

async function renderCallsPage(language: 'en' | 'ar') {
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
        <CallsPage />
      </SettingsLanguageProvider>
    )
  })
  await act(async () => {})
  return host
}

describe('CallsPage localization', () => {
  it('renders full Arabic RTL labels, tabs, columns, phone isolation, and Latin numerals', async () => {
    const host = await renderCallsPage('ar')
    const rootEl = host.querySelector('[dir]')
    expect(rootEl?.getAttribute('dir')).toBe('rtl')
    expect(rootEl?.getAttribute('lang')).toBe('ar')

    const text = host.textContent || ''
    expect(text).toContain('المكالمات')
    expect(text).toContain('تسجيل مكالمة')
    expect(text).toContain('كل المكالمات')
    expect(text).toContain('مكالماتي')
    expect(text).toContain('المسجلة')
    expect(text).toContain('واردة')
    expect(text).toContain('صادرة')
    expect(text).toContain('تم الاتصال')
    expect(text).toContain('عنوان المكالمة')
    expect(text).toContain('الاتجاه')
    expect(text).toContain('نتيجة المكالمة')
    expect(text).toContain('مدة المكالمة')
    expect(text).toContain('رقم الهاتف')
    expect(text).toContain('مكالمة متابعة العميل')

    const bdiElements = Array.from(host.querySelectorAll('bdi[dir="ltr"]'))
    const bdiTexts = bdiElements.map((el) => el.textContent)
    expect(bdiTexts).toContain('+201001234567')
    expect(bdiTexts).toContain('05:30')
    expect(text).not.toMatch(/[٠-٩]/)
  })

  it('renders English LTR labels when language is en', async () => {
    const host = await renderCallsPage('en')
    const rootEl = host.querySelector('[dir]')
    expect(rootEl?.getAttribute('dir')).toBe('ltr')
    const text = host.textContent || ''
    expect(text).toContain('Calls')
    expect(text).toContain('Log a call')
    expect(text).toContain('All calls')
  })
})
