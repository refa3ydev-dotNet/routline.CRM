'use client'

import * as React from 'react'
import {
  savedViewsService,
  type SavedView,
  type SavedViewInput,
  type SavedViewOptions,
} from '@/services/saved-views'
import {
  COMPANY_SYSTEM_TABS,
  defaultCompanyDefinition,
  decodeCompanyDefinition,
  companyDefinitionKey,
  isSystemCompanyView,
  type SavedCompanyDefinition,
} from '@/lib/saved-company-view'
import { fromThrown } from '@/lib/service-error'
import type { ServiceError } from '@/lib/types/crm'
import type { GenericCrmFilters } from '@/hooks/use-crm-filters'
import { useRealtimeRecords } from '@/hooks/use-realtime-records'
import { isMockMode } from '@/lib/api-mode'

export { isSystemCompanyView }

type DraftConfiguration = {
  definition: SavedCompanyDefinition
  filters?: GenericCrmFilters
  unsupported?: boolean
}
type Draft = DraftConfiguration & { view: SavedView<SavedCompanyDefinition>; repair: boolean }

interface Options {
  workspaceId: string | null
  activeId: string
  definition: SavedCompanyDefinition
  apply: (id: string, definition: SavedCompanyDefinition, filters?: GenericCrmFilters) => void
  select: (id: string) => void
  draftFilters?: GenericCrmFilters
  unsupported?: boolean
  deferApply?: boolean
}

async function missingReferences(definition: SavedCompanyDefinition, _signal: AbortSignal): Promise<boolean> {
  decodeCompanyDefinition(definition)
  return false
}

/**
 * Companies saved views (C5) backed by `/api/v1/saved-views?resource=companies`; the same lifecycle as the contacts hook.
 * Configuration drafts stay in memory only; HTTP remains the source of visibility and permissions.
 */
