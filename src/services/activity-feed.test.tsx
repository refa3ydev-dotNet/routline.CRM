import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiGet = vi.hoisted(() => vi.fn())

vi.mock('@/lib/api', () => ({
  api: {
    get: apiGet,
  },
}))

import { activityFeedService } from './activity-feed'
import { serviceErrorText } from '@/lib/service-error'

describe('activityFeedService', () => {
  beforeEach(() => {
    apiGet.mockReset()
  })

  it('requests /activity-feed with pagination, type, trimmed q and AbortSignal', async () => {
    const controller = new AbortController()
    apiGet.mockResolvedValue({
      data: {
        data: [
          {
            id: 'task:t-1',
            source_id: 't-1',
            type: 'task',
            title: 'Follow up',
            description_excerpt: 'Call back tomorrow',
            owner: { id: 'm-1', name: 'Sara Ali' },
            related_records: [{ type: 'contact', id: 'c-1', name: 'Nour Adel' }],
            created_at: '2026-11-14T10:00:00Z',
            updated_at: '2026-11-14T10:00:00Z',
          },
        ],
        meta: { page: 2, limit: 25, total: 31, time_zone: 'Africa/Cairo' },
      },
      error: null,
      status: 200,
    })

    const result = await activityFeedService.list({
      page: 2,
      limit: 25,
      type: 'task',
      q: '  follow  ',
      signal: controller.signal,
    })

    expect(apiGet).toHaveBeenCalledWith(
      '/activity-feed',
      { page: 2, limit: 25, type: 'task', q: 'follow' },
      { signal: controller.signal }
    )
    expect(result.error).toBeNull()
    expect(result.data).toHaveLength(1)
    expect(result.meta).toEqual({
      page: 2,
      limit: 25,
      total: 31,
      time_zone: 'Africa/Cairo',
    })
  })

  it('omits q when blank and does not fall back to mock data or /activities on error', async () => {
    apiGet.mockResolvedValue({
      data: null,
      error: 'Unsupported activity type.',
      status: 400,
      code: 'unsupported_activity_type',
    })

    const result = await activityFeedService.list({
      type: 'email',
      q: '   ',
    })

    expect(apiGet).toHaveBeenCalledTimes(1)
    expect(apiGet).toHaveBeenCalledWith(
      '/activity-feed',
      { page: 1, limit: 25, type: 'email' },
      { signal: undefined }
    )
    expect(result.data).toEqual([])
    expect(result.error).toMatchObject({
      code: 'unsupported_activity_type',
      status: 400,
    })
    expect(serviceErrorText('ar', result.error)).toBe('نوع النشاط المطلوب غير مدعوم بعد.')
  })

  it('requests /activity-feed/filter-fields and returns capability metadata', async () => {
    const controller = new AbortController()
    apiGet.mockResolvedValue({
      data: {
        data: {
          types: [
            { value: 'all', supported: true, available: true, reason_code: null },
            { value: 'task', supported: true, available: true, reason_code: null },
            { value: 'email', supported: false, available: false, reason_code: 'unsupported_activity_type' },
          ],
          subscribed_resources: ['activity_feed', 'tasks'],
          authorization_revision: 4,
          time_zone: 'UTC',
        },
      },
      error: null,
      status: 200,
    })

    const res = await activityFeedService.getFilterFields(controller.signal)

    expect(apiGet).toHaveBeenCalledWith('/activity-feed/filter-fields', undefined, {
      signal: controller.signal,
    })
    expect(res.error).toBeNull()
    expect(res.data?.subscribed_resources).toEqual(['activity_feed', 'tasks'])
    expect(res.data?.authorization_revision).toBe(4)
  })
})
