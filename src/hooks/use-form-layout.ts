"use client"

import * as React from "react"
import { useAuth } from "@/hooks/use-auth"
import { useRealtimeRecords } from "@/hooks/use-realtime-records"
import {
  formLayoutsService,
  isFormLayoutAuthFailure,
  type FormLayoutField,
  type FormLayoutObjectType,
  type FormLayoutSnapshot,
} from "@/services/form-layouts"
import type { ServiceError } from "@/lib/types/crm"

export type FormFieldGroup = FormLayoutField & {
  type?: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any
}

function serializeLayoutDraft(fields: FormFieldGroup[]): string {
  return JSON.stringify(fields.map((f) => [f.id, Boolean(f.required || f.locked_required)]))
}

export interface UseFormLayoutOptions {
  /** When true, SignalR invalidation marks `staleFromRealtime`/`layoutChanged` instead of overwriting open user state. */
  preserveDraftOnRealtime?: boolean
  workspaceId?: string | null
}

export function useFormLayout(
  objectType: FormLayoutObjectType,
  _fallbackDefaults?: FormFieldGroup[],
  options?: UseFormLayoutOptions
) {
  const { workspaceId: authWorkspaceId } = useAuth()
  const workspaceId = options?.workspaceId !== undefined ? options.workspaceId : authWorkspaceId
  const [reloadKey, setReloadKey] = React.useState(0)
  const [savedState, setSavedState] = React.useState<{
    key: string | null
    snapshot: FormLayoutSnapshot | null
  }>({ key: null, snapshot: null })
  const [draftState, setDraftState] = React.useState<{
    key: string | null
    fields: FormFieldGroup[]
  }>({ key: null, fields: [] })
  const [fetching, setFetching] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [loadErrorState, setLoadErrorState] = React.useState<{
    key: string | null
    error: ServiceError | null
  }>({ key: null, error: null })
  const [saveError, setSaveError] = React.useState<ServiceError | null>(null)
  const [conflict, setConflict] = React.useState(false)
  const [staleFromRealtime, setStaleFromRealtime] = React.useState(false)

  const reqSeqRef = React.useRef(0)
  const mountedKey = workspaceId ? `${workspaceId}:${objectType}` : null

  const activeSaved =
    mountedKey && savedState.key === mountedKey ? savedState.snapshot : null
  const loadError =
    mountedKey && loadErrorState.key === mountedKey ? loadErrorState.error : null
  const formFields = React.useMemo(
    () => (mountedKey && draftState.key === mountedKey ? draftState.fields : []),
    [mountedKey, draftState]
  )

  const hasChanges = React.useMemo(() => {
    if (!activeSaved) return false
    return serializeLayoutDraft(formFields) !== serializeLayoutDraft(activeSaved.groups)
  }, [activeSaved, formFields])

  const hasChangesRef = React.useRef(hasChanges)
  React.useEffect(() => {
    hasChangesRef.current = hasChanges
  }, [hasChanges])
  const preserveOnRealtime = Boolean(options?.preserveDraftOnRealtime)

  React.useEffect(() => {
    if (!workspaceId || !mountedKey) return

    const seq = ++reqSeqRef.current
    const controller = new AbortController()

    Promise.resolve().then(() => {
      if (controller.signal.aborted || seq !== reqSeqRef.current) return
      setFetching(true)
      setLoadErrorState({ key: mountedKey, error: null })
    })

    formLayoutsService
      .get(objectType, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted || seq !== reqSeqRef.current) return
        if (res.error || !res.data) {
          const err = res.error ?? { message: "Could not load form layout." }
          if (isFormLayoutAuthFailure(err)) {
            setSavedState({ key: mountedKey, snapshot: null })
            setDraftState({ key: mountedKey, fields: [] })
          }
          setLoadErrorState({ key: mountedKey, error: err })
          setFetching(false)
          return
        }
        setSavedState({ key: mountedKey, snapshot: res.data })
        setDraftState({ key: mountedKey, fields: res.data.groups })
        setLoadErrorState({ key: mountedKey, error: null })
        setSaveError(null)
        setConflict(false)
        setStaleFromRealtime(false)
        setFetching(false)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || seq !== reqSeqRef.current) return
        setLoadErrorState({
          key: mountedKey,
          error: {
            message: err instanceof Error ? err.message : "Could not load form layout.",
          },
        })
        setFetching(false)
      })

    return () => controller.abort()
  }, [workspaceId, objectType, mountedKey, reloadKey])

  useRealtimeRecords({
    workspaceId: workspaceId ?? null,
    resources: ["form_layouts"],
    enabled: Boolean(workspaceId && activeSaved && !isFormLayoutAuthFailure(loadError)),
    onChange: () => {
      if (hasChangesRef.current || preserveOnRealtime) {
        setStaleFromRealtime(true)
      } else {
        setReloadKey((k) => k + 1)
      }
    },
  })

  const setFormFields = React.useCallback<React.Dispatch<React.SetStateAction<FormFieldGroup[]>>>(
    (action) => {
      if (!mountedKey) return
      setDraftState((prev) => {
        const base = prev.key === mountedKey ? prev.fields : []
        const next = typeof action === "function" ? action(base) : action
        return { key: mountedKey, fields: next }
      })
      setSaveError(null)
    },
    [mountedKey]
  )

  const updateFormField = React.useCallback(
    (updater: (prev: FormFieldGroup[]) => FormFieldGroup[]) => {
      setFormFields(updater)
    },
    [setFormFields]
  )

  const retry = React.useCallback(() => {
    setSaveError(null)
    setConflict(false)
    setStaleFromRealtime(false)
    setReloadKey((k) => k + 1)
  }, [])

  const applyLatestLayout = React.useCallback(() => {
    setSaveError(null)
    setConflict(false)
    setStaleFromRealtime(false)
    setReloadKey((k) => k + 1)
  }, [])

  const save = React.useCallback(async () => {
    if (!mountedKey || !activeSaved || loadError || !activeSaved.can_manage) {
      const err: ServiceError = !activeSaved?.can_manage
        ? { message: "You do not have permission to edit form layouts.", status: 403, code: "permission_denied" }
        : { message: "Form layout is not loaded.", status: 400 }
      setSaveError(err)
      return false
    }

    setSaving(true)
    setSaveError(null)
    setConflict(false)
    try {
      const res = await formLayoutsService.save({
        object_type: objectType,
        groups: formFields.map((f) => ({
          id: f.id,
          required: Boolean(f.required || f.locked_required),
        })),
        version: activeSaved.version,
      })

      if (res.error || !res.data) {
        const err = res.error ?? { message: "Could not save form layout." }
        if (err.code === "form_layout_conflict" || err.status === 409) {
          setConflict(true)
        }
        if (isFormLayoutAuthFailure(err)) {
          setSavedState({ key: mountedKey, snapshot: null })
          setDraftState({ key: mountedKey, fields: [] })
          setLoadErrorState({ key: mountedKey, error: err })
        }
        setSaveError(err)
        return false
      }

      setSavedState({ key: mountedKey, snapshot: res.data })
      setDraftState({ key: mountedKey, fields: res.data.groups })
      setConflict(false)
      setStaleFromRealtime(false)
      setSaveError(null)
      return true
    } finally {
      setSaving(false)
    }
  }, [mountedKey, activeSaved, loadError, objectType, formFields])

  // Resets the local draft to server default_groups while preserving the read version so an
  // explicit Save sends PUT with optimistic concurrency instead of faking a saved state.
  const reset = React.useCallback(async () => {
    if (!mountedKey || !activeSaved) return false
    setDraftState({
      key: mountedKey,
      fields: activeSaved.default_groups,
    })
    setSaveError(null)
    setConflict(false)
    return true
  }, [mountedKey, activeSaved])

  return {
    formFields,
    setFormFields,
    updateFormField,
    loading: Boolean(mountedKey) && (fetching || (savedState.key !== mountedKey && !loadError)),
    saving,
    hasChanges,
    save,
    reset,
    retry,
    reload: retry,
    applyLatestLayout,
    loadError,
    saveError,
    conflict,
    staleFromRealtime,
    layoutChanged: staleFromRealtime,
    canManage: activeSaved?.can_manage ?? false,
    version: activeSaved?.version ?? null,
    source: activeSaved?.source ?? null,
    authorizationRevision: activeSaved?.authorization_revision ?? null,
    catalog: activeSaved?.catalog ?? ([] as FormLayoutField[]),
    defaultGroups: activeSaved?.default_groups ?? ([] as FormLayoutField[]),
  }
}

