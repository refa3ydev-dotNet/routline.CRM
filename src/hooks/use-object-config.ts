'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { api } from '@/lib/api'
import { isMockMode } from '@/lib/api-mode'
import { useAuth } from '@/hooks/use-auth'
import { DEFAULT_STAGES_MAP, ObjectType, StageConfig } from '@/lib/default-object-configs'
import { invalidateLifecycleStages } from '@/hooks/use-lifecycle-stages'

export type DisplayStyle = 'no_color' | 'colored_dot' | 'colored_badge' | 'alert'
interface Config { lifecycle_stages: StageConfig[]; display_style: DisplayStyle; version?: string | null }
// Badges and dropdowns share one in-flight request instead of a request for every record.
const requests = new Map<string, Promise<Config>>()
const cache = new Map<string, { data: Config; expires: number }>()
const changedEvent = 'routine-lifecycle-settings-changed'

export function useObjectConfig(objectType: ObjectType, fresh = false) {
  const { workspaceId, loading: authLoading } = useAuth()
  const supported = objectType === 'contact' || objectType === 'company'
  const key = `${workspaceId}:${supported ? 'contact-company' : objectType}`
  const currentKey = useRef(key)
  const [loadedKey, setLoadedKey] = useState('')
  const [stages, setStages] = useState<StageConfig[]>([])
  const [displayStyle, setDisplayStyle] = useState<DisplayStyle>('colored_badge')
  const [saved, setSaved] = useState<Config | null>(null)
  const [saving, setSaving] = useState(false)
  const [hasChanges, setHasChanges] = useState(false)
  const dirty = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  useEffect(() => { currentKey.current = key }, [key])
  useEffect(() => { dirty.current = hasChanges }, [hasChanges])

  const reload = useCallback(() => setRevision(n => n + 1), [])
  useEffect(() => {
    if (authLoading || !workspaceId) return
    let cancelled = false
    const load = async () => {
      if (cancelled) return
      if (!isMockMode && !supported) {
        setStages(DEFAULT_STAGES_MAP[objectType]); setLoadedKey(key); return
      }
      setLoadedKey(''); setError(null); setHasChanges(false)
      try {
        const cached = cache.get(key)
        let request = !fresh && cached && cached.expires > Date.now() ? Promise.resolve(cached.data) : requests.get(key)
        if (!request) {
          request = api.get<Config>('/settings/object-configs', { object_type: objectType }).then(({ data, error }) => {
            if (error || !data) throw new Error(error || 'Could not load lifecycle settings.')
            if (cache.size > 50) cache.clear()
            cache.set(key, { data, expires: Date.now() + 5000 })
            return data
          })
          requests.set(key, request)
          void request.finally(() => { if (requests.get(key) === request) requests.delete(key) }).catch(() => {})
        }
        const data = await request
        if (!cancelled) { setStages(data.lifecycle_stages ?? []); setDisplayStyle(data.display_style); setSaved(data) }
      } catch (err) {
        if (!cancelled) { setStages([]); setSaved(null); setError(err instanceof Error ? err.message : 'Could not load lifecycle settings.') }
      } finally { if (!cancelled) setLoadedKey(key) }
    }
    void Promise.resolve().then(load)
    return () => { cancelled = true }
  }, [authLoading, workspaceId, key, objectType, supported, revision, fresh])

  useEffect(() => {
    const listener = (event: Event) => {
      if ((event as CustomEvent<string>).detail === key && !dirty.current) { cache.delete(key); reload() }
    }
    window.addEventListener(changedEvent, listener)
    return () => window.removeEventListener(changedEvent, listener)
  }, [key, reload])

  const save = useCallback(async () => {
    if (loadedKey !== key || !saved || saving) return false
    setSaving(true); setError(null)
    try {
      const values: Config & { object_type: ObjectType } = {
        object_type: objectType, lifecycle_stages: stages, display_style: displayStyle, version: saved.version ?? null,
      }
      const { data, error } = await api.put<Config>('/settings/object-configs', values)
      if (error) throw new Error(error)
      if (currentKey.current !== key) return false
      // The server recalculates order and used_in and issues a new version. Falling back to the
      // request payload would claim a save and a version the server never confirmed.
      if (!data || !Array.isArray(data.lifecycle_stages) || typeof data.display_style !== 'string' ||
        typeof data.version !== 'string' || !data.version)
        throw new Error('The server did not return the saved lifecycle settings. Reload before saving again.')
      setStages(data.lifecycle_stages); setDisplayStyle(data.display_style); setSaved(data); setHasChanges(false)
      requests.delete(key)
      cache.delete(key)
      // Badges and pickers keep their own CRM lookup cache. Drop it here, on the confirmed save,
      // instead of relying on a mounted listener: saving and returning to CRM within the cache
      // window would otherwise repaint the stages this save just replaced.
      invalidateLifecycleStages(workspaceId)
      window.dispatchEvent(new CustomEvent(changedEvent, { detail: key }))
      return true
    } catch (err) {
      if (currentKey.current === key) setError(err instanceof Error ? err.message : 'Could not save lifecycle settings.')
      return false
    } finally { setSaving(false) }
  }, [loadedKey, key, saved, saving, objectType, stages, displayStyle, workspaceId])

  const addStage = useCallback((name: string, color = '#71717A') => {
    setStages(prev => {
      const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'stage'
      let id = base; let index = 2
      while (prev.some(s => s.id === id)) id = `${base}_${index++}`
      return [...prev, { id, name: index > 2 ? `${name} ${index - 1}` : name, color, order: prev.length,
        is_default: prev.length === 0, is_active: true, calculated_props: false, used_in: 0 }]
    })
    setHasChanges(true)
  }, [])
  const updateStage = useCallback((id: string, updates: Partial<StageConfig>) => {
    setStages(prev => prev.map(s => s.id === id ? { ...s, ...updates, id: s.id } : s)); setHasChanges(true)
  }, [])
  const deleteStage = useCallback((id: string) => {
    setStages(prev => prev.filter(s => s.id !== id)); setHasChanges(true)
  }, [])
  const setDefaultStage = useCallback((id: string) => {
    setStages(prev => prev.map(s => ({ ...s, is_default: s.id === id }))); setHasChanges(true)
  }, [])
  const reorderStages = useCallback((list: StageConfig[]) => {
    setStages(list.map((s, order) => ({ ...s, order }))); setHasChanges(true)
  }, [])
  const resetToDefaults = useCallback(() => {
    if (saved) { setStages(saved.lifecycle_stages); setDisplayStyle(saved.display_style); setHasChanges(false); setError(null) }
  }, [saved])
  const updateDisplayStyle = useCallback((style: DisplayStyle) => { setDisplayStyle(style); setHasChanges(true) }, [])

  return {
    stages: loadedKey === key ? stages : [], displayStyle, loading: authLoading || loadedKey !== key,
    saving, hasChanges: loadedKey === key && hasChanges, error: loadedKey === key ? error : null, reload,
    save, addStage, updateStage, deleteStage, setDefaultStage, reorderStages, resetToDefaults, updateDisplayStyle,
  }
}