export function useSavedCompanyViews(options: Options) {
  const [views, setViews] = React.useState<SavedView<SavedCompanyDefinition>[]>([])
  const [sharing, setSharing] = React.useState<SavedViewOptions | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<ServiceError | null>(null)
  const [detailError, setDetailError] = React.useState<ServiceError | null>(null)
  const [active, setActive] = React.useState<SavedView<SavedCompanyDefinition> | null>(null)
  const [readyId, setReadyId] = React.useState('')
  const [repair, setRepair] = React.useState(false)
  const [conflict, setConflict] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const mutationPending = React.useRef(false)
  const [deferred, setDeferred] = React.useState(false)
  const drafts = React.useRef(new Map<string, Draft>())
  const systemDrafts = React.useRef(new Map<string, DraftConfiguration>())
  const listRequest = React.useRef<AbortController | null>(null)
  const detailRequest = React.useRef<AbortController | null>(null)
  const lifetime = React.useRef<AbortController | null>(null)
  const state = React.useRef({ options, active, repair, readyId })

  React.useLayoutEffect(() => {
    state.current = { options, active, repair, readyId }
  })

  React.useEffect(() => {
    lifetime.current = new AbortController()
    return () => {
      lifetime.current?.abort()
      listRequest.current?.abort()
      detailRequest.current?.abort()
    }
  }, [])

  const dirty =
    !!active?.definition &&
    active.id === options.activeId &&
    (!!options.unsupported || companyDefinitionKey(active.definition) !== companyDefinitionKey(options.definition))

  const lose = React.useCallback((id: string) => {
    drafts.current.delete(id)
    setViews((previous) => previous.filter((view) => view.id !== id))
    if (state.current.options.activeId !== id) return
    detailRequest.current?.abort()
    setActive(null)
    setReadyId('')
    setConflict(false)
    setRepair(false)
    setDetailError(null)
    setDeferred(false)
    state.current.options.select('all')
    state.current.options.apply('all', defaultCompanyDefinition())
  }, [])

  const loadDetail = React.useCallback(
    async (id: string, force = false) => {
      detailRequest.current?.abort()
      const controller = new AbortController()
      detailRequest.current = controller
      setDetailError(null)
      try {
        const view = await savedViewsService.get<SavedCompanyDefinition>(id, controller.signal)
        if (!view.definition) throw new Error('The saved view has no definition.')
        const needsRepair = await missingReferences(view.definition, controller.signal)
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
          (unsupported || companyDefinitionKey(draft) !== companyDefinitionKey(original.definition))
        if (!force && changed && original && draft) {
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
          companyDefinitionKey(current.options.definition) !== companyDefinitionKey(view.definition)
        ) {
          setActive({ ...original, can_edit: view.can_edit, can_delete: view.can_delete })
          setDeferred(true)
        } else {
          drafts.current.delete(id)
          setActive(view)
          setConflict(false)
          setRepair(needsRepair)
          setDeferred(false)
          if (force || !live || companyDefinitionKey(current.options.definition) !== companyDefinitionKey(view.definition)) {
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
    if (isMockMode) {
      setViews([])
      setSharing(null)
      setLoading(false)
      return
    }
    listRequest.current?.abort()
    const controller = new AbortController()
    listRequest.current = controller
    setLoading(true)
    try {
      const [result, capabilities] = await Promise.all([
        savedViewsService.list<SavedCompanyDefinition>('companies', controller.signal),
        savedViewsService.options('companies', controller.signal),
      ])
      if (controller.signal.aborted) return
      setViews(result)
      setSharing(capabilities)
      setError(null)
      const allowed = new Set(result.map((view) => view.id))
      for (const id of drafts.current.keys()) if (!allowed.has(id)) drafts.current.delete(id)
      const id = state.current.options.activeId
      if (!isSystemCompanyView(id)) {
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
      if (!cancelled && !isSystemCompanyView(options.activeId)) void loadDetail(options.activeId)
    })
    return () => {
      cancelled = true
      detailRequest.current?.abort()
    }
  }, [options.activeId, loadDetail])

  React.useEffect(() => {
    if (!deferred || options.deferApply || isSystemCompanyView(options.activeId)) return
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) void loadDetail(options.activeId)
    })
    return () => {
      cancelled = true
    }
  }, [deferred, options.deferApply, options.activeId, loadDetail])

  useRealtimeRecords({
    workspaceId: options.workspaceId,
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
    } else if (isSystemCompanyView(options.activeId)) {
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
    if (isSystemCompanyView(id)) {
      const defaults = defaultCompanyDefinition(COMPANY_SYSTEM_TABS[id])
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

  const update = (view: SavedView<SavedCompanyDefinition>, input: Partial<SavedViewInput<SavedCompanyDefinition>>) =>
    mutate(async (signal) => {
      const updated = await savedViewsService.update<SavedCompanyDefinition>(view, input, signal)
      if (signal.aborted) return
      setViews((previous) => previous.map((item) => (item.id === view.id ? updated : item)))
      if (state.current.options.activeId === view.id && updated.definition) {
        setActive(updated)
        setConflict(false)
        if (input.definition) drafts.current.delete(view.id)
      }
    })

  const create = (input: SavedViewInput<SavedCompanyDefinition>) =>
    mutate(async (signal) => {
      const created = await savedViewsService.create<SavedCompanyDefinition>(
        { resource: 'companies', ...input },
        signal
      )
      if (signal.aborted) return
      setViews((previous) => [...previous, created])
      select(created.id)
    })

  const remove = (view: SavedView<SavedCompanyDefinition>) =>
    mutate(async (signal) => {
      await savedViewsService.delete(view, signal)
      if (!signal.aborted) lose(view.id)
    })

  const reorder = (ids: string[]) =>
    mutate(async (signal) => {
      const ordered = ids
        .map((id) => (active?.id === id ? active : views.find((view) => view.id === id)))
        .filter((view): view is SavedView<SavedCompanyDefinition> => !!view)
      const slots = views.map((view) => view.position).sort((a, b) => a - b)
      const changed = ordered
        .map((view, index) => ({ ...view, position: slots[index] }))
        .filter((view) => view.position !== views.find((item) => item.id === view.id)?.position)
      if (!changed.length) return
      if (changed.some((view) => !view.can_edit) || changed.length > 100) {
        throw new Error('This order cannot be changed.')
      }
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
    ready: isSystemCompanyView(options.activeId) || readyId === options.activeId,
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
