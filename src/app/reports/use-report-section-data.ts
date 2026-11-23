'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '@/hooks/use-auth'
import { isMockMode } from '@/lib/api-mode'
import type { ServiceError } from '@/lib/types/crm'
import {
  reportsService,
  type ReportQueryParams,
  type ReportSectionKey,
  type ReportSectionPayloadMap,
} from '@/services/reports'
import { useReportsFilters } from './reports-filters'

export interface ReportSectionState<K extends ReportSectionKey> {
  data: ReportSectionPayloadMap[K] | null
  error: ServiceError | null
  loading: boolean
  refreshing: boolean
  isForbidden: boolean
  reload: () => void
}

interface SectionFetchState<K extends ReportSectionKey> {
  scopeKey: string
  resolvedRequestKey: string | null
  data: ReportSectionPayloadMap[K] | null
  error: ServiceError | null
}

export function useReportSectionData<K extends ReportSectionKey>(
  section: K,
  params: ReportQueryParams,
  depsKey: string
): ReportSectionState<K> {
  const { workspaceId: activeWorkspaceId } = useAuth()
  const { realtimeTick, reloadMetadata } = useReportsFilters()

  const scopeKey = `${activeWorkspaceId ?? ''}:${section}`
  const [manualTick, setManualTick] = useState(0)
  const requestKey = `${scopeKey}:${depsKey}:${manualTick}:${realtimeTick}`

  const [state, setState] = useState<SectionFetchState<K>>({
    scopeKey,
    resolvedRequestKey: null,
    data: null,
    error: null,
  })

  const requestIdRef = useRef(0)
  const paramsRef = useRef(params)
  useEffect(() => {
    paramsRef.current = params
  })

  const reload = useCallback(() => {
    setManualTick((n) => n + 1)
  }, [])

  useEffect(() => {
    if (isMockMode || !activeWorkspaceId) {
      return
    }

    const controller = new AbortController()
    const requestId = ++requestIdRef.current
    const isMounted = { current: true }

    reportsService
      .getSection(section, paramsRef.current, controller.signal)
      .then((res) => {
        if (!isMounted.current || controller.signal.aborted || requestId !== requestIdRef.current) {
          return
        }
        if (res.error) {
          if (res.error.status === 409) {
            reloadMetadata()
          }
          setState((prev) => ({
            scopeKey,
            resolvedRequestKey: requestKey,
            data: res.error?.status === 403 ? null : prev.scopeKey === scopeKey ? prev.data : null,
            error: res.error,
          }))
        } else {
          setState({
            scopeKey,
            resolvedRequestKey: requestKey,
            data: res.data,
            error: null,
          })
        }
      })

    return () => {
      isMounted.current = false
      controller.abort()
    }
  }, [activeWorkspaceId, section, scopeKey, requestKey, reloadMetadata])

  const active = !isMockMode && Boolean(activeWorkspaceId)
  const sameScope = state.scopeKey === scopeKey
  const currentData = active && sameScope ? state.data : null
  const currentError = active && sameScope ? state.error : null
  const isPending = active && state.resolvedRequestKey !== requestKey

  return {
    data: currentData,
    error: currentError,
    loading: isPending && currentData === null && currentError === null,
    refreshing: isPending && (currentData !== null || currentError !== null),
    isForbidden: currentError?.status === 403,
    reload,
  }
}
