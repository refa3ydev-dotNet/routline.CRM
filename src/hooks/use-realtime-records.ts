'use client'

import * as React from 'react'
import { openRealtime, type RealtimeStatus } from '@/lib/realtime-client'

export interface RealtimeUpdate {
  /** Resources whose data is stale. Empty means everything on screen is, e.g. after a reconnect. */
  resources: string[]
  /** Subscription started, returned or lost access: re-read the visible data through HTTP. */
  resync: boolean
}

interface Options {
  workspaceId: string | null
  /** Server resources this screen reads, e.g. `['contacts']`. Other notices are ignored. */
  resources: string[]
  onChange: (update: RealtimeUpdate) => void
  onStatus?: (status: RealtimeStatus, reason?: string) => void
  /** A burst of notices becomes one re-read after this quiet window. */
  windowMs?: number
  /**
   * A steady stream never goes quiet, so the re-read also runs once the oldest pending notice has
   * waited this long. Without it every new notice would postpone the read again.
   */
  maxWaitMs?: number
  enabled?: boolean
}

/**
 * Follows committed changes for the resources a screen reads. It is a hint to re-read through the
 * authorized HTTP query: nothing here patches rows, compares versions, or decides visibility.
 */
export function useRealtimeRecords({
  workspaceId,
  resources,
  onChange,
  onStatus,
  windowMs = 250,
  maxWaitMs = 750,
  enabled = true,
}: Options) {
  const change = React.useRef(onChange)
  const report = React.useRef(onStatus)
  // The newest callbacks are published after each render, so a subscription made once never calls
  // a stale closure and never resubscribes because a parent re-rendered.
  React.useEffect(() => {
    change.current = onChange
    report.current = onStatus
  })
  const key = resources.join(',')

  React.useEffect(() => {
    if (!workspaceId || !enabled || typeof window === 'undefined') return
    const watched = new Set(key ? key.split(',') : [])
    const stale = new Set<string>()
    let timer: ReturnType<typeof setTimeout> | null = null
    /** When the oldest notice not yet read arrived; null while nothing is pending. */
    let pendingSince: number | null = null
    let previousStatus: RealtimeStatus | undefined
    const flush = () => {
      timer = null
      pendingSince = null
      const changed = [...stale]
      stale.clear()
      change.current({ resources: changed, resync: false })
    }
    const release = openRealtime(workspaceId, {
      onEvent: event => {
        if (!watched.has(event.resource)) return
        stale.add(event.resource)
        // The trailing read sees the latest committed state; the cap keeps a stream from starving it.
        const now = Date.now()
        pendingSince ??= now
        if (timer) clearTimeout(timer)
        timer = setTimeout(flush, Math.max(0, Math.min(windowMs, pendingSince + maxWaitMs - now)))
      },
      onStatus: (status, reason) => {
        report.current?.(status, reason)
        const changed = status !== previousStatus
        previousStatus = status
        if (status !== 'revoked' && (!changed || status !== 'connected')) return
        // The HTTP snapshot may precede Subscribe, including on the very first connection. A revoked
        // subscription also invalidates cached rows, so the authorized read can remove lost access.
        if (timer) { clearTimeout(timer); timer = null }
        pendingSince = null
        stale.clear()
        change.current({ resources: key ? key.split(',') : [], resync: true })
      },
    }, key ? key.split(',') : [])

    return () => {
      if (timer) clearTimeout(timer)
      release()
    }
  }, [workspaceId, key, windowMs, maxWaitMs, enabled])
}
