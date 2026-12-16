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

import { companiesService } from '@/services/companies'
import type { Company } from '@/lib/types/crm'

const company = (id: string, version?: string): Company =>
  ({
    id,
    name: id,
    created_at: '2026-12-16',
    updated_at: '2026-12-16',
    ...(version ? { version } : {}),
  }) as Company

describe('companiesService.bulk (real transport)', () => {
  beforeEach(() => {
    post.mockReset()
  })

  it('posts one batch with ids, quoted versions, and update fields', async () => {
    const results = [
      { id: 'c1', ok: true, code: null },
      { id: 'c2', ok: false, code: 'version_conflict' },
    ]
    post.mockResolvedValue({ data: { data: { results, succeeded: 1, failed: 1 } }, error: null })

    const { data, error } = await companiesService.bulk(
      'update',
      [company('c1', 'AAAAAAAAAAA='), company('c2', 'BBBBBBBBBBB=')],
      'ws-1',
      { fields: { industry: 'Software' } }
    )

    expect(error).toBeNull()
    expect(data).toEqual({ results, succeeded: 1, failed: 1 })
    expect(post).toHaveBeenCalledWith('/companies/bulk', {
      action: 'update',
      ids: ['c1', 'c2'],
      versions: { c1: '"AAAAAAAAAAA="', c2: '"BBBBBBBBBBB="' },
      fields: { industry: 'Software' },
    })
  })

  it('sends quoted versions on delete and omits missing versions', async () => {
    const results = [
      { id: 'c1', ok: true, code: null },
      { id: 'c2', ok: false, code: 'version_required' },
    ]
    post.mockResolvedValue({ data: { data: { results, succeeded: 1, failed: 1 } }, error: null })

    const { data, error } = await companiesService.bulk(
      'delete',
      [company('c1', 'AAAAAAAAAAA='), company('c2')],
      'ws-1'
    )

    expect(error).toBeNull()
    expect(data).toEqual({ results, succeeded: 1, failed: 1 })
    expect(post).toHaveBeenCalledWith('/companies/bulk', {
      action: 'delete',
      ids: ['c1', 'c2'],
      versions: { c1: '"AAAAAAAAAAA="' },
    })
  })

  it('sends owner_id for assign and null for unassign with versions', async () => {
    post.mockResolvedValue({ data: { data: { results: [], succeeded: 0, failed: 0 } }, error: null })

    await companiesService.bulk('assign', [company('c1', 'AAAAAAAAAAA=')], 'ws-1', { ownerId: 'member-7' })
    expect(post).toHaveBeenCalledWith('/companies/bulk', {
      action: 'assign',
      ids: ['c1'],
      versions: { c1: '"AAAAAAAAAAA="' },
      owner_id: 'member-7',
    })

    await companiesService.bulk('assign', [company('c1', 'AAAAAAAAAAA=')], 'ws-1', { ownerId: null })
    expect(post).toHaveBeenLastCalledWith('/companies/bulk', {
      action: 'assign',
      ids: ['c1'],
      versions: { c1: '"AAAAAAAAAAA="' },
      owner_id: null,
    })
  })

  it('keeps the transport status and machine code on a whole-request failure', async () => {
    post.mockResolvedValue({
      data: null,
      error: 'This action is not permitted.',
      status: 403,
      code: 'permission_denied',
    })

    const { data, error } = await companiesService.bulk('delete', [company('c1', 'AAAAAAAAAAA=')], 'ws-1')

    expect(data).toBeNull()
    expect(error).toEqual({
      message: 'This action is not permitted.',
      status: 403,
      code: 'permission_denied',
    })
  })

  it('returns an empty success for an empty selection without calling the API', async () => {
    const { data, error } = await companiesService.bulk('delete', [], 'ws-1')

    expect(error).toBeNull()
    expect(data).toEqual({ results: [], succeeded: 0, failed: 0 })
    expect(post).not.toHaveBeenCalled()
  })
})
