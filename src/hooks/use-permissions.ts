'use client'

import { useAuth } from './use-auth'

export function usePermissions() {
  const { userRole } = useAuth()
  
  // Normalize role, fallback to viewer if not set
  const role = userRole || 'viewer'
  
  return {
    canCreate: ['owner', 'admin', 'member'].includes(role),
    canEdit: ['owner', 'admin', 'member'].includes(role),
    canDelete: ['owner', 'admin'].includes(role),
    canManageMembers: ['owner', 'admin'].includes(role),
    canManageSettings: ['owner', 'admin'].includes(role),
    canManageBilling: ['owner'].includes(role),
    canExport: ['owner', 'admin'].includes(role),
    role
  }
}
