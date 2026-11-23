import { afterEach, describe, expect, it, vi } from 'vitest'

describe('mock deal pipeline compatibility', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('filters and moves mock deals using stage IDs without creating a record', async () => {
    vi.stubEnv('NEXT_PUBLIC_MOCK_MODE', 'true')
    vi.resetModules()
    const { api } = await import('./api')
    const { mockDb } = await import('@/mock/database')
    const { pipelinesService } = await import('@/services/pipelines')
    const stages = await pipelinesService.stages('pipeline_1')
    expect(stages.data?.find(stage => stage.id === 'stage_6')?.category).toBe('lost')

    const result = await api.get<{ data: { id: string; stage_id: string }[] }>('/deals', {
      pipeline_id: 'pipeline_1', stage_ids: 'stage_2',
    })
    expect(result.data?.data.length).toBeGreaterThan(0)
    expect(result.data?.data.every(deal => deal.stage_id === 'stage_2')).toBe(true)
    const emptyPipeline = await api.get<{ data: unknown[]; meta: { workspace_total: number } }>('/deals', { pipeline_id: 'pipeline_2' })
    expect(emptyPipeline.data?.data).toEqual([])
    expect(emptyPipeline.data?.meta.workspace_total).toBeGreaterThan(0)

    const dealId = result.data!.data[0].id
    const count = mockDb.getAll('deals').length
    const moved = await api.post(`/deals/${dealId}/move-stage`, { stage_id: 'stage_3' })
    expect(moved.error).toBeNull()
    expect(mockDb.getAll('deals')).toHaveLength(count)
    expect(mockDb.getById('deals', dealId)).toMatchObject({ stage_id: 'stage_3', stage: 'proposal' })
  })
})
