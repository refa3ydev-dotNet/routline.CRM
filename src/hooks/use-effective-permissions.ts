'use client'

import { useCallback, useEffect, useState } from 'react'
import { useAuth } from './use-auth'
import { PERMISSION_SETS_KEY, permissionSetsService, type CurrentPermissions } from '@/services/permission-sets'

/**
 * The caller's evaluated matrix for the active workspace. It is used to separate reading a
 * feature from administering it; the server still decides every request.
 */
export function useEffectivePermissions() {
  const { workspaceId } = useAuth()
  const [state, setState] = useState<{ workspace: string; data: CurrentPermissions } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    if (!workspaceId) return
    permissionSetsService.currentPermissions()
      .then(data => { if (active) { setState({ workspace: workspaceId, data }); setError(null) } })
      .catch((failure: unknown) => {
        if (!active) return
        setState(null)
        setError(failure instanceof Error ? failure.message : 'Could not load your permissions.')
      })
    return () => { active = false }
  }, [workspaceId])

  // Never show the previous workspace's matrix while the next one is still loading.
  const current = state && state.workspace === workspaceId ? state.data : null

  const scopeOf = useCallback((resource: string, action: string) =>
    current?.permissions.find(x => x.resource === resource && x.action === action)?.scope ?? 'none',
    [current])

  return {
    memberId: current?.member_id ?? null,
    revision: current?.authorization_revision ?? null,
    role: current?.role ?? null,
    mode: current?.mode ?? null,
    scopeOf,
    canView: scopeOf(PERMISSION_SETS_KEY, 'view') !== 'none',
    canManage: scopeOf(PERMISSION_SETS_KEY, 'manage') !== 'none',
    loaded: current !== null,
    error,
  }
}
