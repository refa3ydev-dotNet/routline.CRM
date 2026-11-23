import { beforeEach, describe, expect, it, vi } from 'vitest'

const post = vi.hoisted(() => vi.fn())

vi.mock('@/lib/api', () => ({
  api: {
    get: vi.fn(),
    post,
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    upload: vi.fn(),
    download: vi.fn(),
  },
}))

import { dealsService } from '@/services/deals'
import type { Deal } from '@/lib/types/crm'

const deal = (id: string, version?: string): Deal =>
  ({ id, title: id, amount: 0, stage: 'new', probability: 10, created_at: '2026-01-01', updated_at: '2026-01-01', ...(version ? { version } : {}) }) as Deal

describe('dealsService.bulk (real transport)', () => {
  beforeEach(() => {
    post.mockReset()
  })

  it('posts one batch with ids, quoted versions and the update fields', async () => {
    const results = [{ id: 'd1', ok: true, code: null }, { id: 'd2', ok: false, code: 'version_conflict' }]
    post.mockResolvedValue({ data: { data: { results, succeeded: 1, failed: 1 } }, error: null })

    const { data, error } = await dealsService.bulk(
      'update',
      [deal('d1', 'AAAAAAAAAAA='), deal('d2', 'BBBBBBBBBBB=')],
      'ws-1',
      { fields: { priority: 'high' } }
    )

    expect(error).toBeNull()
    expect(data).toEqual({ results, succeeded: 1, failed: 1 })
    expect(post).toHaveBeenCalledWith('/deals/bulk', {
      action: 'update',
      ids: ['d1', 'd2'],
      versions: { d1: '"AAAAAAAAAAA="', d2: '"BBBBBBBBBBB="' },
      fields: { priority: 'high' },
    })
  })

  it('sends owner_id for assign and omits versions for rows read without a tag', async () => {
    post.mockResolvedValue({ data: { data: { results: [], succeeded: 0, failed: 0 } }, error: null })

    await dealsService.bulk('assign', [deal('d1', 'AAAAAAAAAAA='), deal('d2')], 'ws-1', { ownerId: 'member-9' })

    expect(post).toHaveBeenCalledWith('/deals/bulk', {
      action: 'assign',
      ids: ['d1', 'd2'],
      versions: { d1: '"AAAAAAAAAAA="' },
      owner_id: 'member-9',
    })
  })

  it('keeps the transport status and machine code on a whole-request failure', async () => {
    post.mockResolvedValue({ data: null, error: 'This action is not permitted.', status: 403, code: 'permission_denied' })

    const { data, error } = await dealsService.bulk('delete', [deal('d1', 'AAAAAAAAAAA=')], 'ws-1')

    expect(data).toBeNull()
    expect(error).toEqual({ message: 'This action is not permitted.', status: 403, code: 'permission_denied' })
  })

  it('returns an empty success for an empty selection without calling the API', async () => {
    const { data, error } = await dealsService.bulk('delete', [], 'ws-1')
    expect(error).toBeNull()
    expect(data).toEqual({ results: [], succeeded: 0, failed: 0 })
    expect(post).not.toHaveBeenCalled()
  })
})
