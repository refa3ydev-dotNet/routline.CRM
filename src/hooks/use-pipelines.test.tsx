import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Pipeline, PipelineStage } from '@/lib/types/crm'

const state = vi.hoisted(() => ({
  workspaceId: 'workspace-a',
  list: vi.fn(),
  stages: vi.fn(),
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ workspaceId: state.workspaceId, loading: false }),
}))
vi.mock('@/services/pipelines', () => ({
  pipelinesService: { list: state.list, stages: state.stages },
}))

import { invalidatePipelinesCache, usePipelines } from './use-pipelines'

const pipeline = (id: string): Pipeline => ({ id, name: id, is_default: true })
const stage = (id: string, pipelineId: string): PipelineStage => ({
  id, pipeline_id: pipelineId, code: 'new', name: 'New', stage_order: 1, category: 'open', probability: 10,
})

describe('usePipelines', () => {
  let container: HTMLDivElement
  let root: Root
  let current: ReturnType<typeof usePipelines>

  function Probe() {
    current = usePipelines()
    return <div>{current.stages.map(s => s.name).join(',')}</div>
  }

  beforeEach(() => {
    invalidatePipelinesCache()
    state.workspaceId = 'workspace-a'
    state.list.mockReset()
    state.stages.mockReset()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    invalidatePipelinesCache()
  })

  it('hides the old workspace immediately, discards late stages and clears its cache', async () => {
    let resolveOldStages!: (value: { data: PipelineStage[]; error: null }) => void
    state.list.mockResolvedValueOnce({ data: [pipeline('pipeline-a')], error: null })
      .mockResolvedValueOnce({ data: [pipeline('pipeline-b')], error: null })
      .mockResolvedValueOnce({ data: [pipeline('pipeline-a')], error: null })
    state.stages.mockReturnValueOnce(new Promise(resolve => { resolveOldStages = resolve }))
      .mockResolvedValueOnce({ data: [stage('stage-b', 'pipeline-b')], error: null })
      .mockResolvedValueOnce({ data: [stage('stage-a', 'pipeline-a')], error: null })

    await act(async () => { root.render(<Probe />) })
    expect(state.stages).toHaveBeenCalledWith('pipeline-a')
    expect(current!.loading).toBe(true)

    state.workspaceId = 'workspace-b'
    await act(async () => {
      root.render(<Probe />)
      resolveOldStages({ data: [stage('late-stage-a', 'pipeline-a')], error: null })
    })
    expect(current!.pipelines.map(p => p.id)).toEqual(['pipeline-b'])
    expect(current!.stages.map(s => s.id)).toEqual(['stage-b'])

    state.workspaceId = 'workspace-a'
    await act(async () => { root.render(<Probe />) })
    expect(state.list).toHaveBeenCalledTimes(3)
    expect(current!.stages.map(s => s.id)).toEqual(['stage-a'])
  })

  it('reports a stage failure and reloads instead of retaining the error', async () => {
    state.list.mockResolvedValue({ data: [pipeline('pipeline-a')], error: null })
    state.stages.mockResolvedValueOnce({ data: null, error: { message: 'unavailable' } })
      .mockResolvedValueOnce({ data: [stage('stage-a', 'pipeline-a')], error: null })

    await act(async () => { root.render(<Probe />) })
    expect(current!.error).toBe('unavailable')
    expect(current!.stages).toEqual([])

    await act(async () => { current!.reload() })
    expect(current!.error).toBeNull()
    expect(current!.stages.map(s => s.id)).toEqual(['stage-a'])
    expect(state.list).toHaveBeenCalledTimes(2)
  })
})
