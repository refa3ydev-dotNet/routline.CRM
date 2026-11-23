import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  authLoading: false,
  workspaceId: 'ws-1' as string | null,
  language: 'en' as 'en' | 'ar',
  list: vi.fn(),
  getFilterFields: vi.fn(),
  realtimeProps: null as null | {
    workspaceId: string | null
    resources: string[]
    enabled?: boolean
    onChange: (update: { resources: string[]; resync: boolean }) => void
    onStatus?: (status: string, reason?: string) => void
  },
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
    workspaceId: state.workspaceId,
    loading: state.authLoading,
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
  useRealtimeRecords: (props: typeof state.realtimeProps) => {
    state.realtimeProps = props
  },
}))

vi.mock('@/services/activity-feed', () => ({
  activityFeedService: {
    list: state.list,
    getFilterFields: state.getFilterFields,
  },
}))

import ActivityFeedPage from './page'

async function flush() {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

const DEFAULT_META = {
  types: [
    { value: 'all', supported: true, available: true, reason_code: null },
    { value: 'task', supported: true, available: true, reason_code: null },
    { value: 'call', supported: true, available: true, reason_code: null },
    { value: 'note', supported: true, available: true, reason_code: null },
    { value: 'email', supported: false, available: false, reason_code: 'unsupported_activity_type' },
    { value: 'meeting', supported: false, available: false, reason_code: 'unsupported_activity_type' },
    { value: 'system', supported: false, available: false, reason_code: 'unsupported_activity_type' },
  ],
  subscribed_resources: ['activity_feed', 'tasks', 'calls', 'contacts'],
  authorization_revision: 1,
  time_zone: 'Africa/Cairo',
}

describe('ActivityFeedPage', () => {
  let container: HTMLDivElement
  let root: ReturnType<typeof createRoot>

  beforeEach(() => {
    state.authLoading = false
    state.workspaceId = 'ws-1'
    state.language = 'en'
    state.realtimeProps = null
    state.getFilterFields.mockReset()
    state.list.mockReset()

    state.getFilterFields.mockResolvedValue({ data: DEFAULT_META, error: null })
    state.list.mockResolvedValue({
      data: [
        {
          id: 'task:task-1',
          source_id: 'task-1',
          type: 'task',
          title: 'Send contract',
          description_excerpt: '<script>alert(1)</script> Clean text',
          owner: { id: 'm-1', name: 'Ali Hassan' },
          related_records: [
            { type: 'contact', id: 'c-1', name: 'Nour Adel' },
            { type: 'company', id: 'co-1', name: 'Acme Corp' },
          ],
          created_at: '2026-11-14T10:00:00Z',
          updated_at: '2026-11-14T10:00:00Z',
        },
        {
          id: 'call:call-2',
          source_id: 'call-2',
          type: 'call',
          title: 'Discovery call',
          description_excerpt: 'Discussed pricing',
          owner: null,
          related_records: [],
          created_at: '2026-11-14T09:00:00Z',
          updated_at: '2026-11-14T09:00:00Z',
        },
      ],
      error: null,
      meta: { page: 1, limit: 25, total: 2, time_zone: 'Africa/Cairo' },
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

  it('does not fetch while auth is loading and waits until workspaceId resolves', async () => {
    state.authLoading = true
    state.workspaceId = null

    await act(async () => {
      root.render(<ActivityFeedPage />)
    })
    await flush()

    expect(state.getFilterFields).not.toHaveBeenCalled()
    expect(state.list).not.toHaveBeenCalled()

    state.authLoading = false
    state.workspaceId = 'ws-1'
    await act(async () => {
      root.render(<ActivityFeedPage />)
    })
    await flush()

    expect(state.getFilterFields).toHaveBeenCalledTimes(1)
    expect(state.list).toHaveBeenCalledTimes(1)
  })

  it('renders plain text, links by type/related record, disabled unsupported types, and allowed-only realtime', async () => {
    await act(async () => {
      root.render(<ActivityFeedPage />)
    })
    await flush()

    expect(container.textContent).toContain('Send contract')
    expect(container.textContent).toContain('Discovery call')
    expect(container.textContent).toContain('<script>alert(1)</script> Clean text')
    expect(container.querySelector('script')).toBeNull()

    const links = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'))
    expect(links).toContain('/tasks/task-1')
    expect(links).toContain('/contacts/c-1')
    expect(links).toContain('/companies/co-1')
    expect(links).toContain('/calls/call-2')

    const emailBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Email')
    )
    expect(emailBtn?.disabled).toBe(true)

    expect(state.realtimeProps?.resources).toEqual(['activity_feed', 'tasks', 'calls', 'contacts'])
    expect(state.realtimeProps?.enabled).toBe(true)
  })

  it('re-fetches filter fields and feed on subscription_changed and clears data on 403/subscription_forbidden', async () => {
    await act(async () => {
      root.render(<ActivityFeedPage />)
    })
    await flush()

    expect(container.textContent).toContain('Send contract')

    await act(async () => {
      state.realtimeProps?.onStatus?.('revoked', 'subscription_changed')
    })
    await flush()

    expect(state.getFilterFields).toHaveBeenCalledTimes(2)
    expect(state.list).toHaveBeenCalledTimes(2)

    await act(async () => {
      state.realtimeProps?.onStatus?.('revoked', 'subscription_forbidden')
    })
    await flush()

    expect(container.textContent).not.toContain('Send contract')
    expect(container.querySelector('[role="alert"]')).not.toBeNull()
  })

  it('clears stale rows when workspace changes and avoids keeping previous rows on 403 error', async () => {
    await act(async () => {
      root.render(<ActivityFeedPage />)
    })
    await flush()

    expect(container.textContent).toContain('Send contract')

    state.workspaceId = 'ws-2'
    state.getFilterFields.mockResolvedValueOnce({
      data: null,
      error: { message: 'This action is not permitted.', status: 403, code: 'permission_denied' },
    })
    state.list.mockResolvedValueOnce({
      data: [],
      error: { message: 'This action is not permitted.', status: 403, code: 'permission_denied' },
      meta: { page: 1, limit: 25, total: 0, time_zone: 'UTC' },
    })

    await act(async () => {
      root.render(<ActivityFeedPage />)
    })
    await flush()

    expect(container.textContent).not.toContain('Send contract')
    expect(container.textContent).toContain('This action is not permitted.')
  })

  it('triggers quiet server pagination and type filtering', async () => {
    state.list.mockResolvedValue({
      data: [
        {
          id: 'task:task-1',
          source_id: 'task-1',
          type: 'task',
          title: 'Page 1 Item',
          description_excerpt: '',
          owner: null,
          related_records: [],
          created_at: '2026-11-14T10:00:00Z',
          updated_at: '2026-11-14T10:00:00Z',
        },
      ],
      error: null,
      meta: { page: 1, limit: 25, total: 30, time_zone: 'UTC' },
    })

    await act(async () => {
      root.render(<ActivityFeedPage />)
    })
    await flush()

    const taskBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'Task'
    )
    expect(taskBtn).toBeDefined()

    await act(async () => {
      taskBtn!.click()
    })
    await flush()

    expect(state.list).toHaveBeenLastCalledWith(
      expect.objectContaining({
        page: 1,
        limit: 25,
        type: 'task',
      })
    )
  })

  it('recovers from an empty later page to the new last page after realtime deletion', async () => {
    const page1Item = {
      id: 'task:1',
      source_id: '1',
      type: 'task' as const,
      title: 'Page 1 Item',
      description_excerpt: 'Still on page 1',
      owner: null,
      related_records: [],
      created_at: '2026-11-14T10:00:00Z',
      updated_at: '2026-11-14T10:00:00Z',
    }
    const page2Item = {
      id: 'task:26',
      source_id: '26',
      type: 'task' as const,
      title: 'Last Item On Page 2',
      description_excerpt: 'About to be deleted',
      owner: null,
      related_records: [],
      created_at: '2026-11-14T09:00:00Z',
      updated_at: '2026-11-14T09:00:00Z',
    }

    let page2Deleted = false
    state.list.mockImplementation(async (params?: { page?: number }) => {
      if (params?.page === 2) {
        return page2Deleted
          ? {
              data: [],
              error: null,
              meta: { page: 2, limit: 25, total: 25, time_zone: 'UTC' },
            }
          : {
              data: [page2Item],
              error: null,
              meta: { page: 2, limit: 25, total: 26, time_zone: 'UTC' },
            }
      }
      return {
        data: [page1Item],
        error: null,
        meta: { page: 1, limit: 25, total: page2Deleted ? 25 : 26, time_zone: 'UTC' },
      }
    })

    await act(async () => {
      root.render(<ActivityFeedPage />)
    })
    await flush()
    expect(container.textContent).toContain('Page 1 Item')

    const nextBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Next')
    )
    expect(nextBtn).toBeDefined()

    await act(async () => {
      nextBtn!.click()
    })
    await flush()
    expect(container.textContent).toContain('Last Item On Page 2')

    // Simulate realtime deletion removing the only item on page 2
    page2Deleted = true
    await act(async () => {
      state.realtimeProps?.onChange?.({
        resources: ['tasks'],
        resync: false,
      })
    })
    await flush()

    expect(state.list).toHaveBeenLastCalledWith(
      expect.objectContaining({
        page: 1,
        limit: 25,
      })
    )
    expect(container.textContent).toContain('Page 1 Item')
  })
})
