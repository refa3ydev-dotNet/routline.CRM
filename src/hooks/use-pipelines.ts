'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useAuth } from '@/hooks/use-auth'
import { pipelinesService } from '@/services/pipelines'
import type { Pipeline, PipelineStage } from '@/lib/types/crm'

const pipelinesCache = new Map<string, { data: Pipeline[]; expires: number }>()
const stagesCache = new Map<string, { data: PipelineStage[]; expires: number }>()
const noPipelines: Pipeline[] = []
const noStages: PipelineStage[] = []

export function invalidatePipelinesCache(workspaceId?: string | null) {
  if (!workspaceId) {
    pipelinesCache.clear()
    stagesCache.clear()
    return
  }
  for (const key of [...pipelinesCache.keys()]) {
    if (key.startsWith(`${workspaceId}:`)) pipelinesCache.delete(key)
  }
  for (const key of [...stagesCache.keys()]) {
    if (key.startsWith(`${workspaceId}:`)) stagesCache.delete(key)
  }
}

export function usePipelines(selectedPipelineId?: string) {
  const { workspaceId, loading: authLoading } = useAuth()
  const [pipelineResult, setPipelineResult] = useState<{
    workspaceId: string; data: Pipeline[]; error: string | null
  } | null>(null)
  const [stageResult, setStageResult] = useState<{
    workspaceId: string; pipelineId: string; data: PipelineStage[]; error: string | null
  } | null>(null)
  const [revision, setRevision] = useState(0)

  const reload = useCallback(() => {
    invalidatePipelinesCache(workspaceId)
    setPipelineResult(null)
    setStageResult(null)
    setRevision(r => r + 1)
  }, [workspaceId])

  // A different workspace must never reuse the previous workspace's catalogue.
  useEffect(() => () => { if (workspaceId) invalidatePipelinesCache(workspaceId) }, [workspaceId])

  useEffect(() => {
    if (authLoading || !workspaceId) return
    let cancelled = false
    const cacheKey = `${workspaceId}:pipelines`
    const load = async () => {
      try {
        const cached = pipelinesCache.get(cacheKey)
        const result = cached && cached.expires > Date.now()
          ? { data: cached.data, error: null }
          : await pipelinesService.list()
        if (cancelled) return
        if (result.error) {
          setPipelineResult({ workspaceId, data: noPipelines, error: result.error.message })
          return
        }
        const data = result.data ?? noPipelines
        pipelinesCache.set(cacheKey, { data, expires: Date.now() + 30000 })
        setPipelineResult({ workspaceId, data, error: null })
      } catch (error) {
        if (!cancelled) setPipelineResult({ workspaceId, data: noPipelines, error: error instanceof Error ? error.message : 'Could not load pipelines.' })
      }
    }
    void Promise.resolve().then(load)
    return () => { cancelled = true }
  }, [authLoading, workspaceId, revision])

  const currentPipelines = !authLoading && pipelineResult?.workspaceId === workspaceId ? pipelineResult : null
  const pipelines = currentPipelines?.data ?? noPipelines
  const activePipeline = useMemo(() => {
    if (selectedPipelineId) return pipelines.find(p => p.id === selectedPipelineId) ?? null
    return pipelines.find(p => p.is_default) ?? pipelines[0] ?? null
  }, [pipelines, selectedPipelineId])

  useEffect(() => {
    if (authLoading || !workspaceId || !activePipeline) return
    let cancelled = false
    const pipelineId = activePipeline.id
    const cacheKey = `${workspaceId}:stages:${pipelineId}`
    const load = async () => {
      try {
        const cached = stagesCache.get(cacheKey)
        const result = cached && cached.expires > Date.now()
          ? { data: cached.data, error: null }
          : await pipelinesService.stages(pipelineId)
        if (cancelled) return
        if (result.error) {
          setStageResult({ workspaceId, pipelineId, data: noStages, error: result.error.message })
          return
        }
        const data = result.data ?? noStages
        stagesCache.set(cacheKey, { data, expires: Date.now() + 30000 })
        setStageResult({ workspaceId, pipelineId, data, error: null })
      } catch (error) {
        if (!cancelled) setStageResult({ workspaceId, pipelineId, data: noStages, error: error instanceof Error ? error.message : 'Could not load stages.' })
      }
    }
    void Promise.resolve().then(load)
    return () => { cancelled = true }
  }, [authLoading, workspaceId, activePipeline, revision])

  const currentStages = stageResult?.workspaceId === workspaceId && stageResult.pipelineId === activePipeline?.id
    ? stageResult : null

  return {
    pipelines,
    activePipeline,
    stages: currentStages?.data ?? noStages,
    loading: authLoading || !workspaceId || !currentPipelines || (!!activePipeline && !currentStages),
    error: currentPipelines?.error ?? currentStages?.error ?? null,
    reload,
  }
}
