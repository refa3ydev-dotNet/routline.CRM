'use client'

import React, { createContext, useContext, useEffect, useState, useRef, useMemo, useCallback } from 'react'
import { mockAuth, MockUser, MockWorkspace } from '@/mock/auth'
import { initializeMockData } from '@/mock/api'
import { api } from '@/lib/api'
import { isMockMode } from '@/lib/api-mode'
import { resetApiSession, setApiWorkspace } from '@/lib/http-api'

export type Role = 'owner' | 'admin' | 'member' | 'viewer'

const VALID_ROLES: ReadonlySet<string> = new Set(['owner', 'admin', 'member', 'viewer'])
function safeRole(raw: unknown): Role {
  return VALID_ROLES.has(raw as string) ? (raw as Role) : 'viewer'
}

interface UserProfileUpdate {
  id: string
  firstName: string
  lastName: string
  avatarUrl: string | null
}

interface AuthContextType {
  user: { id: string; email: string; firstName?: string; lastName?: string; avatarUrl?: string; profileId?: string } | null
  session: { user: { id: string; email: string; firstName?: string; lastName?: string; avatarUrl?: string; profileId?: string } } | null
  workspaceId: string | null
  userRole: Role | null
  isPlatformAdmin: boolean
  activeWorkspace: MockWorkspace | null
  setActiveWorkspace: (workspace: MockWorkspace) => void | Promise<void>
  loading: boolean
  isLoading: boolean
  signOut: () => Promise<void>
  login: (email: string, password: string, remember?: boolean) => Promise<{ success: boolean; error?: string; requiresTwoFactor?: boolean; challengeToken?: string; isPlatformAdmin?: boolean }>
  refreshAccount: () => Promise<{ isPlatformAdmin: boolean }>
  workspaces?: MockWorkspace[]
  syncUserProfile: (profile: UserProfileUpdate) => void
  renameActiveWorkspace: (name: string) => void
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  workspaceId: null,
  userRole: null,
  isPlatformAdmin: false,
  activeWorkspace: null,
  setActiveWorkspace: () => {},
  loading: true,
  isLoading: true,
  signOut: async () => {},
  login: async () => ({ success: false }),
  refreshAccount: async () => ({ isPlatformAdmin: false }),
  syncUserProfile: () => {},
  renameActiveWorkspace: () => {},
})

