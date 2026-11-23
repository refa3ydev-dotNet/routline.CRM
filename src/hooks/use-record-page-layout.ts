"use client"

import * as React from "react"
import { useAuth } from "@/hooks/use-auth"
import { useRealtimeRecords } from "@/hooks/use-realtime-records"
import {
  recordPageLayoutsService,
  isRecordPageLayoutAuthFailure,
  type RecordPageLayoutObjectType,
  type RecordPageLayoutRegion,
  type RecordPageLayoutSnapshot,
} from "@/services/record-page-layouts"
import type { ServiceError } from "@/lib/types/crm"

/**
 * Explicit layout availability. Consumers must distinguish a legacy caller that never opted into
 * server layouts from a layout that is loading, failed, blocked, or successfully loaded. Only the
 * last state may show cards as allowed.
 */
export type RecordPageLayoutLoadStatus = "blocked" | "error" | "loading" | "loaded"

/** Why the next GET was started. An explicit Reload may replace a dirty draft; a refresh may not. */
type RefreshDirective = "auto" | "replace-draft"

function cloneRegions(regions: RecordPageLayoutRegion[]): RecordPageLayoutRegion[] {
  return regions.map((region) => ({
    id: region.id,
    cards: region.cards.map((card) => ({ id: card.id, enabled: card.enabled })),
  }))
}

function serializeRegions(regions: RecordPageLayoutRegion[]): string {
  return JSON.stringify(regions.map((region) => [region.id, region.cards.map((card) => [card.id, card.enabled])]))
}

interface KeyedSnapshot {
  key: string | null
  snapshot: RecordPageLayoutSnapshot | null
}

interface KeyedDraft {
  key: string | null
  regions: RecordPageLayoutRegion[]
}

interface KeyedError {
  key: string | null
  error: ServiceError | null
}

interface KeyedBlock {
  key: string | null
  blocked: boolean
}

/**
 * One workspace/object-type layout at a time. Every response is checked against the mounted key and
 * a request sequence, so a late GET or save from a previous workspace or type can never repaint the
 * current screen. Two additional guards protect open work:
 *  - a draft revision captured at GET start rejects a response that would replace edits made while
 *    the request was in flight, without adopting its newer version;
 *  - an open record editor defers an incoming layout until editing ends, so hiding its card cannot
 *    discard unsaved field values. Authorization failures stay sticky until a newer authorized read.
 */