export function formatGroupLabel(groupKey: string): string {
  return groupKey
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

export interface SidebarCatalogProperty extends FormFieldGroup {
  selected: boolean
}

export interface SidebarCatalogGroup {
  id: string
  label: string
  properties: SidebarCatalogProperty[]
}

export function buildCatalogSidebarGroups(
  catalog: FormLayoutField[],
  formFields: FormFieldGroup[]
): SidebarCatalogGroup[] {
  const byGroup = new Map<string, SidebarCatalogProperty[]>()
  for (const item of catalog) {
    const groupKey = item.group_name || "general"
    const existing = formFields.find((f) => f.id === item.id)
    const entry: SidebarCatalogProperty = {
      ...item,
      selected: Boolean(existing),
      required: existing ? Boolean(existing.required || item.locked_required) : Boolean(item.required),
    }
    const list = byGroup.get(groupKey) ?? []
    list.push(entry)
    byGroup.set(groupKey, list)
  }

  return Array.from(byGroup.entries()).map(([key, properties]) => ({
    id: key,
    label: formatGroupLabel(key),
    properties,
  }))
}

export function toggleCatalogProperty(
  prev: FormFieldGroup[],
  catalog: FormLayoutField[],
  propertyId: string,
  canManage: boolean,
  onBlocked: (reason: string) => void
): FormFieldGroup[] {
  if (!canManage) return prev
  const existing = prev.find((f) => f.id === propertyId)
  if (existing) {
    if (existing.required || existing.locked_required) {
      onBlocked("Required fields cannot be removed")
      return prev
    }
    return prev.filter((f) => f.id !== propertyId)
  }
  const item = catalog.find((c) => c.id === propertyId)
  if (!item) return prev
  if (item.supported === false) {
    onBlocked(item.unsupported_reason || "This field is not supported on create.")
    return prev
  }
  return [...prev, { ...item, selected: true }]
}

export function toggleCatalogRequired(
  prev: FormFieldGroup[],
  catalog: FormLayoutField[],
  propertyId: string,
  canManage: boolean,
  onBlocked: (fieldLabel: string) => void
): FormFieldGroup[] {
  if (!canManage) return prev
  const cat = catalog.find((c) => c.id === propertyId)
  return prev.map((f) => {
    if (f.id !== propertyId) return f
    const locked = Boolean(f.locked_required || cat?.locked_required)
    if (locked && f.required) {
      onBlocked(f.label)
      return f
    }
    return { ...f, required: !f.required, locked_required: locked }
  })
}
