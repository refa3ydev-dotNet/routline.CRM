"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useEffectivePermissions } from '@/hooks/use-effective-permissions';
import { toast } from 'sonner';
import {
  ChevronDown, ChevronLeft, ChevronRight, MoreHorizontal, Plus, X, UserPlus, Users,
  Search, ArrowUpDown, Copy, Trash2, ExternalLink, Check, Pencil, Eye, EyeOff, KeyRound,
} from 'lucide-react';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { exportToCSV } from '@/lib/utils';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { PermissionSetsTab } from '@/components/settings/users-teams/PermissionSetsTab';

import { cn } from '@/lib/utils';
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider';
import { settingsFill, type SettingsKey } from '@/lib/settings-i18n';
import { usersTeamsService, type MemberItem, type TeamItem } from '@/services/users-teams';

function getInitials(name: string): string {
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?'
}

function formatDate(date: Date | string | null): string {
  if (!date) return '—'
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  })
}

const ROLE_LABELS: Record<string, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
  viewer: 'Viewer',
}

// The role is stored in English and the export writes that English label; the interface uses the keys.
const ROLE_KEYS: Record<string, SettingsKey> = {
  owner: 'users.role.owner',
  admin: 'users.role.admin',
  member: 'users.role.member',
  viewer: 'users.role.viewer',
}

// The sort field is one of these three values in the query, so the map is exhaustive on purpose.
const SORT_KEYS: Record<'name' | 'role' | 'status', SettingsKey> = {
  name: 'users.sort.field.name',
  role: 'users.sort.field.role',
  status: 'users.sort.field.status',
}

const AVATAR_BG = 'bg-[var(--color-hs-border)]'
const PAGE_SIZE = 50
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function meetsPasswordPolicy(password: string): boolean {
  return (
    password.length >= 12 &&
    password.length <= 128 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  )
}

