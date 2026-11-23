'use client'

import { useEffect, useRef } from 'react'

type Table = 'deals' | 'tickets' | 'contacts' | 'activity_comments'

interface RealtimeOptions {
  intervalMs?: number
}

/**
 * Poll-based replacement for Supabase Realtime.
 * Calls the provided callback on a fixed interval instead of
 * maintaining a WebSocket subscription.
 */
export function useRealtime(
  onEvent: (payload: Record<string, unknown>) => void,
  tables: Table[] = ['deals', 'tickets', 'contacts', 'activity_comments'],
  workspaceId?: string | null,
  options: RealtimeOptions = {}
) {
  const { intervalMs = 5000 } = options
  const callbackRef = useRef(onEvent)
  callbackRef.current = onEvent

  const tablesKey = tables.join(',')

  useEffect(() => {
    const id = setInterval(() => {
      callbackRef.current({ type: 'poll', tables, workspaceId })
    }, intervalMs)

    return () => clearInterval(id)
  }, [tablesKey, workspaceId, intervalMs])
}
