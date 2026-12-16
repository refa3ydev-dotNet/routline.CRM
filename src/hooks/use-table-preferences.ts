'use client'

import * as React from 'react'
import { fromThrown } from '@/lib/service-error'
import type { ServiceError } from '@/lib/types/crm'
import { isMockMode } from '@/lib/api-mode'
import {
  tablePreferencesService,
  type TablePreference,
  type TablePreferenceObject,
  type TablePreferenceSettings,
} from '@/services/table-preferences'

type Loaded = { workspaceId: string; preference: TablePreference | null; error: ServiceError | null }

/**
 * The member's own table settings for one list, read from and written to the server (C5, plan §9).
 *
 * - Nothing is seeded: until the first save the settings are empty and every key falls back to the
 *   page's default.
 * - A failed read leaves the settings unknown, and `save` then refuses instead of writing defaults
 *   over what is stored.
 * - Saves run one after another, each with the version the previous one returned. When another tab
 *   saved first (412), the newest settings are read and only the keys of this change are put on top
 *   of them, once; nothing else of the other tab's save is overwritten.
 */
export function useTablePreferences(objectType: TablePreferenceObject, workspaceId: string | null) {
  const [loaded, setLoaded] = React.useState<Loaded | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [saveError, setSaveError] = React.useState<ServiceError | null>(null)
  const [attempt, setAttempt] = React.useState(0)
  const current = React.useRef<Loaded | null>(null)
  const queue = React.useRef<Promise<unknown>>(Promise.resolve())

  React.useEffect(() => {
    if (!workspaceId) return
    if (isMockMode) {
      const empty = { workspaceId, preference: null, error: null }
      current.current = empty
      queueMicrotask(() => setLoaded(empty))
      return
    }
    const controller = new AbortController()
    tablePreferencesService.get(objectType, controller.signal).then(
      (preference) => {
        if (controller.signal.aborted) return
        const next = { workspaceId, preference, error: null }
        current.current = next
        setLoaded(next)
      },
      (cause) => {
        if (controller.signal.aborted) return
        const next = { workspaceId, preference: null, error: fromThrown(cause) }
        current.current = next
        setLoaded(next)
      })
    return () => controller.abort()
  }, [objectType, workspaceId, attempt])

  // Settings of another workspace are never shown while this one's are still loading.
  const own = loaded && loaded.workspaceId === workspaceId ? loaded : null
  const settings: TablePreferenceSettings = own?.preference?.settings ?? {}

  const save = React.useCallback((patch: TablePreferenceSettings): Promise<boolean> => {
    const run = async () => {
      const state = current.current
      if (!state || state.error || isMockMode) {
        // Without a confirmed read there is no baseline to save over.
        if (state?.error) setSaveError(state.error)
        return false
      }
      setSaving(true)
      setSaveError(null)
      // Shown at once; the server answer replaces it, a refusal puts the stored settings back.
      const optimistic = { ...state, preference: { ...(state.preference ?? emptyPreference(objectType)),
        settings: { ...(state.preference?.settings ?? {}), ...patch } } }
      current.current = optimistic
      setLoaded(optimistic)
      try {
        let saved: TablePreference
        try {
          saved = await tablePreferencesService.save(objectType,
            { ...(state.preference?.settings ?? {}), ...patch }, state.preference?.version ?? null)
        } catch (cause) {
          const failure = fromThrown(cause)
          if (failure.status !== 412 && failure.status !== 428) throw cause
          const newest = await tablePreferencesService.get(objectType)
          saved = await tablePreferencesService.save(objectType, { ...newest.settings, ...patch }, newest.version)
        }
        const next = { workspaceId: state.workspaceId, preference: saved, error: null }
        current.current = next
        setLoaded(next)
        return true
      } catch (cause) {
        current.current = state
        setLoaded(state)
        setSaveError(fromThrown(cause))
        return false
      } finally {
        setSaving(false)
      }
    }
    const next = queue.current.then(run, run)
    queue.current = next
    return next
  }, [objectType])

  return {
    settings,
    ready: !workspaceId || !!own,
    loadError: own?.error ?? null,
    saveError,
    saving,
    save,
    retry: () => setAttempt((value) => value + 1),
  }
}

function emptyPreference(objectType: TablePreferenceObject): TablePreference {
  return { object_type: objectType, settings: {}, version: null, updated_at: null }
}