function generateStrongPassword(length = 16): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const lower = 'abcdefghijkmnopqrstuvwxyz'
  const digits = '23456789'
  const symbols = '!@#$%^&*_-+='
  const all = upper + lower + digits + symbols
  const pick = (charset: string) => {
    const buf = new Uint32Array(1)
    const max = Math.floor(0x100000000 / charset.length) * charset.length
    let value = 0
    do {
      crypto.getRandomValues(buf)
      value = buf[0]
    } while (value >= max)
    return charset[value % charset.length]
  }
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)]
  while (chars.length < length) chars.push(pick(all))
  for (let i = chars.length - 1; i > 0; i--) {
    const buf = new Uint32Array(1)
    crypto.getRandomValues(buf)
    const j = buf[0] % (i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join('')
}

export default function UsersTeamsPage() {
  const { workspaceId } = useAuth()
  const { t, dir } = useSettingsLanguage()
  const roleLabel = (role: string) => ROLE_KEYS[role] ? t(ROLE_KEYS[role]) : ROLE_LABELS[role] || role
  // The server decides with settings.members / settings.teams manage. Role names only describe the
  // legacy matrix; in Permission Sets mode an admin still needs an explicit grant.
  const { scopeOf, loaded: permissionsLoaded, error: permissionsError } = useEffectivePermissions()
  const canManageMembers = scopeOf('settings.members', 'manage') !== 'none'
  const canManageTeams = scopeOf('settings.teams', 'manage') !== 'none'
  const membersLocked = !permissionsLoaded || !canManageMembers

  // ── Server-driven members list (no client-side filtering anywhere) ──
  const [members, setMembers] = useState<MemberItem[]>([])
  const [memberCounts, setMemberCounts] = useState({ total: 0, active: 0, inactive: 0 })
  // Skeleton shows on the initial load only; refetches keep the current rows until the new page lands.
  const [membersLoading, setMembersLoading] = useState(true)
  const [page, setPage] = useState(0)

  // View sub-tabs (all / active / deactivated) — applied by the server.
  const [activeView, setActiveView] = useState<'all' | 'active' | 'deactivated'>('all')

  // Search (debounced before hitting the API) + quick filters + sort — all server-side.
  const [userSearch, setUserSearch] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  type FilterField = 'name' | 'email' | 'role' | 'status' | 'team'
  interface QuickFilter { id: string; field: FilterField; value: string }
  const [quickFilters, setQuickFilters] = useState<QuickFilter[]>([])
  const [sortKey, setSortKey] = useState<'name' | 'role' | 'status'>('name')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')

  useEffect(() => {
    const timer = setTimeout(() => { setSearchQuery(userSearch.trim()); setPage(0) }, 400)
    return () => clearTimeout(timer)
  }, [userSearch])

  // ── Teams ──
  const [teams, setTeams] = useState<TeamItem[]>([])
  const [teamsLoading, setTeamsLoading] = useState(true)
  const [createTeamOpen, setCreateTeamOpen] = useState(false)
  const [teamName, setTeamName] = useState('')
  const [teamDesc, setTeamDesc] = useState('')
  const [teamErrors, setTeamErrors] = useState<{ name?: string }>({})
  const [isCreatingTeam, setIsCreatingTeam] = useState(false)

  // ── Create-user dialog ──
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteName, setInviteName] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [invitePassword, setInvitePassword] = useState('')
  const [showInvitePassword, setShowInvitePassword] = useState(false)
  const [inviteRole, setInviteRole] = useState('member')
  const [inviteErrors, setInviteErrors] = useState<{
    name?: string
    email?: string
    password?: string
  }>({})
  const [isInviting, setIsInviting] = useState(false)

  // ── Column visibility (presentation only — never filters data) ──
  const ALL_COLUMNS = ['checkbox', 'name', 'email', 'access', 'team', 'joined', 'actions'] as const
  type ColKey = typeof ALL_COLUMNS[number]
  const COLUMN_KEYS: Record<ColKey, SettingsKey> = {
    checkbox: 'users.column.checkbox', name: 'users.column.name', email: 'users.column.email',
    access: 'users.column.access', team: 'users.column.team', joined: 'users.column.joined',
    actions: 'users.column.actions',
  }
  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    checkbox: true, name: true, email: true, access: true, team: true, joined: true, actions: true,
  })
  const [columnsOpen, setColumnsOpen] = useState(false)
  const [addFilterOpen, setAddFilterOpen] = useState(false)
  const [addFilterField, setAddFilterField] = useState<FilterField>('name')
  const [addFilterValue, setAddFilterValue] = useState('')
  const [sortOpen, setSortOpen] = useState(false)
  const [trashOpen, setTrashOpen] = useState(false)

  // ── Member action dialogs ──
  const [editingMember, setEditingMember] = useState<MemberItem | null>(null)
  const [editRole, setEditRole] = useState<string>('member')
  const [savingPermissions, setSavingPermissions] = useState(false)
  const [teamDialogMember, setTeamDialogMember] = useState<MemberItem | null>(null)
  const [teamDialogValue, setTeamDialogValue] = useState<string>('')
  const [deactivateMember, setDeactivateMember] = useState<MemberItem | null>(null)
  const actionsBusy = useRef(false)

  const teamFilterOptions = [
    ...teams.map(team => ({ value: team.id, label: team.name })),
    { value: 'none', label: t('users.noTeam') },
  ]

  const FILTER_FIELDS: { value: FilterField; label: string; options?: { value: string; label: string }[] }[] = [
    { value: 'name', label: t('users.field.name') },
    { value: 'email', label: t('users.field.email') },
    { value: 'role', label: t('users.field.role'), options: [
      { value: 'owner', label: t('users.role.owner') }, { value: 'admin', label: t('users.role.admin') },
      { value: 'member', label: t('users.role.member') }, { value: 'viewer', label: t('users.role.viewer') },
    ] },
    { value: 'status', label: t('users.field.status'), options: [
      { value: 'active', label: t('users.status.active') }, { value: 'inactive', label: t('users.status.inactive') },
    ] },
    { value: 'team', label: t('users.field.team'), options: teamFilterOptions },
  ]

  // The server applies the view, search, every quick filter and the sort in SQL.
  const fetchMembers = useCallback(async () => {
    if (!workspaceId) return
    try {
      const result = await usersTeamsService.listMembers({
        search: searchQuery || undefined,
        name: quickFilters.find(f => f.field === 'name')?.value,
        email: quickFilters.find(f => f.field === 'email')?.value,
        role: quickFilters.find(f => f.field === 'role')?.value,
        status: activeView === 'all' ? 'all' : activeView === 'active' ? 'active'
          : quickFilters.find(f => f.field === 'status')?.value === 'active' ? 'active' : 'inactive',
        team_id: quickFilters.find(f => f.field === 'team' && f.value !== 'none')?.value,
        without_team: quickFilters.some(f => f.field === 'team' && f.value === 'none'),
        sort: sortKey,
        order: sortDir,
        page,
        page_size: PAGE_SIZE,
      })
      setMembers(result.data)
      setMemberCounts({ total: result.total, active: result.active_total, inactive: result.inactive_total })
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('users.loadFailed'))
    } finally {
      setMembersLoading(false)
    }
  }, [workspaceId, activeView, searchQuery, quickFilters, sortKey, sortDir, page, t])

  useEffect(() => {
    fetchMembers()
  }, [fetchMembers])

  const fetchTeams = useCallback(async () => {
    if (!workspaceId) return
    try {
      setTeams(await usersTeamsService.listTeams())
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('users.teamsLoadFailed'))
    } finally {
      setTeamsLoading(false)
    }
  }, [workspaceId, t])

  useEffect(() => {
    fetchTeams()
  }, [fetchTeams])

  const refresh = () => { fetchMembers(); fetchTeams() }

  // Reset paging whenever the user narrows the data set.
  const changeView = (view: 'all' | 'active' | 'deactivated') => { setActiveView(view); setPage(0) }
  const removeQuickFilter = (id: string) => {
    setQuickFilters(prev => prev.filter(f => f.id !== id))
    setPage(0)
  }
  const addQuickFilter = () => {
    if (!addFilterValue.trim()) return
    // One filter per field: adding another for the same field replaces it.
    setQuickFilters(prev => [...prev.filter(f => f.field !== addFilterField),
      { id: `f_${Date.now()}`, field: addFilterField, value: addFilterValue.trim() }])
    setAddFilterValue('')
    setAddFilterOpen(false)
    setPage(0)
  }
  const clearAllFilters = () => {
    setQuickFilters([])
    setUserSearch('')
    setSortKey('name')
    setSortDir('asc')
    setPage(0)
  }
  const applySort = (key: 'name' | 'role' | 'status') => {
    if (sortKey === key) setSortDir(d => (d === 'asc' ? 'desc' : 'asc'))
    else { setSortKey(key); setSortDir('asc') }
    setSortOpen(false)
    setPage(0)
  }
  const toggleCol = (key: ColKey) => setVisibleCols(prev => ({ ...prev, [key]: !prev[key] }))
  const colVisible = (key: ColKey) => visibleCols[key]

  // ── Actions ──
  const runMemberAction = async (action: () => Promise<unknown>, fallback: string) => {
    if (actionsBusy.current) return
    actionsBusy.current = true
    try {
      await action()
      await fetchMembers()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : fallback)
    } finally {
      actionsBusy.current = false
    }
  }

  const handleGenerateInvitePassword = async () => {
    const generated = generateStrongPassword(16)
    setInvitePassword(generated)
    setShowInvitePassword(true)
    setInviteErrors(prev => ({ ...prev, password: undefined }))
    try {
      await navigator.clipboard.writeText(generated)
      toast.success(t('users.passwordGenerated'))
    } catch {
      toast.success(t('users.passwordGeneratedNoCopy'))
    }
  }

  const handleInvite = async () => {
    const nextErrors: { name?: string; email?: string; password?: string } = {}
    const trimmedName = inviteName.trim()
    const trimmedEmail = inviteEmail.trim()

    if (!trimmedName) nextErrors.name = t('users.validation.nameRequired')
    else if (trimmedName.length > 200) nextErrors.name = t('users.validation.nameTooLong')

    if (!trimmedEmail) nextErrors.email = t('users.validation.emailRequired')
    else if (!EMAIL_REGEX.test(trimmedEmail)) nextErrors.email = t('users.validation.emailInvalid')

    if (!invitePassword) nextErrors.password = t('users.validation.passwordRequired')
    else if (!meetsPasswordPolicy(invitePassword)) nextErrors.password = t('users.validation.passwordPolicy')

    setInviteErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setIsInviting(true)
    try {
      const created = await usersTeamsService.createMember({
        name: trimmedName, email: trimmedEmail, password: invitePassword, role: inviteRole,
      })
      toast.success(settingsFill(t('users.created'), { name: created.name }))
      setInviteName(''); setInviteEmail(''); setInvitePassword(''); setShowInvitePassword(false); setInviteRole('member'); setInviteErrors({})
      setInviteOpen(false)
      await fetchMembers()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('users.createFailed'))
    } finally {
      setIsInviting(false)
    }
  }

  const openEditPermissions = (mem: MemberItem) => {
    setEditingMember(mem)
    setEditRole(mem.role)
  }

  const savePermissions = async () => {
    if (!editingMember) return
    setSavingPermissions(true)
    try {
      await usersTeamsService.setMemberRole(editingMember.id, editRole)
      toast.success(settingsFill(t('users.permissionsUpdated'), { name: editingMember.name }))
      setEditingMember(null)
      await fetchMembers()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('users.permissionsFailed'))
    } finally {
      setSavingPermissions(false)
    }
  }

  const openAddToTeam = (mem: MemberItem) => {
    setTeamDialogMember(mem)
    setTeamDialogValue(mem.team_id || 'none')
  }

  const saveTeam = async () => {
    if (!teamDialogMember) return
    await runMemberAction(
      () => usersTeamsService.setMemberTeam(teamDialogMember.id, teamDialogValue === 'none' ? null : teamDialogValue),
      t('users.teamFailed'))
    toast.success(teamDialogValue === 'none'
      ? settingsFill(t('users.teamCleared'), { name: teamDialogMember.name })
      : settingsFill(t('users.teamUpdated'), { name: teamDialogMember.name,
        team: teams.find(team => team.id === teamDialogValue)?.name ?? '' }))
    setTeamDialogMember(null)
  }

  const confirmDeactivate = async () => {
    const target = deactivateMember
    setDeactivateMember(null)
    if (!target) return
    await runMemberAction(() => usersTeamsService.setMemberStatus(target.id, 'inactive'), t('users.deactivateFailed'))
    toast.success(settingsFill(t('users.deactivatedToast'), { name: target.name }))
  }

  const reactivateMember = (mem: MemberItem) =>
    runMemberAction(async () => {
      await usersTeamsService.setMemberStatus(mem.id, 'active')
      toast.success(settingsFill(t('users.reactivatedToast'), { name: mem.name }))
    }, t('users.reactivateFailed'))

  const toggleAdmin = (mem: MemberItem) =>
    runMemberAction(() => usersTeamsService.setMemberRole(mem.id, mem.role === 'admin' ? 'member' : 'admin'),
      t('users.roleFailed'))

  const handleExportUsers = () => {
    const rows = members.map(m => ({
      id: m.id,
      name: m.name,
      email: m.email,
      role: ROLE_LABELS[m.role] || m.role,
      status: m.status,
      team: m.team_name || '',
    }))
    exportToCSV(rows, 'workspace-users.csv')
    const count = String(rows.length)
    const rowsText = rows.length === 1 ? t('users.rowOne') : t('users.rowMany')
    toast.success(settingsFill(t('users.exported'), { count, rows: rowsText }))
  }

  const handleExportView = () => handleExportUsers()

  const handleCopyView = async () => {
    const text = members.map(m =>
      [m.id, m.name, m.email, ROLE_LABELS[m.role] || m.role, m.status, m.team_name || ''].join('\t')).join('\n')
    try {
      await navigator.clipboard.writeText(text)
      toast.success(t('users.copied'))
    } catch {
      toast.error(t('users.copyFailed'))
    }
  }

  const handleTrashView = () => {
    clearAllFilters()
    setTrashOpen(false)
    toast.success(t('users.viewCleared'))
  }

  const handleCreateTeam = async () => {
    // Creating a team needs settings.teams manage; the trigger is disabled, and the handler refuses too.
    if (!permissionsLoaded || !canManageTeams) return
    const trimmedName = teamName.trim()
    if (!trimmedName) {
      setTeamErrors({ name: t('teams.validation.nameRequired') })
      return
    }
    setTeamErrors({})
    setIsCreatingTeam(true)
    try {
      await usersTeamsService.createTeam(trimmedName, teamDesc.trim() || null)
      toast.success(settingsFill(t('teams.created'), { name: trimmedName }))
      setTeamName(''); setTeamDesc(''); setTeamErrors({})
      setCreateTeamOpen(false)
      await fetchTeams()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('teams.createFailed'))
    } finally {
      setIsCreatingTeam(false)
    }
  }

  const deleteTeam = async (team: TeamItem) => {
    // Deleting a team needs settings.teams manage. Without it the server answers 403, so the row must
    // not send the request at all.
    if (!permissionsLoaded || !canManageTeams) return
    try {
      await usersTeamsService.deleteTeam(team.id)
      toast.success(settingsFill(t('teams.deleted'), { name: team.name }))
      refresh()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('teams.deleteFailed'))
    }
  }

  const totalPages = Math.max(1, Math.ceil(memberCounts.total / PAGE_SIZE))

  return (
    <div className="p-8 bg-background">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">{t('users.title')}</h1>
        <p className="text-[14px] text-muted-foreground mt-1">
          {t('users.subtitle')}
        </p>
        {permissionsLoaded && !canManageMembers && (
          <p className="mt-2 text-[13px] text-muted-foreground">
            {t('users.readOnly')}
          </p>
        )}
        {permissionsError && (
          <p role="status" className="mt-2 text-[13px] text-muted-foreground">
            {t('users.permissionsUnknown')}
          </p>
        )}
      </div>

      {/* Radix writes its own default direction on the root, so RTL has to be passed in explicitly. */}
      <Tabs defaultValue="users" dir={dir} className="space-y-6">
        <TabsList className="bg-[var(--color-hs-page-bg)] border border-border p-0.5">
          <TabsTrigger value="users" className="data-[state=active]:bg-background data-[state=active]:shadow-sm data-[state=active]:border data-[state=active]:border-border px-5">
            {t('users.tab.users')}
          </TabsTrigger>
          <TabsTrigger value="teams" className="data-[state=active]:bg-background data-[state=active]:shadow-sm data-[state=active]:border data-[state=active]:border-border px-5">
            {t('users.tab.teams')}
          </TabsTrigger>
          <TabsTrigger value="permission-sets" className="data-[state=active]:bg-background data-[state=active]:shadow-sm data-[state=active]:border data-[state=active]:border-border px-5">
            {t('users.tab.permissionSets')}
          </TabsTrigger>
        </TabsList>

        {/* ═══════════════════════════════════════════════════════════════
           USERS TAB
           ═══════════════════════════════════════════════════════════════ */}
        <TabsContent value="users">
          <div className="flex items-center gap-3 mb-4">
            <p className="text-[13px] text-muted-foreground">
              {t('users.intro')}
            </p>
            <a href="#" className="text-[var(--color-hs-blue)] text-[13px] font-bold hover:underline inline-flex items-center gap-1">
              {t('users.learnMore')} <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <div className="border border-border rounded-xs overflow-hidden">
            {/* Sub-header */}
              <div className="flex items-center justify-between p-4 pb-0">
                <div />
                <div className="flex items-center gap-3">
                  <DropdownMenu dir={dir}>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="h-8 border-border text-[12px] gap-1">
                        {t('users.actions')} <ChevronDown className="h-3 w-3" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                      <DropdownMenuItem onClick={handleExportUsers}>{t('users.exportUsers')}</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <Dialog
                    open={inviteOpen}
                    onOpenChange={(open) => {
                      setInviteOpen(open)
                      if (!open) {
                        setInviteErrors({})
                        setShowInvitePassword(false)
                      }
                    }}
                  >
                    <DialogTrigger asChild>
                      <Button
                        size="sm"
                        disabled={membersLocked}
                        className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold h-8 text-[12px] gap-1.5 px-3"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        {t('users.createUser')}
                      </Button>
                    </DialogTrigger>
                    <DialogContent dir={dir} className="sm:max-w-[420px]">
                      <DialogHeader>
                        <DialogTitle className="text-[18px] font-bold text-foreground">{t('users.createUser')}</DialogTitle>
                        <DialogDescription className="text-[13px] text-muted-foreground">
                          {t('users.createDesc')}
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-1.5">
                          <Label htmlFor="invite-name" className="text-[13px] font-bold text-foreground">
                            {t('users.name')} <span className="text-destructive">*</span>
                          </Label>
                          <Input
                            id="invite-name"
                            aria-invalid={Boolean(inviteErrors.name) || undefined}
                            value={inviteName}
                            onChange={e => {
                              setInviteName(e.target.value)
                              if (inviteErrors.name) setInviteErrors(prev => ({ ...prev, name: undefined }))
                            }}
                            placeholder={t('users.namePlaceholder')}
                            className="border-border h-10 focus-visible:ring-primary"
                          />
                          {inviteErrors.name && (
                            <p role="alert" className="text-xs text-destructive">{inviteErrors.name}</p>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="invite-email" className="text-[13px] font-bold text-foreground">
                            {t('users.emailAddress')} <span className="text-destructive">*</span>
                          </Label>
                          <Input
                            id="invite-email"
                            type="email"
                            aria-invalid={Boolean(inviteErrors.email) || undefined}
                            value={inviteEmail}
                            onChange={e => {
                              setInviteEmail(e.target.value)
                              if (inviteErrors.email) setInviteErrors(prev => ({ ...prev, email: undefined }))
                            }}
                            placeholder={t('users.emailAddress')}
                            dir="ltr"
                            className="border-border h-10 focus-visible:ring-primary"
                          />
                          {inviteErrors.email && (
                            <p role="alert" className="text-xs text-destructive">{inviteErrors.email}</p>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <Label htmlFor="invite-password" className="text-[13px] font-bold text-foreground">
                              {t('users.password')} <span className="text-destructive">*</span>
                            </Label>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={handleGenerateInvitePassword}
                              className="h-6 px-2 text-[11px] text-primary gap-1"
                            >
                              <KeyRound className="h-3 w-3" />
                              {t('users.generatePassword')}
                            </Button>
                          </div>
                          <div className="relative">
                            <Input
                              id="invite-password"
                              type={showInvitePassword ? 'text' : 'password'}
                              aria-invalid={Boolean(inviteErrors.password) || undefined}
                              value={invitePassword}
                              onChange={e => {
                                setInvitePassword(e.target.value)
                                if (inviteErrors.password) setInviteErrors(prev => ({ ...prev, password: undefined }))
                              }}
                              placeholder={t('users.passwordPlaceholder')}
                              dir="ltr"
                              className="border-border h-10 pe-9 focus-visible:ring-primary"
                            />
                            <button
                              type="button"
                              onClick={() => setShowInvitePassword(v => !v)}
                              className="absolute end-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                              aria-label={showInvitePassword ? 'Hide password' : 'Show password'}
                            >
                              {showInvitePassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                          {inviteErrors.password ? (
                            <p role="alert" className="text-xs text-destructive">{inviteErrors.password}</p>
                          ) : (
                            <p className="text-[11px] text-muted-foreground">{t('users.passwordHint')}</p>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-[13px] font-bold text-foreground">{t('users.role')}</Label>
                          <Select value={inviteRole} onValueChange={setInviteRole} dir={dir}>
                            <SelectTrigger className="border-border h-10 focus:ring-primary">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="admin">{t('users.role.admin')}</SelectItem>
                              <SelectItem value="member">{t('users.role.member')}</SelectItem>
                              <SelectItem value="viewer">{t('users.role.viewer')}</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => setInviteOpen(false)} className="border-border">
                          {t('common.cancel')}
                        </Button>
                        <Button
                          onClick={handleInvite}
                          disabled={isInviting}
                          className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold"
                        >
                          {isInviting ? t('users.creating') : t('users.createUser')}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
              </div>

            <div className="p-4 space-y-4">
              {/* View tabs — segmented buttons (server-side status) */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 bg-[var(--color-hs-page-bg)] border border-border rounded-xs p-0.5">
                  {([
                    { key: 'all' as const, label: t('users.view.all'), count: memberCounts.total },
                    { key: 'active' as const, label: t('users.view.active'), count: memberCounts.active },
                    { key: 'deactivated' as const, label: t('users.view.deactivated'), count: memberCounts.inactive },
                  ]).map(v => (
                    <button
                      key={v.key}
                      onClick={() => changeView(v.key)}
                      className={`px-3 py-1.5 text-[12px] font-semibold rounded-[2px] transition-all flex items-center gap-1.5 ${
                        activeView === v.key
                          ? 'bg-background text-foreground shadow-sm border border-border'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {v.label} <span className="text-muted-foreground/60">{v.count}</span>
                      {activeView === v.key && activeView !== 'all' && (
                        <X className="h-3 w-3 text-muted-foreground/60 cursor-pointer" onClick={e => { e.stopPropagation(); changeView('all') }} />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Filter bar */}
              <div className="flex items-center gap-2 flex-wrap">
                {quickFilters.map(f => {
                  const field = FILTER_FIELDS.find(x => x.value === f.field)
                  const label = field?.label || f.field
                  const display = field?.options?.find(o => o.value === f.value)?.label || f.value
                  return (
                    <Badge key={f.id} variant="outline" className="bg-background border-border text-[12px] text-foreground font-medium gap-1 h-7 rounded-xs">
                      {label}: {display}
                      <X className="h-3 w-3 cursor-pointer text-muted-foreground/60" onClick={() => removeQuickFilter(f.id)} />
                    </Badge>
                  )
                })}
                <Button variant="ghost" size="sm" className="h-7 text-[12px] text-[var(--color-hs-blue)] font-bold" onClick={clearAllFilters}>
                  {t('users.clearAll')}
                </Button>
                <Dialog open={addFilterOpen} onOpenChange={setAddFilterOpen}>
                  <DialogTrigger asChild>
                    <Button variant="ghost" size="sm" className="h-7 text-[12px] text-muted-foreground gap-1">
                      <Plus className="h-3 w-3" /> {t('users.addFilter')}
                    </Button>
                  </DialogTrigger>
                  <DialogContent dir={dir} className="sm:max-w-[420px]">
                    <DialogHeader>
                      <DialogTitle className="text-[18px] font-bold text-foreground">{t('users.addFilter')}</DialogTitle>
                      <DialogDescription className="text-[13px] text-muted-foreground">
                        {t('users.addFilterDesc')}
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <Label className="text-[13px] font-bold text-foreground">{t('users.field')}</Label>
                        <Select value={addFilterField} onValueChange={(v) => { setAddFilterField(v as FilterField); setAddFilterValue('') }} dir={dir}>
                          <SelectTrigger className="border-border h-10 focus:ring-primary">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {FILTER_FIELDS.map(f => (
                              <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-[13px] font-bold text-foreground">{t('users.value')}</Label>
                        {FILTER_FIELDS.find(f => f.value === addFilterField)?.options ? (
                          <Select value={addFilterValue} onValueChange={setAddFilterValue} dir={dir}>
                            <SelectTrigger className="border-border h-10 focus:ring-primary">
                              <SelectValue placeholder={t('users.selectValue')} />
                            </SelectTrigger>
                            <SelectContent>
                              {FILTER_FIELDS.find(f => f.value === addFilterField)!.options!.map(o => (
                                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Input
                            value={addFilterValue}
                            onChange={e => setAddFilterValue(e.target.value)}
                            placeholder={t('users.filterValue')}
                            className="border-border h-10 focus-visible:ring-primary"
                          />
                        )}
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setAddFilterOpen(false)} className="border-border">
                        {t('common.cancel')}
                      </Button>
                      <Button onClick={addQuickFilter} disabled={!addFilterValue.trim()} className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold">
                        {t('users.filter.add')}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
                <div className="flex-1" />
              </div>

              {/* Search + actions */}
              <div className="flex items-center justify-between">
                <div className="relative flex-1 max-w-[320px]">
                  <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/60" />
                  <Input
                    value={userSearch}
                    onChange={e => setUserSearch(e.target.value)}
                    placeholder={t('users.searchPlaceholder')}
                    className="ps-9 h-8 border-border text-[12px] focus-visible:ring-primary"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <DropdownMenu open={sortOpen} onOpenChange={setSortOpen} dir={dir}>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-7 text-[12px] text-muted-foreground gap-1">
                        <ArrowUpDown className="h-3 w-3" />
                        {settingsFill(t('users.sort'), {
                          field: t(SORT_KEYS[sortKey]),
                          order: t(sortDir === 'asc' ? 'users.order.asc' : 'users.order.desc'),
                        })}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {(['name', 'role', 'status'] as const).map(key => (
                        <DropdownMenuItem key={key} onClick={() => applySort(key)}>
                          {t(SORT_KEYS[key])}{sortKey === key
                            ? ` (${t(sortDir === 'asc' ? 'users.order.asc' : 'users.order.desc')})` : ''}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleCopyView}>
                    <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setTrashOpen(true)}>
                    <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                  <Dialog open={columnsOpen} onOpenChange={setColumnsOpen}>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm" className="h-7 border-border text-[12px] font-medium">
                        {t('users.editColumns')}
                      </Button>
                    </DialogTrigger>
                    <DialogContent dir={dir} className="sm:max-w-[360px]">
                      <DialogHeader>
                        <DialogTitle className="text-[18px] font-bold text-foreground">{t('users.editColumns')}</DialogTitle>
                        <DialogDescription className="text-[13px] text-muted-foreground">
                          {t('users.editColumnsDesc')}
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-2 py-4">
                        {ALL_COLUMNS.map(key => (
                          <label key={key} className="flex items-center gap-2 text-[13px] text-foreground">
                            <Checkbox checked={visibleCols[key]} onCheckedChange={() => toggleCol(key)} className="data-[state=checked]:bg-primary" />
                            {t(COLUMN_KEYS[key])}
                          </label>
                        ))}
                      </div>
                      <DialogFooter>
                        <Button onClick={() => setColumnsOpen(false)} className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold">
                          {t('users.done')}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                  <Button variant="outline" size="sm" className="h-7 border-border text-[12px] font-medium" onClick={handleExportView}>
                    {t('users.exportView')}
                  </Button>
                </div>
              </div>

              {/* Users Table — rows exactly as returned by the API */}
              <div className="border border-border rounded-xs overflow-hidden">
                <Table>
                  <TableHeader className="bg-muted/80 backdrop-blur-sm">
                    <TableRow className="border-b border-border">
                      {colVisible('checkbox') && (
                        <TableHead className="w-10 px-4 py-3">
                          <Checkbox className="data-[state=checked]:bg-primary" />
                        </TableHead>
                      )}
                      {colVisible('name') && (
                        <TableHead className="text-[11px] font-bold text-foreground uppercase tracking-wider px-4 py-3">{t('users.column.name')}</TableHead>
                      )}
                      {colVisible('email') && (
                        <TableHead className="text-[11px] font-bold text-foreground uppercase tracking-wider px-4 py-3">{t('users.column.email')}</TableHead>
                      )}
                      {colVisible('access') && (
                        <TableHead className="text-[11px] font-bold text-foreground uppercase tracking-wider px-4 py-3">{t('users.column.access')}</TableHead>
                      )}
                      {colVisible('team') && (
                        <TableHead className="text-[11px] font-bold text-foreground uppercase tracking-wider px-4 py-3">
                          {t('users.col.defaultTeam')}{' '}
                          <span className="text-muted-foreground/60 font-normal">{t('users.col.formerlyMain')}</span>
                        </TableHead>
                      )}
                      {colVisible('joined') && (
                        <TableHead className="text-[11px] font-bold text-foreground uppercase tracking-wider px-4 py-3">{t('users.column.joined')}</TableHead>
                      )}
                      {colVisible('actions') && (
                        <TableHead className="w-6 px-4 py-3"></TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {membersLoading ? (
                      <TableRow>
                        <TableCell colSpan={8} className="px-4 py-8 text-center text-[13px] text-muted-foreground">
                          {t('users.loading')}
                        </TableCell>
                      </TableRow>
                    ) : members.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="px-4 py-8 text-center text-[13px] text-muted-foreground">
                          {t('users.empty')}
                        </TableCell>
                      </TableRow>
                    ) : (
                      members.map(mem => {
                        const isInactive = mem.status === 'inactive'
                        return (
                          <TableRow key={mem.id} className={`border-b border-border last:border-b-0 hover:bg-[var(--color-hs-light-bg)] group ${isInactive ? 'opacity-50 bg-muted/40' : ''}`}>
                            {colVisible('checkbox') && (
                            <TableCell className="px-4 py-3">
                              <Checkbox className="data-[state=checked]:bg-primary" />
                            </TableCell>
                            )}
                            {colVisible('name') && (
                            <TableCell className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <div className={`w-7 h-7 rounded-full ${AVATAR_BG} flex items-center justify-center text-[var(--color-hs-card-bg)] text-[11px] font-bold flex-none`}>
                                  {getInitials(mem.name || '?')}
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="text-[13px] font-bold text-[var(--color-hs-blue)]">{mem.name || t('users.unknown')}</span>
                                  {isInactive && (
                                    <Badge variant="outline" className="text-[10px] text-muted-foreground border-border">{t('users.status.deactivated')}</Badge>
                                  )}
                                </div>
                              </div>
                            </TableCell>
                            )}
                            {colVisible('email') && (
                            <TableCell className="px-4 py-3 text-[13px] text-foreground transition-colors">{mem.email}</TableCell>
                            )}
                            {colVisible('access') && (
                            <TableCell className="px-4 py-3">
                              <span className={`text-[13px] font-bold ${mem.role === 'owner' || mem.role === 'admin' ? 'text-foreground' : 'text-muted-foreground'}`}>
                                {roleLabel(mem.role)}
                              </span>
                            </TableCell>
                            )}
                            {colVisible('team') && (
                            <TableCell className="px-4 py-3 text-[13px] text-muted-foreground">{mem.team_name || '—'}</TableCell>
                            )}
                            {colVisible('joined') && (
                            <TableCell className="px-4 py-3 text-[13px] text-muted-foreground">{formatDate(mem.joined_at)}</TableCell>
                            )}
                            {colVisible('actions') && (
                            <TableCell className="px-4 py-3">
                              <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                                {isInactive ? (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    disabled={membersLocked}
                                    className="h-7 text-[11px] text-[var(--color-hs-blue)] font-bold px-2"
                                    onClick={() => reactivateMember(mem)}
                                  >
                                    {t('users.reactivate')}
                                  </Button>
                                ) : (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    disabled={membersLocked}
                                    className="h-7 text-[11px] text-[var(--color-hs-blue)] font-bold px-2"
                                    onClick={() => openEditPermissions(mem)}
                                  >
                                    {t('users.editPermissions')}
                                  </Button>
                                )}
                                <DropdownMenu dir={dir}>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-7 w-7" disabled={membersLocked}>
                                      <MoreHorizontal className="h-4 w-4 text-muted-foreground" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end" className="w-56">
                                    <DropdownMenuLabel className="text-[11px] text-muted-foreground font-bold uppercase tracking-wider">
                                      {mem.name || t('users.unknown')}
                                    </DropdownMenuLabel>
                                    <DropdownMenuSeparator />
                                    {!isInactive && mem.role !== 'owner' && (
                                      <DropdownMenuItem onClick={() => toggleAdmin(mem)}>
                                        {mem.role === 'admin' ? t('users.removeAdmin') : t('users.makeAdmin')}
                                      </DropdownMenuItem>
                                    )}
                                    {!isInactive && (
                                      <>
                                        <DropdownMenuItem onClick={() => openEditPermissions(mem)}>
                                          {t('users.managePermissions')}
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => openAddToTeam(mem)}>
                                          {t('users.addToTeam')}
                                        </DropdownMenuItem>
                                        {/* The API has no email provider, so this can only answer 400 email_provider_unconfigured.
                                            Stated here instead of offering a send that cannot happen. */}
                                        <DropdownMenuItem disabled className="flex-col items-start">
                                          <span>{t('users.resetPassword')}</span>
                                          <span className="text-[11px] font-normal text-muted-foreground/60">
                                            {t('users.resetPasswordHint')}
                                          </span>
                                        </DropdownMenuItem>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                          className="text-destructive focus:text-destructive flex-col items-start"
                                          onClick={() => setDeactivateMember(mem)}
                                        >
                                          <span>{t('users.deactivate')}</span>
                                          <span className="text-[11px] font-normal text-muted-foreground/60">
                                            {t('users.deactivateHint')}
                                          </span>
                                        </DropdownMenuItem>
                                      </>
                                    )}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </TableCell>
                            )}
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Pager — server pages */}
              {totalPages > 1 && (
                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button variant="outline" size="sm" className="h-7 border-border text-[12px] gap-1" disabled={page === 0} onClick={() => setPage(p => p - 1)}>
                    <ChevronLeft className="h-3 w-3 rtl:rotate-180" /> {t('users.previous')}
                  </Button>
                  <span className="text-[12px] text-muted-foreground">{settingsFill(t('users.page'), { page: String(page + 1), total: String(totalPages) })}</span>
                  <Button variant="outline" size="sm" className="h-7 border-border text-[12px] gap-1" disabled={page + 1 >= totalPages} onClick={() => setPage(p => p + 1)}>
                    {t('users.next')} <ChevronRight className="h-3 w-3 rtl:rotate-180" />
                  </Button>
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        {/* ═══════════════════════════════════════════════════════════════
           TEAMS TAB
           ═══════════════════════════════════════════════════════════════ */}
        <TabsContent value="teams" className="space-y-6">
          <div className="flex items-center justify-between">
            <p className="text-[14px] text-muted-foreground">
              {t('teams.intro')}
            </p>
            <Dialog
              open={createTeamOpen}
              onOpenChange={(open) => {
                setCreateTeamOpen(open)
                if (!open) setTeamErrors({})
              }}
            >
              <DialogTrigger asChild>
                <Button className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold gap-2" disabled={!permissionsLoaded || !canManageTeams}>
                  <Plus className="h-4 w-4" />
                  {t('teams.create')}
                </Button>
              </DialogTrigger>
              <DialogContent dir={dir} className="sm:max-w-[420px]">
                <DialogHeader>
                  <DialogTitle className="text-[18px] font-bold text-foreground">{t('teams.create')}</DialogTitle>
                  <DialogDescription className="text-[13px] text-muted-foreground">
                    {t('teams.createDesc')}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="team-name" className="text-[13px] font-bold text-foreground">
                      {t('teams.name')} <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="team-name"
                      aria-invalid={Boolean(teamErrors.name) || undefined}
                      value={teamName}
                      onChange={e => {
                        setTeamName(e.target.value)
                        if (teamErrors.name) setTeamErrors({})
                      }}
                      placeholder={t('teams.namePlaceholder')}
                      className="border-border h-10 focus-visible:ring-primary"
                    />
                    {teamErrors.name && (
                      <p role="alert" className="text-xs text-destructive">{teamErrors.name}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="team-desc" className="text-[13px] font-bold text-foreground">{t('teams.description')}</Label>
                    <Input
                      id="team-desc"
                      value={teamDesc}
                      onChange={e => setTeamDesc(e.target.value)}
                      placeholder={t('teams.descriptionPlaceholder')}
                      className="border-border h-10 focus-visible:ring-primary"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setCreateTeamOpen(false)} className="border-border">
                    {t('common.cancel')}
                  </Button>
                  <Button
                    onClick={handleCreateTeam}
                    disabled={isCreatingTeam}
                    className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold"
                  >
                    {isCreatingTeam ? t('teams.creating') : t('teams.create')}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          {teamsLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : teams.length === 0 ? (
            <div className="bg-background border border-border rounded-lg p-12 text-center">
              <Users className="h-10 w-10 text-[var(--color-hs-border)] mx-auto mb-3" />
              <p className="text-[15px] font-bold text-foreground">{t('teams.emptyTitle')}</p>
              <p className="text-[13px] text-muted-foreground mt-1">
                {t('teams.emptyDesc')}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {teams.map(team => (
                <div key={team.id} className="bg-background border border-border rounded-xs p-4 flex items-center justify-between hover:bg-[var(--color-hs-light-bg)]">
                  <div>
                    <p className="text-[14px] font-bold text-foreground">{team.name}</p>
                    {team.description && <p className="text-[12px] text-muted-foreground mt-0.5">{team.description}</p>}
                    <p className="text-[11px] text-muted-foreground mt-0.5">{settingsFill(
                      t(team.member_count === 1 ? 'teams.memberCount' : 'teams.memberCountMany'),
                      { count: String(team.member_count) })}</p>
                  </div>
                  <Button variant="ghost" size="icon" className="h-7 w-7" title={t('teams.delete')} disabled={!permissionsLoaded || !canManageTeams} onClick={() => deleteTeam(team)}>
                    <Trash2 className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ═══════════════════════════════════════════════════════════════
           PERMISSION SETS TAB
           ═══════════════════════════════════════════════════════════════ */}
        <TabsContent value="permission-sets">
          <PermissionSetsTab />
        </TabsContent>

      </Tabs>

      {/* Edit / Manage permissions dialog */}
      <Dialog open={!!editingMember} onOpenChange={(open) => { if (!open) setEditingMember(null) }}>
        <DialogContent dir={dir} className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="text-[18px] font-bold text-foreground">
              {editingMember
                ? settingsFill(t('users.permissionsTitle'), { name: editingMember.name })
                : t('users.permissionsTitlePlain')}
            </DialogTitle>
            <DialogDescription className="text-[13px] text-muted-foreground">
              {t('users.permissionsDesc')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-[13px] font-bold text-foreground">{t('users.role')}</Label>
              <Select value={editRole} onValueChange={setEditRole} dir={dir}>
                <SelectTrigger className="border-border h-10 focus:ring-primary">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">{t('users.role.admin')}</SelectItem>
                  <SelectItem value="member">{t('users.role.member')}</SelectItem>
                  <SelectItem value="viewer">{t('users.role.viewer')}</SelectItem>
                  <SelectItem value="owner">{t('users.role.owner')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-[13px] font-bold text-foreground">{t('users.status')}</Label>
              <p className="text-[13px] text-muted-foreground">
                {editingMember?.status === 'inactive' ? t('users.status.deactivated') : t('users.status.active')}
              </p>
            </div>
            <div className="space-y-2">
              <Label className="text-[13px] font-bold text-foreground">{t('users.field.team')}</Label>
              <p className="text-[13px] text-muted-foreground">
                {editingMember?.team_name || '—'}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingMember(null)} className="border-border">
              {t('common.cancel')}
            </Button>
            <Button onClick={savePermissions} disabled={savingPermissions} className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold">
              {savingPermissions ? t('users.savingPermissions') : t('users.savePermissions')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add to team dialog */}
      <Dialog open={!!teamDialogMember} onOpenChange={(open) => { if (!open) setTeamDialogMember(null) }}>
        <DialogContent dir={dir} className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="text-[18px] font-bold text-foreground">
              {teamDialogMember
                ? settingsFill(t('users.addToTeamTitle'), { name: teamDialogMember.name })
                : t('users.addToTeamTitlePlain')}
            </DialogTitle>
            <DialogDescription className="text-[13px] text-muted-foreground">
              {t('users.addToTeamDesc')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-4">
            <Label className="text-[13px] font-bold text-foreground">{t('users.field.team')}</Label>
            <Select value={teamDialogValue} onValueChange={setTeamDialogValue} dir={dir}>
              <SelectTrigger className="border-border h-10 focus:ring-primary">
                <SelectValue placeholder={t('users.selectTeam')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t('users.noTeam')}</SelectItem>
                {teams.map(team => (
                  <SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTeamDialogMember(null)} className="border-border">
              {t('common.cancel')}
            </Button>
            <Button onClick={saveTeam} className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold">
              {t('users.done')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Deactivate user confirmation */}
      <AlertDialog open={!!deactivateMember} onOpenChange={(open) => { if (!open) setDeactivateMember(null) }}>
        <AlertDialogContent dir={dir}>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('users.deactivateTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {settingsFill(t('users.deactivateBody'), { name: deactivateMember?.name ?? '' })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeactivateMember(null)}>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeactivate}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {t('users.deactivate')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Clear custom view confirmation */}
      <AlertDialog open={trashOpen} onOpenChange={setTrashOpen}>
        <AlertDialogContent dir={dir}>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('users.clearViewTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('users.clearViewBody')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setTrashOpen(false)}>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleTrashView}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {t('users.clearView')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
