'use client'

import { useCallback } from 'react'
import { isMockMode } from '@/lib/api-mode'
import { useEffectivePermissions } from './use-effective-permissions'
import { usePermissions } from './use-permissions'

type RowOwner = { owner_id?: string | null } | null | undefined

/**
 * What the current member may do with companies, from the server's evaluated matrix
 * (companies:create/edit/delete and their own/team/all scope). It only decides which controls are
 * offered: the server still checks every write. Until the matrix loads nothing is offered, and a
 * failed load offers nothing. An "own" scope is checked against the row's owner; "team" is left to the
 * server, which knows team membership. Mock mode has no matrix and keeps the role defaults.
 */
export function useCompanyPermissions() {
  const permissions = useEffectivePermissions()
  const legacy = usePermissions()
  const { loaded, memberId, scopeOf } = permissions

  const allowsRow = useCallback((action: 'edit' | 'delete', row: RowOwner) => {
    if (!loaded) return false
    const scope = scopeOf('companies', action)
    if (scope === 'none') return false
    if (scope === 'own') return Boolean(memberId) && row?.owner_id === memberId
    return true
  }, [loaded, memberId, scopeOf])

  const mockEditRow = useCallback(() => legacy.canEdit, [legacy.canEdit])
  const mockDeleteRow = useCallback(() => legacy.canDelete, [legacy.canDelete])
  const canEditRow = useCallback((row: RowOwner) => allowsRow('edit', row), [allowsRow])
  const canDeleteRow = useCallback((row: RowOwner) => allowsRow('delete', row), [allowsRow])

  if (isMockMode) {
    return {
      loaded: true, error: null as string | null,
      canCreate: legacy.canCreate, canEdit: legacy.canEdit, canDelete: legacy.canDelete,
      canEditRow: mockEditRow, canDeleteRow: mockDeleteRow,
    }
  }
  return {
    loaded,
    error: permissions.error,
    canCreate: loaded && scopeOf('companies', 'create') !== 'none',
    /** Some company may be editable; use canEditRow for one row. */
    canEdit: loaded && scopeOf('companies', 'edit') !== 'none',
    canDelete: loaded && scopeOf('companies', 'delete') !== 'none',
    canEditRow,
    canDeleteRow,
  }
}
