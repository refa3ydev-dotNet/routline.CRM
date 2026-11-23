import * as React from 'react'
import { isMockMode } from '@/lib/api-mode'
import { fromThrown } from '@/lib/service-error'
import {
  savedViewsService,
  type SavedView,
  type SavedViewInput,
  type SavedViewOptions,
} from '@/services/saved-views'
import { authService } from '@/services/auth'
import { useRealtimeRecords } from '@/hooks/use-realtime-records'
import type { GenericCrmFilters } from '@/hooks/use-crm-filters'
import type { ServiceError } from '@/lib/types/crm'
import {
  type NoteBaseView,
  type SavedNoteDefinition,
  defaultNoteDefinition,
  isSystemNoteView,
  noteDefinitionKey,
} from '@/lib/saved-note-view'

interface NoteDraftSnapshot {
  view: SavedView<SavedNoteDefinition>
  definition: SavedNoteDefinition
  repair: boolean
  filters: GenericCrmFilters
  unsupported: number
}

interface SystemDraftSnapshot {
  definition: SavedNoteDefinition
  filters: GenericCrmFilters
  unsupported: number
}

export function useSavedNoteViews(options: {
  workspaceId: string | null | undefined
  activeId: string
  definition: SavedNoteDefinition
  draftFilters: GenericCrmFilters
  unsupported: number
  deferApply: boolean
  select: (id: string) => void
  apply: (id: string, definition: SavedNoteDefinition, filters?: GenericCrmFilters) => void
}) {
  const [views, setViews] = React.useState<SavedView<SavedNoteDefinition>[]>([])
  const [sharing, setSharing] = React.useState<SavedViewOptions | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<ServiceError | null>(null)
  const [detailError, setDetailError] = React.useState<ServiceError | null>(null)
  const [active, setActive] = React.useState<SavedView<SavedNoteDefinition> | null>(null)
  const [readyId, setReadyId] = React.useState('')
  const [conflict, setConflict] = React.useState(false)
  const [repair, setRepair] = React.useState(false)
  const [deferred, setDeferred] = React.useState(false)
  const [busy, setBusy] = React.useState(false)

  const drafts = React.useRef(new Map<string, NoteDraftSnapshot>())
  const systemDrafts = React.useRef(new Map<string, SystemDraftSnapshot>())
  const listRequest = React.useRef<AbortController | null>(null)
  const detailRequest = React.useRef<AbortController | null>(null)
  const lifetime = React.useRef<AbortController | null>(null)
  const mutationPending = React.useRef(false)
  const state = React.useRef({
    options,
    active,
    readyId,
    repair,
  })
  React.useLayoutEffect(() => {
    state.current = { options, active, readyId, repair }
  })

  React.useEffect(() => {
    const controller = new AbortController()
    lifetime.current = controller
    const pendingList = listRequest
    const pendingDetail = detailRequest
    return () => {
      controller.abort()
      pendingList.current?.abort()
      pendingDetail.current?.abort()
    }
  }, [])

  const dirty = React.useMemo(() => {
    if (isSystemNoteView(options.activeId)) return false
    if (!active?.definition || active.id !== options.activeId || readyId !== active.id) return false
    return noteDefinitionKey(options.definition) !== noteDefinitionKey(active.definition)
  }, [options.activeId, options.definition, active, readyId])

  const lose = React.useCallback((id: string) => {
    drafts.current.delete(id)
    setViews((previous) => previous.filter((item) => item.id !== id))
    if (state.current.options.activeId !== id) return
    setActive(null)
    setReadyId('')
    setRepair(false)
    setConflict(false)
    setDetailError(null)
    setDeferred(false)
    state.current.options.select('all')
    state.current.options.apply('all', defaultNoteDefinition('all'))
  }, [])

  const missingReferences = async (definition: SavedNoteDefinition, signal: AbortSignal): Promise<boolean> => {
    const ownerIds = definition.filters.owner_ids ?? []
    if (!ownerIds.length || !state.current.options.workspaceId) return false
    const result = await authService.listProfiles(state.current.options.workspaceId)
    if (signal.aborted || result.error) return false
    const allowed = new Set((result.data ?? []).map((p) => p.id))
    return ownerIds.some((id) => !allowed.has(id))
  }

  const loadDetail = React.useCallback(
    async (id: string, force = false) => {
      detailRequest.current?.abort()
      const controller = new AbortController()
      detailRequest.current = controller
      setDetailError(null)
      try {
        const view = await savedViewsService.get<SavedNoteDefinition>(id, controller.signal)
        if (controller.signal.aborted || state.current.options.activeId !== id || !view.definition) return
        const needsRepair = await missingReferences(view.definition, controller.signal)
        if (controller.signal.aborted || state.current.options.activeId !== id) return
        const current = state.current
        const live = current.readyId === id
        const original = current.active?.id === id ? current.active : undefined
        const snapshot = force ? undefined : drafts.current.get(id)

        if (snapshot) {
          const draft = snapshot.definition
          const draftFilters = snapshot.filters
          drafts.current.delete(id)
          const draftNeedsRepair = await missingReferences(draft, controller.signal)
          if (controller.signal.aborted || state.current.options.activeId !== id) return
          setActive({ ...snapshot.view, can_edit: view.can_edit, can_delete: view.can_delete })
          setConflict(snapshot.view.version !== view.version)
          setRepair(draftNeedsRepair)
          current.options.apply(id, draft, draftFilters)
          setDeferred(false)
        } else if (
          !force &&
          live &&
          original?.definition &&
          noteDefinitionKey(current.options.definition) !== noteDefinitionKey(original.definition)
        ) {
          const draft = current.options.definition
          const draftFilters = current.options.draftFilters
          const draftNeedsRepair = await missingReferences(draft, controller.signal)
          if (controller.signal.aborted || state.current.options.activeId !== id) return
          setActive({ ...original, can_edit: view.can_edit, can_delete: view.can_delete })
          setConflict(original.version !== view.version)
          setRepair(draftNeedsRepair)
          if (!live) current.options.apply(id, draft, draftFilters)
          setDeferred(false)
        } else if (
          !force &&
          original &&
          current.options.deferApply &&
          noteDefinitionKey(current.options.definition) !== noteDefinitionKey(view.definition)
        ) {
          setActive({ ...original, can_edit: view.can_edit, can_delete: view.can_delete })
          setDeferred(true)
        } else {
          drafts.current.delete(id)
          setActive(view)
          setConflict(false)
          setRepair(needsRepair)
          setDeferred(false)
          if (force || !live || noteDefinitionKey(current.options.definition) !== noteDefinitionKey(view.definition)) {
            current.options.apply(id, view.definition)
          }
        }
        setReadyId(id)
      } catch (cause) {
        if (controller.signal.aborted) return
        const failure = fromThrown(cause)
        if ([401, 403, 404].includes(failure.status ?? 0)) lose(id)
        else setDetailError(failure)
      }
    },
    [lose]
  )

  const reload = React.useCallback(async () => {
    listRequest.current?.abort()
    const controller = new AbortController()
    listRequest.current = controller
    setLoading(true)
    try {
      const [result, capabilities] = await Promise.all([
        savedViewsService.list<SavedNoteDefinition>('notes', controller.signal),
        savedViewsService.options('notes', controller.signal),
      ])
      if (controller.signal.aborted) return
      setViews(result)
      setSharing(capabilities)
      setError(null)
      const allowed = new Set(result.map((view) => view.id))
      for (const id of drafts.current.keys()) if (!allowed.has(id)) drafts.current.delete(id)
      const id = state.current.options.activeId
      if (!isSystemNoteView(id)) {
        if (!allowed.has(id)) lose(id)
        else await loadDetail(id)
      }
    } catch (cause) {
      if (controller.signal.aborted) return
      const failure = fromThrown(cause)
      setError(failure)
      if ([401, 403].includes(failure.status ?? 0)) {
        drafts.current.clear()
        setViews([])
        setSharing(null)
        lose(state.current.options.activeId)
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [loadDetail, lose])

  React.useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled && options.workspaceId) void reload()
    })
    return () => {
      cancelled = true
    }
  }, [options.workspaceId, reload])

  React.useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled && !isSystemNoteView(options.activeId)) void loadDetail(options.activeId)
    })
    return () => {
      cancelled = true
      detailRequest.current?.abort()
    }
  }, [options.activeId, loadDetail])

  React.useEffect(() => {
    if (!deferred || options.deferApply || isSystemNoteView(options.activeId)) return
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) void loadDetail(options.activeId)
    })
    return () => {
      cancelled = true
    }
  }, [deferred, options.deferApply, options.activeId, loadDetail])

  useRealtimeRecords({
    workspaceId: options.workspaceId ?? null,
    resources: ['saved_views'],
    enabled: !isMockMode,
    onChange: () => {
      void reload()
    },
    onStatus: (status) => {
      if (status === 'revoked') {
        const current = state.current
        if (current.active?.definition && current.readyId === current.active.id) {
          drafts.current.set(current.active.id, {
            view: current.active,
            definition: current.options.definition,
            repair: current.repair,
            filters: current.options.draftFilters,
            unsupported: current.options.unsupported,
          })
        }
        setReadyId('')
      }
    },
  })

  const select = (id: string) => {
    if (id === options.activeId) return
    if (active?.definition && active.id === options.activeId && readyId === options.activeId) {
      drafts.current.set(active.id, {
        view: active,
        definition: options.definition,
        repair,
        filters: options.draftFilters,
        unsupported: options.unsupported,
      })
    } else if (isSystemNoteView(options.activeId)) {
      systemDrafts.current.set(options.activeId, {
        definition: options.definition,
        filters: options.draftFilters,
        unsupported: options.unsupported,
      })
    }
    detailRequest.current?.abort()
    setActive(null)
    setReadyId('')
    setRepair(false)
    setConflict(false)
    setDetailError(null)
    setDeferred(false)
    options.select(id)
    if (isSystemNoteView(id)) {
      const defaults = defaultNoteDefinition(id as NoteBaseView)
      const cached = systemDrafts.current.get(id)
      options.apply(
        id,
        cached?.definition ?? { ...options.definition, base_view: defaults.base_view, filters: defaults.filters },
        cached?.filters
      )
    }
  }

  const mutate = async (operation: (signal: AbortSignal) => Promise<void>) => {
    if (mutationPending.current || !lifetime.current || lifetime.current.signal.aborted) return false
    const signal = lifetime.current.signal
    mutationPending.current = true
    setBusy(true)
    setError(null)
    try {
      await operation(signal)
      return !signal.aborted
    } catch (cause) {
      if (signal.aborted) return false
      const failure = fromThrown(cause)
      setError(failure)
      if (failure.status === 412 || failure.status === 409) setConflict(true)
      return false
    } finally {
      mutationPending.current = false
      if (!signal.aborted) setBusy(false)
    }
  }

  const update = (view: SavedView<SavedNoteDefinition>, input: Partial<SavedViewInput<SavedNoteDefinition>>) =>
    mutate(async (signal) => {
      const updated = await savedViewsService.update<SavedNoteDefinition>(view, input, signal)
      if (signal.aborted) return
      setViews((previous) => previous.map((item) => (item.id === view.id ? updated : item)))
      if (state.current.options.activeId === view.id && updated.definition) {
        setActive(updated)
        setConflict(false)
        if (input.definition) drafts.current.delete(view.id)
      }
    })

  const create = (input: SavedViewInput<SavedNoteDefinition>) =>
    mutate(async (signal) => {
      const created = await savedViewsService.create<SavedNoteDefinition>(
        { resource: 'notes', ...input },
        signal
      )
      if (signal.aborted) return
      setViews((previous) => [...previous, created])
      select(created.id)
    })

  const remove = (view: SavedView<SavedNoteDefinition>) =>
    mutate(async (signal) => {
      await savedViewsService.delete(view, signal)
      if (!signal.aborted) lose(view.id)
    })

  const reorder = (ids: string[]) =>
    mutate(async (signal) => {
      const ordered = ids
        .map((id) => (active?.id === id ? active : views.find((view) => view.id === id)))
        .filter((view): view is SavedView<SavedNoteDefinition> => !!view)
      const slots = views.map((view) => view.position).sort((a, b) => a - b)
      const changed = ordered
        .map((view, index) => ({ ...view, position: slots[index] }))
        .filter((view) => view.position !== views.find((item) => item.id === view.id)?.position)
      if (!changed.length) return
      if (changed.some((view) => !view.can_edit) || changed.length > 100) throw new Error('This order cannot be changed.')
      await savedViewsService.reorder(changed, signal)
      if (!signal.aborted) await reload()
    })

  return {
    views,
    sharing,
    loading,
    error,
    detailError,
    active,
    ready: isSystemNoteView(options.activeId) || readyId === options.activeId,
    dirty,
    conflict,
    repair,
    busy,
    select,
    reload,
    update,
    create,
    remove,
    reorder,
    discard: () => {
      if (active) void loadDetail(active.id, true)
    },
    repaired: () => setRepair(false),
  }
}
