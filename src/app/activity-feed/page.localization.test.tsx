import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  language: 'ar' as 'en' | 'ar',
  list: vi.fn(),
  getFilterFields: vi.fn(),
}))

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({
    workspaceId: 'ws-1',
    loading: false,
    user: { id: 'u-1', profileId: 'm-1' },
  }),
}))

vi.mock('@/components/settings/SettingsLanguageProvider', () => ({
  useSettingsLanguage: () => ({
    language: state.language,
    dir: state.language === 'ar' ? 'rtl' : 'ltr',
    setLanguage: vi.fn(),
  }),
}))

vi.mock('@/hooks/use-realtime-records', () => ({
  useRealtimeRecords: () => {},
}))

vi.mock('@/services/activity-feed', () => ({
  activityFeedService: {
    list: state.list,
    getFilterFields: state.getFilterFields,
  },
}))

vi.mock('@/lib/error-reporter', () => ({
  reportError: vi.fn(),
}))

import ActivityFeedPage from './page'
import ActivityFeedError from './error'

async function flush() {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

describe('ActivityFeed localization and RTL', () => {
  let container: HTMLDivElement
  let root: ReturnType<typeof createRoot>

  beforeEach(() => {
    state.language = 'ar'
    state.getFilterFields.mockReset()
    state.list.mockReset()

    state.getFilterFields.mockResolvedValue({
      data: {
        types: [
          { value: 'all', supported: true, available: true, reason_code: null },
          { value: 'task', supported: true, available: true, reason_code: null },
          { value: 'call', supported: true, available: false, reason_code: 'permission_denied' },
          { value: 'note', supported: true, available: true, reason_code: null },
          { value: 'email', supported: false, available: false, reason_code: 'unsupported_activity_type' },
          { value: 'meeting', supported: false, available: false, reason_code: 'unsupported_activity_type' },
          { value: 'system', supported: false, available: false, reason_code: 'unsupported_activity_type' },
        ],
        subscribed_resources: ['activity_feed', 'tasks', 'notes'],
        authorization_revision: 2,
        time_zone: 'Africa/Cairo',
      },
      error: null,
    })

    state.list.mockResolvedValue({
      data: [
        {
          id: 'note:n-1',
          source_id: 'n-1',
          type: 'note',
          title: 'Client Contract Review',
          description_excerpt: 'Reviewed terms with Enterprise Lead',
          owner: null,
          related_records: [{ type: 'deal', id: 'd-1', name: 'Q4 Renewal' }],
          created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          updated_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        },
      ],
      error: null,
      meta: { page: 1, limit: 25, total: 1, time_zone: 'Africa/Cairo' },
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
  })

  it('renders Arabic RTL layout, translated headers/labels/badges, bdi isolation, and Latin digits tooltip in meta.time_zone', async () => {
    await act(async () => {
      root.render(<ActivityFeedPage />)
    })
    await flush()

    const rootEl = container.querySelector('[dir="rtl"][lang="ar"]')
    expect(rootEl).not.toBeNull()
    expect(container.textContent).toContain('سجل النشاط')
    expect(container.textContent).toContain('غير مدعوم بعد')
    expect(container.textContent).toContain('بدون صلاحية')
    expect(container.textContent).toContain('غير معيّن')
    expect(container.textContent).toContain('ملاحظة')
    expect(container.querySelectorAll('bdi').length).toBeGreaterThan(0)

    const tooltipEl = container.querySelector('[data-testid="activity-timestamp"]') as HTMLElement | null
    expect(tooltipEl).not.toBeNull()
    expect(tooltipEl?.getAttribute('title')).toMatch(/\d{4}/)
    expect(tooltipEl?.getAttribute('title')).not.toMatch(/[\u0660-\u0669]/)
  })

  it('translates ActivityFeedError boundary into Arabic RTL', async () => {
    const reset = vi.fn()
    await act(async () => {
      root.render(<ActivityFeedError error={new Error('boom')} reset={reset} />)
    })

    const errRoot = container.querySelector('[dir="rtl"][lang="ar"]')
    expect(errRoot).not.toBeNull()
    expect(container.textContent).toContain('تعذّر تحميل سجل النشاط')
    expect(container.textContent).toContain('إعادة المحاولة')
  })
})