function MockAuthProvider({ children }: { children: React.ReactNode }) {
  const [activeWorkspace, setActiveWorkspaceState] = useState<MockWorkspace | null>(null)
  const [workspaceId, setWorkspaceId] = useState<string | null>(null)
  const [userRole, setUserRole] = useState<Role | null>(null)
  const [profileId, setProfileId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<MockUser | null>(null)
  const initializingRef = useRef(false)
  const initializedRef = useRef(false)

  useEffect(() => {
    initializeMockData()
    
    if (initializingRef.current || initializedRef.current) return
    initializingRef.current = true

    const initializeAuth = async () => {
      try {
        const mockUser = mockAuth.getUser()
        const mockWorkspace = mockAuth.getWorkspace()
        
        if (mockUser && mockWorkspace) {
          setUser(mockUser)
          setActiveWorkspaceState(mockWorkspace)
          setWorkspaceId(mockWorkspace.id)
          setUserRole(safeRole(mockUser.role))
          setProfileId(mockUser.profile_id)
          localStorage.setItem('active_workspace_id', mockWorkspace.id)
        }
      } catch (err) {
        console.error('[useAuth] Exception during auth initialization:', err)
      } finally {
        setLoading(false)
        initializingRef.current = false
        initializedRef.current = true
      }
    }

    initializeAuth()
  }, [])

  const setActiveWorkspace = useCallback((workspace: MockWorkspace) => {
    setActiveWorkspaceState(workspace)
    setWorkspaceId(workspace.id)
    localStorage.setItem('active_workspace_id', workspace.id)
  }, [])

  const signOut = useCallback(async () => {
    await mockAuth.signOut()
    setUser(null)
    setActiveWorkspaceState(null)
    setWorkspaceId(null)
    setUserRole(null)
    setProfileId(null)
    window.location.href = '/login'
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const result = await mockAuth.signIn(email, password)
    if (result.success) {
      const mockUser = mockAuth.getUser()
      const mockWorkspace = mockAuth.getWorkspace()
      
      if (mockUser && mockWorkspace) {
        setUser(mockUser)
        setActiveWorkspaceState(mockWorkspace)
        setWorkspaceId(mockWorkspace.id)
        setUserRole(safeRole(mockUser.role))
        setProfileId(mockUser.profile_id)
      }
    }
    return result
  }, [])

  const syncUserProfile = useCallback((profile: UserProfileUpdate) => {
    setUser(current => current?.id === profile.id ? { ...current, firstName: profile.firstName,
      lastName: profile.lastName, avatarUrl: profile.avatarUrl } : current)
  }, [])

  const renameActiveWorkspace = useCallback((name: string) => {
    setActiveWorkspaceState(current => current ? { ...current, name } : current)
  }, [])

  const userObj = useMemo(() => user ? {
    id: user.id,
    email: user.email,
    firstName: user.firstName || '',
    lastName: user.lastName || '',
    avatarUrl: user.avatarUrl || '',
    profileId: profileId || undefined
  } : null, [user, profileId])

  const value = useMemo(() => ({
    user: userObj,
    session: userObj ? { user: userObj } : null,
    workspaceId,
    userRole,
    isPlatformAdmin: false,
    activeWorkspace,
    setActiveWorkspace,
    loading,
    isLoading: loading,
    signOut,
    login,
    refreshAccount: async () => ({ isPlatformAdmin: false }),
    syncUserProfile,
    renameActiveWorkspace,
  }), [userObj, workspaceId, userRole, activeWorkspace, setActiveWorkspace, loading, signOut, login, syncUserProfile, renameActiveWorkspace])

  return React.createElement(
    AuthContext.Provider,
    { value },
    children
  )
}

export const useAuth = () => useContext(AuthContext)

interface ApiWorkspace extends MockWorkspace { role: Role; member_id: string }
interface ApiAccount {
  user: { id: string; email: string; first_name: string; last_name: string; avatar_url?: string | null }
  workspaces: ApiWorkspace[]
  active_workspace: ApiWorkspace | null
  profile_id: string | null
  role: Role | null
  is_platform_admin?: boolean
}

function ApiAuthProvider({ children }: { children: React.ReactNode }) {
  const [account, setAccount] = useState<ApiAccount | null>(null)
  const [loading, setLoading] = useState(true)
  const sequence = useRef(0)
  const invalidate = useCallback(() => { sequence.current++ }, [])

  const load = useCallback(async (): Promise<ApiAccount | null> => {
    const ticket = ++sequence.current
    setApiWorkspace(null)
    const result = await api.get<{ data: ApiAccount }>('/auth/me')
    if (ticket !== sequence.current) return null
    if (result.error || !result.data) { setAccount(null); throw new Error(result.error || 'Session load failed.') }
    const available = result.data.data
    const saved = localStorage.getItem('active_workspace_id')
    const workspace = available.workspaces.find(w => w.id === saved) || available.workspaces[0]
    if (!workspace) {
      localStorage.removeItem('active_workspace_id')
      setAccount(available)
      return available
    }
    setApiWorkspace(workspace.id)
    localStorage.setItem('active_workspace_id', workspace.id)
    // /auth/me already returned the user's verified active memberships.
    const next = { ...available, active_workspace: workspace, profile_id: workspace.member_id, role: workspace.role }
    setAccount(next)
    return next
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => active ? load() : undefined)
      .catch(() => { if (active) setAccount(null) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false; invalidate() }
  }, [load, invalidate])

  const login = useCallback(async (email: string, password: string, remember = false) => {
    resetApiSession()
    const { data, error } = await api.post<{ data: { requires_two_factor?: boolean; challenge_token?: string } }>('/auth/login', { email, password, remember })
    if (error) return { success: false, error }
    if (data?.data.requires_two_factor) return { success: false, requiresTwoFactor: true, challengeToken: data.data.challenge_token }
    try {
      const loaded = await load()
      return { success: true, isPlatformAdmin: Boolean(loaded?.is_platform_admin) }
    }
    catch (failure) { return { success: false, error: failure instanceof Error ? failure.message : 'Session load failed.' } }
  }, [load])

  const refreshAccount = useCallback(async () => {
    const loaded = await load()
    return { isPlatformAdmin: Boolean(loaded?.is_platform_admin) }
  }, [load])

  const setActiveWorkspace = useCallback(async (workspace: MockWorkspace) => {
    const previous = account?.active_workspace
    const ticket = ++sequence.current
    setLoading(true)
    setApiWorkspace(workspace.id)
    try {
      const { data, error } = await api.get<{ data: ApiAccount }>('/auth/me')
      if (ticket !== sequence.current) return
      if (error || !data) throw new Error(error || 'Workspace access failed.')
      localStorage.setItem('active_workspace_id', workspace.id)
      setAccount(data.data)
    } catch (error) {
      if (ticket === sequence.current) setApiWorkspace(previous?.id || null)
      throw error
    } finally { if (ticket === sequence.current) setLoading(false) }
  }, [account?.active_workspace])

  const signOut = useCallback(async () => {
    const { error } = await api.post('/auth/logout')
    if (error) throw new Error(error)
    sequence.current++
    resetApiSession()
    localStorage.removeItem('active_workspace_id')
    setAccount(null)
    window.location.href = '/login'
  }, [])

  const syncUserProfile = useCallback((profile: UserProfileUpdate) => {
    setAccount(current => current?.user.id === profile.id ? { ...current, user: { ...current.user,
      first_name: profile.firstName, last_name: profile.lastName, avatar_url: profile.avatarUrl } } : current)
  }, [])

  const renameActiveWorkspace = useCallback((name: string) => {
    setAccount(current => {
      if (!current) return current
      const activeId = current.active_workspace?.id
      return { ...current,
        workspaces: current.workspaces.map(w => w.id === activeId ? { ...w, name } : w),
        active_workspace: current.active_workspace ? { ...current.active_workspace, name } : null }
    })
  }, [])

  const user = account ? { id: account.user.id, email: account.user.email, firstName: account.user.first_name,
    lastName: account.user.last_name, profileId: account.profile_id || undefined,
    avatarUrl: account.user.avatar_url || undefined } : null
  return React.createElement(AuthContext.Provider, { value: { user, session: user ? { user } : null,
    workspaceId: account?.active_workspace?.id || null, userRole: account?.role || null,
    isPlatformAdmin: Boolean(account?.is_platform_admin),
    activeWorkspace: account?.active_workspace || null, workspaces: account?.workspaces || [],
    setActiveWorkspace, loading, isLoading: loading, login, refreshAccount, signOut, syncUserProfile, renameActiveWorkspace } }, children)
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  return React.createElement(isMockMode ? MockAuthProvider : ApiAuthProvider, null, children)
}
