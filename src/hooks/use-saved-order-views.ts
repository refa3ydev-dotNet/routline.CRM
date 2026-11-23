'use client'

import * as React from 'react'
import type { GenericCrmFilters } from '@/hooks/use-crm-filters'
import { useRealtimeRecords } from '@/hooks/use-realtime-records'
import { isMockMode } from '@/lib/api-mode'
import {
  defaultOrderDefinition,
  orderDefinitionKey,
  type OrderBaseView,
  type SavedOrderDefinition,
} from '@/lib/saved-order-view'
import { fromThrown } from '@/lib/service-error'
import type { ServiceError } from '@/lib/types/crm'
import { authService } from '@/services/auth'
import { savedViewsService, type SavedView, type SavedViewInput, type SavedViewOptions } from '@/services/saved-views'

const SYSTEM_IDS = new Set(['all', 'my', 'draft', 'confirmed', 'fulfilled', 'cancelled'])

export function isSystemOrderView(id: string): boolean {
  return SYSTEM_IDS.has(id)
}

interface UseSavedOrderViewsOptions {
  workspaceId: string | null | undefined
  activeId: string
  definition: SavedOrderDefinition
  draftFilters: GenericCrmFilters
  unsupported: boolean
  deferApply: boolean
  select: (id: string) => void
  apply: (id: string, definition: SavedOrderDefinition, draftFilters?: GenericCrmFilters) => void
}

interface DraftEntry {
  view: SavedView<SavedOrderDefinition>
  definition: SavedOrderDefinition
  repair: boolean
  filters: GenericCrmFilters
  unsupported: boolean
}

interface SystemDraftEntry {
  definition: SavedOrderDefinition
  filters: GenericCrmFilters
  unsupported: boolean
}

