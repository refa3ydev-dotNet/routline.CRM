'use client'

import { useState, useEffect, useCallback } from 'react'
import { api } from '@/lib/api'
import { useAuth } from '@/hooks/use-auth'
import type { DisplayStyle } from '@/hooks/use-object-config'
import { DEFAULT_STAGES_MAP, ObjectType } from '@/lib/default-object-configs'

/** One active stage as the CRM read contract exposes it: no counts, no version, no bookkeeping. */
export interface LifecycleStageOption { id: string; name: string; color: string; order: number }
interface Lookup { lifecycle_stages: LifecycleStageOption[]; display_style: DisplayStyle }
/** CRM endpoints answer inside the shared `data` envelope, unlike the settings endpoint. */
interface LookupEnvelope { data: Lookup }

// Badges, dropdowns and menus share one in-flight request per object type. Contact and company
// are cached separately because each is authorized by its own read key.
const requests = new Map<string, Promise<Lookup>>()
const cache = new Map<string, { data: Lookup; expires: number }>()
const changedEvent = 'routine-lifecycle-settings-changed'
const supportedTypes = new Set<ObjectType>(['contact', 'company'])
// Bumped by a confirmed save. Responses that were already in flight keep their old epoch and are
// discarded instead of repainting a badge with the stage list the save replaced.
let epoch = 0

/**
 * Drops the memorised stage lookups for a workspace. Called on save rather than left to the
 * `changed` event, because no consumer has to be mounted for a save to invalidate the cache.
 */
export function invalidateLifecycleStages(workspaceId?: string | null) {
  epoch += 1
  if (!workspaceId) { cache.clear(); requests.clear(); return }
  for (const key of [...cache.keys()]) if (key.startsWith(`${workspaceId}:`)) cache.delete(key)
  for (const key of [...requests.keys()]) if (key.startsWith(`${workspaceId}:`)) requests.delete(key)
}

/**
 * Stages and display style for CRM screens, authorized by the object's own read permission
 * instead of the Objects settings governance key. Objects without configurable stages keep
 * their built-in list.
 */
export function useLifecycleStages(objectType: ObjectType) {
  const { workspaceId, loading: authLoading } = useAuth()
  const supported = supportedTypes.has(objectType)
  const key = `${workspaceId}:${objectType}`
  const [loadedKey, setLoadedKey] = useState('')
  const [stages, setStages] = useState<LifecycleStageOption[]>([])
  const [displayStyle, setDisplayStyle] = useState<DisplayStyle>('colored_badge')
  const [error, setError] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)

  const reload = useCallback(() => setRevision(n => n + 1), [])

  useEffect(() => {
    if (authLoading || !workspaceId) return
    let cancelled = false
    const load = async () => {
      if (cancelled) return
      const startEpoch = epoch
      if (!supported) {
        setStages(DEFAULT_STAGES_MAP[objectType]); setDisplayStyle('colored_badge'); setError(null)
        setLoadedKey(key); return
      }
      setLoadedKey(''); setError(null)
      try {
        const cached = cache.get(key)
        let request = cached && cached.expires > Date.now() ? Promise.resolve(cached.data) : requests.get(key)
        if (!request) {
          const requestEpoch = epoch
          request = api.get<LookupEnvelope>('/crm/lifecycle-stages', { object_type: objectType }).then(({ data, error }) => {
            if (error || !data?.data) throw new Error(error || 'Could not load lifecycle stages.')
            const lookup = data.data
            if (!Array.isArray(lookup.lifecycle_stages) || typeof lookup.display_style !== 'string')
              throw new Error('The server did not return lifecycle stages.')
            // A save that landed while this request was open makes the answer obsolete.
            if (requestEpoch === epoch) {
              if (cache.size > 50) cache.clear()
              cache.set(key, { data: lookup, expires: Date.now() + 5000 })
            }
            return lookup
          })
          requests.set(key, request)
          void request.finally(() => { if (requests.get(key) === request) requests.delete(key) }).catch(() => {})
        }
        const data = await request
        if (cancelled) return
        if (startEpoch !== epoch) { reload(); return }
        setStages(data.lifecycle_stages); setDisplayStyle(data.display_style)
      } catch (err) {
        if (cancelled) return
        // A save superseded this attempt, so retry it against the new epoch instead of reporting
        // a failure for a request whose answer was already stale.
        if (startEpoch !== epoch) { reload(); return }
        setStages([]); setError(err instanceof Error ? err.message : 'Could not load lifecycle stages.')
      } finally { if (!cancelled && startEpoch === epoch) setLoadedKey(key) }
    }
    void Promise.resolve().then(load)
    return () => { cancelled = true }
  }, [authLoading, workspaceId, key, objectType, supported, revision, reload])

  // The Objects settings page rewrites both object types at once, so one event clears every
  // cached lookup for this workspace. `reload` also re-reads what the event invalidated.
  useEffect(() => {
    const listener = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail
      if (!workspaceId || !detail?.startsWith(`${workspaceId}:`)) return
      invalidateLifecycleStages(workspaceId)
      reload()
    }
    window.addEventListener(changedEvent, listener)
    return () => window.removeEventListener(changedEvent, listener)
  }, [workspaceId, reload])

  return {
    stages: loadedKey === key ? stages : [],
    displayStyle,
    loading: authLoading || !workspaceId || loadedKey !== key,
    error: loadedKey === key ? error : null,
    reload,
  }
}
