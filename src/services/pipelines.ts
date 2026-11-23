import { api } from '@/lib/api'
import { isMockMode } from '@/lib/api-mode'
import { toServiceError } from '@/lib/service-error'
import { mockPipelines } from '@/mock/data/pipelines'
import { mockDealStageCodes, mockPipelineStages } from '@/mock/data/pipelineStages'
import type { Pipeline, PipelineStage, ServiceResponse } from '@/lib/types/crm'

export const pipelinesService = {
  async list(signal?: AbortSignal): Promise<ServiceResponse<Pipeline[]>> {
    if (isMockMode) {
      return { data: mockPipelines as Pipeline[], error: null }
    }
    const { data, error, status, code } = await api.get<{ data: Pipeline[] }>('/pipelines', undefined, { signal })
    if (error) {
      return { data: null, error: toServiceError(error, status, code) }
    }
    return { data: data?.data ?? [], error: null }
  },

  async stages(pipelineId: string, signal?: AbortSignal): Promise<ServiceResponse<PipelineStage[]>> {
    if (!pipelineId) return { data: [], error: null }
    if (isMockMode) {
      const filtered = mockPipelineStages
        .filter(s => s.pipeline_id === pipelineId)
        .sort((a, b) => a.stage_order - b.stage_order)
      return {
        data: filtered.map(s => ({
          id: s.id,
          pipeline_id: s.pipeline_id,
          code: mockDealStageCodes[s.id] ?? s.name.toLowerCase().replace(/\s+/g, '_'),
          name: s.name,
          stage_order: s.stage_order,
          category: s.probability === 0 ? 'lost' : s.probability === 100 ? 'won' : 'open',
          probability: s.probability ?? 10,
        })) as PipelineStage[],
        error: null,
      }
    }
    const { data, error, status, code } = await api.get<{ data: PipelineStage[] }>(
      '/pipeline-stages',
      { pipeline_id: pipelineId },
      { signal }
    )
    if (error) {
      return { data: null, error: toServiceError(error, status, code) }
    }
    return { data: data?.data ?? [], error: null }
  },
}