export function useSavedOrderViews(options: UseSavedOrderViewsOptions) {
  const [views, setViews] = React.useState<SavedView<SavedOrderDefinition>[]>([])
  const [sharing, setSharing] = React.useState<SavedViewOptions | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<ServiceError | null>(null)
  const [detailError, setDetailError] = React.useState<ServiceError | null>(null)
  const [active, setActive] = React.useState<SavedView<SavedOrderDefinition> | null>(null)
  const [readyId, setReadyId] = React.useState('')
  const [conflict, setConflict] = React.useState(false)
  const [repair, setRepair] = React.useState(false)
  const [deferred, setDeferred] = React.useState(false)
  const [busy, setBusy] = React.useState(false)

  const listRequest = React.useRef<AbortController | null>(null)
  const detailRequest = React.useRef<AbortController | null>(null)
  const lifetime = React.useRef<AbortController | null>(null)
  const mutationPending = React.useRef(false)
  const drafts = React.useRef<Map<string, DraftEntry>>(new Map())
  const systemDrafts = React.useRef<Map<string, SystemDraftEntry>>(new Map())
  const state = React.useRef({ options, active, readyId, repair })
  React.useLayoutEffect(() => {
    state.current = { options, active, readyId, repair }
  })

  React.useEffect(() => {
    lifetime.current = new AbortController()
    return () => lifetime.current?.abort()
  }, [])

  const dirty = React.useMemo(() => {
    if (isSystemOrderView(options.activeId) || !active?.definition || readyId !== active.id) return false
    return (
      repair ||
      options.unsupported ||
      orderDefinitionKey(options.definition) !== orderDefinitionKey(active.definition)
    )
  }, [active, options.activeId, options.definition, options.unsupported, readyId, repair])

  const lose = React.useCallback((id: string) => {
    drafts.current.delete(id)
    setViews((previous) => previous.filter((view) => view.id !== id))
    if (state.current.options.activeId !== id) return
    const defaults = defaultOrderDefinition('all')
    const cached = systemDrafts.current.get('all')
    setActive(null)
    setReadyId('')
    setConflict(false)
    setRepair(false)
    setDetailError(null)
    setDeferred(false)
    state.current.options.select('all')
    state.current.options.apply(
      'all',
      cached?.definition ?? { ...state.current.options.definition, base_view: 'all', filters: defaults.filters },
      cached?.filters
    )
  }, [])

  const missingReferences = async (definition: SavedOrderDefinition): Promise<boolean> => {
    const { owner_ids } = definition.filters
    if (!owner_ids.length) return false
    const { data: members } = await authService.listProfiles(state.current.options.workspaceId!)
    const memberIds = new Set((members ?? []).map((member) => member.id))
    return owner_ids.some((id) => !memberIds.has(id))
  }

  const loadDetail = React.useCallback(
    async (id: string, force = false) => {
      if (isSystemOrderView(id)) return
      detailRequest.current?.abort()
      const controller = new AbortController()
      detailRequest.current = controller
      setDetailError(null)
      try {
        const view = await savedViewsService.get<SavedOrderDefinition>(id, controller.signal)
        if (!view.definition) throw new Error('The saved view has no definition.')
        const needsRepair = await missingReferences(view.definition)
        if (controller.signal.aborted || state.current.options.activeId !== id) return
        const current = state.current
        const live = current.active?.id === id && current.readyId === id ? current.active : null
        const cached = drafts.current.get(id)
        const original = live ?? cached?.view
        const draft = live ? current.options.definition : cached?.definition
        const unsupported = live ? current.options.unsupported : cached?.unsupported
        const draftFilters = live ? current.options.draftFilters : cached?.filters
        const changed =
          !!original?.definition &&
          !!draft &&
          (unsupported || orderDefinitionKey(draft) !== orderDefinitionKey(original.definition))
        if (!force && changed && original && draft) {
          const draftNeedsRepair = await missingReferences(draft)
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
          orderDefinitionKey(current.options.definition) !== orderDefinitionKey(view.definition)
        ) {
          setActive({ ...original, can_edit: view.can_edit, can_delete: view.can_delete })
          setDeferred(true)
        } else {
          drafts.current.delete(id)
          setActive(view)
          setConflict(false)
          setRepair(needsRepair)
          setDeferred(false)
          if (force || !live || orderDefinitionKey(current.options.definition) !== orderDefinitionKey(view.definition)) {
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
        savedViewsService.list<SavedOrderDefinition>('orders', controller.signal),
        savedViewsService.options('orders', controller.signal),
      ])
      if (controller.signal.aborted) return
      setViews(result)
      setSharing(capabilities)
      setError(null)
      const allowed = new Set(result.map((view) => view.id))
      for (const id of drafts.current.keys()) if (!allowed.has(id)) drafts.current.delete(id)
      const id = state.current.options.activeId
      if (!isSystemOrderView(id)) {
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
      if (!cancelled && options.workspaceId && !isMockMode) void reload()
      else if (!cancelled && isMockMode) setLoading(false)
    })
    return () => {
      cancelled = true
      listRequest.current?.abort()
    }
  }, [options.workspaceId, reload])

  React.useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled && !isSystemOrderView(options.activeId)) void loadDetail(options.activeId)
    })
    return () => {
      cancelled = true
      detailRequest.current?.abort()
    }
  }, [options.activeId, loadDetail])

  React.useEffect(() => {
    if (!deferred || options.deferApply || isSystemOrderView(options.activeId)) return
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
    } else if (isSystemOrderView(options.activeId)) {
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
    if (isSystemOrderView(id)) {
      const defaults = defaultOrderDefinition(id as OrderBaseView)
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

  const update = (view: SavedView<SavedOrderDefinition>, input: Partial<SavedViewInput<SavedOrderDefinition>>) =>
    mutate(async (signal) => {
      const updated = await savedViewsService.update<SavedOrderDefinition>(view, input, signal)
      if (signal.aborted) return
      setViews((previous) => previous.map((item) => (item.id === view.id ? updated : item)))
      if (state.current.options.activeId === view.id && updated.definition) {
        setActive(updated)
        setConflict(false)
        if (input.definition) drafts.current.delete(view.id)
      }
    })

  const create = (input: SavedViewInput<SavedOrderDefinition>) =>
    mutate(async (signal) => {
      const created = await savedViewsService.create<SavedOrderDefinition>(
        { resource: 'orders', ...input },
        signal
      )
      if (signal.aborted) return
      setViews((previous) => [...previous, created])
      select(created.id)
    })

  const remove = (view: SavedView<SavedOrderDefinition>) =>
    mutate(async (signal) => {
      await savedViewsService.delete(view, signal)
      if (!signal.aborted) lose(view.id)
    })

  const reorder = (ids: string[]) =>
    mutate(async (signal) => {
      const ordered = ids
        .map((id) => (active?.id === id ? active : views.find((view) => view.id === id)))
        .filter((view): view is SavedView<SavedOrderDefinition> => !!view)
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
    ready: isSystemOrderView(options.activeId) || readyId === options.activeId,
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