export function useRecordPageLayout(objectType: RecordPageLayoutObjectType) {
  const { workspaceId: authWorkspaceId } = useAuth()
  const workspaceId = authWorkspaceId ?? null
  const mountedKey = workspaceId ? `${workspaceId}:${objectType}` : null
  const [reloadKey, setReloadKey] = React.useState(0)
  const [savedState, setSavedState] = React.useState<KeyedSnapshot>({ key: null, snapshot: null })
  const [draftState, setDraftState] = React.useState<KeyedDraft>({ key: null, regions: [] })
  const [fetching, setFetching] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [loadErrorState, setLoadErrorState] = React.useState<KeyedError>({ key: null, error: null })
  const [saveError, setSaveError] = React.useState<ServiceError | null>(null)
  const [conflict, setConflict] = React.useState(false)
  const [staleFromRealtime, setStaleFromRealtime] = React.useState(false)
  const [blockState, setBlockState] = React.useState<KeyedBlock>({ key: null, blocked: false })
  const [pendingState, setPendingState] = React.useState<KeyedSnapshot>({ key: null, snapshot: null })
  const [editingSources, setEditingSources] = React.useState<Record<string, boolean>>({})
  const [refreshError, setRefreshError] = React.useState(false)
  const requestSeq = React.useRef(0)
  const draftRevision = React.useRef(0)
  const refreshDirective = React.useRef<RefreshDirective>("auto")
  const snapshotRef = React.useRef<RecordPageLayoutSnapshot | null>(null)

  const snapshot = mountedKey && savedState.key === mountedKey ? savedState.snapshot : null
  const draft = React.useMemo(
    () => mountedKey && draftState.key === mountedKey ? draftState.regions : [],
    [mountedKey, draftState]
  )
  const loadError = mountedKey && loadErrorState.key === mountedKey ? loadErrorState.error : null
  const blocked = Boolean(!workspaceId || (mountedKey && blockState.key === mountedKey && blockState.blocked))
  const recordDraftDirty = Object.values(editingSources).some(Boolean)
  const pendingSnapshot = mountedKey && pendingState.key === mountedKey ? pendingState.snapshot : null
  // Initial loading is the only loading state that may hide cards. A background GET keeps the last
  // validated snapshot mounted, so a focused field editor and its value survive until the response
  // has been checked; a failed refresh is reported without pretending the old layout is new.
  const loading = Boolean(mountedKey) && !snapshot && !loadError && !blocked
  const refreshing = Boolean(fetching && snapshot)
  const status: RecordPageLayoutLoadStatus = !workspaceId || blocked
    ? "blocked"
    : loadError
      ? "error"
      : loading
        ? "loading"
        : "loaded"

  const hasChanges = React.useMemo(() => {
    if (!snapshot) return false
    return serializeRegions(draft) !== serializeRegions(snapshot.layout.regions)
  }, [snapshot, draft])

  const hasChangesRef = React.useRef(hasChanges)
  const recordDraftDirtyRef = React.useRef(recordDraftDirty)
  React.useEffect(() => { hasChangesRef.current = hasChanges }, [hasChanges])
  React.useEffect(() => { recordDraftDirtyRef.current = recordDraftDirty }, [recordDraftDirty])
  React.useEffect(() => { snapshotRef.current = snapshot }, [snapshot])

  const applySnapshot = React.useCallback((key: string, data: RecordPageLayoutSnapshot) => {
    setSavedState({ key, snapshot: data })
    setDraftState({ key, regions: cloneRegions(data.layout.regions) })
    setLoadErrorState({ key, error: null })
    setBlockState({ key, blocked: false })
    setPendingState({ key, snapshot: null })
    setSaveError(null)
    setConflict(false)
    setStaleFromRealtime(false)
    setRefreshError(false)
    setFetching(false)
  }, [])

  React.useEffect(() => {
    if (!workspaceId || !mountedKey) return
    const seq = ++requestSeq.current
    const controller = new AbortController()
    // Captured before the request, compared on arrival: an edit made during the GET must win.
    const requestRevision = draftRevision.current
    const hadSnapshot = Boolean(snapshotRef.current)
    const directive = refreshDirective.current
    refreshDirective.current = "auto"

    Promise.resolve().then(() => {
      if (controller.signal.aborted || seq !== requestSeq.current) return
      setFetching(true)
      if (!hadSnapshot) setLoadErrorState({ key: mountedKey, error: null })
    })

    recordPageLayoutsService
      .get(objectType, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted || seq !== requestSeq.current) return
        if (res.error || !res.data) {
          const err = res.error ?? { message: "Could not load the record page layout." }
          if (isRecordPageLayoutAuthFailure(err)) {
            setSavedState({ key: mountedKey, snapshot: null })
            setDraftState({ key: mountedKey, regions: [] })
            setBlockState({ key: mountedKey, blocked: true })
            setPendingState({ key: mountedKey, snapshot: null })
            setRefreshError(false)
          }
          // A stale response or a 500 never clears a previously established block. With an existing
          // snapshot the failure is reported separately so cards stay mounted and no success is claimed.
          if (hadSnapshot && !isRecordPageLayoutAuthFailure(err)) setRefreshError(true)
          else setLoadErrorState({ key: mountedKey, error: err })
          setFetching(false)
          return
        }
        // Only an edit made after this request started may veto its answer. A dirty draft that
        // already existed is handled by the directive or the conflict/defer branches below.
        if (draftRevision.current !== requestRevision) {
          setConflict(true)
          setFetching(false)
          return
        }
        if (directive === "replace-draft") {
          // Explicit Reload: draft and version are replaced together, never one without the other.
          applySnapshot(mountedKey, res.data)
          return
        }
        if (hasChangesRef.current) {
          setConflict(true)
          setFetching(false)
          return
        }
        if (recordDraftDirtyRef.current) {
          setPendingState({ key: mountedKey, snapshot: res.data })
          setStaleFromRealtime(true)
          setFetching(false)
          return
        }
        applySnapshot(mountedKey, res.data)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || seq !== requestSeq.current) return
        const failure: ServiceError = {
          message: err instanceof Error ? err.message : "Could not load the record page layout.",
        }
        if (hadSnapshot) setRefreshError(true)
        else setLoadErrorState({ key: mountedKey, error: failure })
        setFetching(false)
      })

    return () => controller.abort()
  }, [workspaceId, objectType, mountedKey, reloadKey, applySnapshot])

  // A clean realtime view re-reads. A dirty layout draft cannot be overwritten; an open record
  // editor still re-reads so the deferred layout can be applied as soon as editing finishes.
  useRealtimeRecords({
    workspaceId,
    resources: ["record_page_layouts"],
    enabled: Boolean(workspaceId && snapshot && !blocked),
    onChange: () => {
      if (hasChangesRef.current) setStaleFromRealtime(true)
      else setReloadKey((key) => key + 1)
    },
  })

  // When the last open record editor closes, apply the layout fetched in the meantime. A conflicting
  // layout draft is never applied automatically — the user must choose the latest version.
  React.useEffect(() => {
    if (!mountedKey || recordDraftDirty || !pendingSnapshot || conflict) return
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) applySnapshot(mountedKey, pendingSnapshot)
    })
    return () => { cancelled = true }
  }, [mountedKey, recordDraftDirty, pendingSnapshot, conflict, applySnapshot])

  const applyLatestLayout = React.useCallback(() => {
    if (mountedKey && pendingSnapshot) {
      applySnapshot(mountedKey, pendingSnapshot)
      return
    }
    // Set the intent before the reloadKey change that starts the GET, so that GET may replace the
    // dirty draft that raised the conflict. The revision check still vetoes newer local edits.
    refreshDirective.current = "replace-draft"
    setSaveError(null)
    setConflict(false)
    setStaleFromRealtime(false)
    setRefreshError(false)
    setReloadKey((key) => key + 1)
  }, [mountedKey, pendingSnapshot, applySnapshot])

  /** Called by detail cards with a stable source id while a field editor holds unsaved input. */
  const setRecordDraftDirty = React.useCallback((source: string, dirty: boolean) => {
    setEditingSources((prev) => prev[source] === dirty ? prev : { ...prev, [source]: dirty })
  }, [])

  const setDraft = React.useCallback<React.Dispatch<React.SetStateAction<RecordPageLayoutRegion[]>>>(
    (action) => {
      if (!mountedKey) return
      draftRevision.current++
      setDraftState((prev) => {
        const base = prev.key === mountedKey ? prev.regions : []
        const next = typeof action === "function" ? action(base) : action
        return { key: mountedKey, regions: next }
      })
      setSaveError(null)
    },
    [mountedKey]
  )

  const retry = React.useCallback(() => {
    refreshDirective.current = "auto"
    setSaveError(null)
    setConflict(false)
    setStaleFromRealtime(false)
    setRefreshError(false)
    setReloadKey((key) => key + 1)
  }, [])

  const reset = React.useCallback(() => {
    if (!mountedKey || !snapshot) return false
    draftRevision.current++
    setDraftState({ key: mountedKey, regions: cloneRegions(snapshot.default_layout.regions) })
    setSaveError(null)
    setConflict(false)
    return true
  }, [mountedKey, snapshot])

  const save = React.useCallback(async () => {
    if (!mountedKey || !snapshot || loadError || blocked || !snapshot.can_manage) {
      const err: ServiceError = !snapshot?.can_manage
        ? { message: "You do not have permission to edit this record page layout.", status: 403, code: "permission_denied" }
        : { message: "The record page layout is not loaded.", status: 400 }
      setSaveError(err)
      return false
    }

    setSaving(true)
    setSaveError(null)
    setConflict(false)
    const seq = ++requestSeq.current
    try {
      const res = await recordPageLayoutsService.save({
        object_type: objectType,
        layout: { regions: draft },
        version: snapshot.version,
      })
      if (seq !== requestSeq.current || !mountedKey) return false

      if (res.error || !res.data) {
        const err = res.error ?? { message: "Could not save the record page layout." }
        if (err.code === "record_page_layout_conflict" || err.status === 409) setConflict(true)
        if (isRecordPageLayoutAuthFailure(err)) {
          setSavedState({ key: mountedKey, snapshot: null })
          setDraftState({ key: mountedKey, regions: [] })
          setBlockState({ key: mountedKey, blocked: true })
          setPendingState({ key: mountedKey, snapshot: null })
          setLoadErrorState({ key: mountedKey, error: err })
          setRefreshError(false)
        }
        setSaveError(err)
        return false
      }

      applySnapshot(mountedKey, res.data)
      draftRevision.current++
      return true
    } finally {
      if (seq === requestSeq.current) setSaving(false)
    }
  }, [mountedKey, snapshot, loadError, blocked, objectType, draft, applySnapshot])

  return {
    snapshot,
    draft,
    setDraft,
    loading,
    refreshing,
    refreshError,
    saving,
    hasChanges,
    save,
    reset,
    retry,
    loadError,
    saveError,
    conflict,
    blocked,
    status,
    recordDraftDirty,
    setRecordDraftDirty,
    pendingLayoutUpdate: Boolean(pendingSnapshot) || staleFromRealtime,
    staleFromRealtime,
    layoutChanged: staleFromRealtime,
    applyLatestLayout,
    canManage: snapshot?.can_manage ?? false,
    catalog: snapshot?.catalog ?? [],
    defaultLayout: snapshot?.default_layout ?? { regions: [] },
    version: snapshot?.version ?? null,
  }
}
