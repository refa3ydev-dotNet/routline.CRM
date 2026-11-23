'use client'

import { ar } from 'date-fns/locale';
import { propertyObjectLabel } from '@/components/properties/property-labels';
import { settingsFill } from '@/lib/settings-i18n';
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider";
import React, { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/use-auth'
import { api } from '@/lib/api'
import { logAudit } from '@/lib/audit'
import { resolveProfileId } from '@/lib/utils/resolveProfileId'
import { toast } from 'sonner'
import { format, addDays } from 'date-fns'
import {
  Download,
  Upload,
  Info,
  ChevronDown,
  RefreshCw,
  Shield,
  Trash2,
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
} from 'lucide-react'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { DatePicker } from '@/components/shared/date-picker'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from '@/components/ui/sheet'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Avatar as CrmAvatar } from '@/components/crm/Avatar'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { Badge } from '@/components/ui/badge'

// ─── Types ───────────────────────────────────────────────
type Profile = {
  id: string
  user_id: string
  first_name: string | null
  last_name: string | null
  avatar_url: string | null
}

type Backup = {
  id: string
  workspace_id: string
  type: string
  status: string
  backup_date: string
  expires_on: string | null
  size: string | null
  created_by: string | null
  download_url: string | null
  created_at: string
  creatorProfile?: Profile | null
}

type RestoreHistory = {
  id: string
  workspace_id: string
  restore_type: string
  status: string
  source: string | null
  objects: string[] | null
  changed_by: string | null
  start_date: string | null
  end_date: string | null
  requested_by: string | null
  created_at: string
  requesterProfile?: Profile | null
}

type BackupSchedule = {
  id: string
  workspace_id: string
  is_enabled: boolean
  frequency: string
  day_of_week: string
  updated_at: string
}

const DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const RESTORE_OBJECTS = ['Calls', 'Companies', 'Contacts', 'Deals', 'Lead', 'Marketing events', 'Orders', 'Products', 'Tasks', 'Tickets']

const STATUS_COLORS: Record<string, string> = {
  processing: 'bg-status-warning',
  ready: 'bg-status-success',
  failed: 'bg-destructive',
}

// ─── Helpers ─────────────────────────────────────────────
function formatDate(dateStr: string) {
  return format(new Date(dateStr), 'MMM d, yyyy')
}

function formatDateTime(dateStr: string) {
  return format(new Date(dateStr), 'MMM d, yyyy h:mm a')
}

function getInitials(name: string) {
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
}

// ─── Page ────────────────────────────────────────────────
export default function BackupRestorePage() {
  const { dir, t } = useSettingsLanguage();

  const { workspaceId, user } = useAuth()

  const dayLabels: Record<string, string> = {
    "Sunday": t("backup.day.Sunday"),
    "Monday": t("backup.day.Monday"),
    "Tuesday": t("backup.day.Tuesday"),
    "Wednesday": t("backup.day.Wednesday"),
    "Thursday": t("backup.day.Thursday"),
    "Friday": t("backup.day.Friday"),
    "Saturday": t("backup.day.Saturday"),
  };
  const statusLabels: Record<string, string> = { processing: t("backup.processing"), ready: t("backup.ready"), failed: t("backup.failed") };

  // Backup state
  const [backups, setBackups] = useState<Backup[]>([])
  const [schedule, setSchedule] = useState<BackupSchedule | null>(null)
  const [scheduleEnabled, setScheduleEnabled] = useState(false)
  const [scheduleFrequency, setScheduleFrequency] = useState('weekly')
  const [scheduleDay, setScheduleDay] = useState('Monday')
  const [scheduleSheetOpen, setScheduleSheetOpen] = useState(false)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [backupFilterType, setBackupFilterType] = useState('all')
  const [backupFilterStatus, setBackupFilterStatus] = useState('all')
  const [backupFilterUser, setBackupFilterUser] = useState('all')

  // Restore state
  const [restoreHistory, setRestoreHistory] = useState<RestoreHistory[]>([])
  const [restoreSheetOpen, setRestoreSheetOpen] = useState(false)
  const [restoreSheetType, setRestoreSheetType] = useState<'crm' | 'deleted'>('crm')
  const [restoreSource, setRestoreSource] = useState('')
  const [restoreObjects, setRestoreObjects] = useState<string[]>([])
  const [restoreChangedBy, setRestoreChangedBy] = useState('')
  const [restoreStartDate, setRestoreStartDate] = useState('')
  const [restoreStartTime, setRestoreStartTime] = useState('12:00')
  const [restoreEndDate, setRestoreEndDate] = useState('')
  const [restoreEndTime, setRestoreEndTime] = useState('12:00')
  const [showEndDate, setShowEndDate] = useState(false)
  const [restoreFilterType, setRestoreFilterType] = useState('all')
  const [restoreFilterStatus, setRestoreFilterStatus] = useState('all')
  const [restoreFilterDate, setRestoreFilterDate] = useState('all')
  const [restoreFilterUser, setRestoreFilterUser] = useState('all')
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false)
  const [restorePage, setRestorePage] = useState(1)
  const RESTORE_PAGE_SIZE = 10

  // Workspace members
  const [workspaceMembers, setWorkspaceMembers] = useState<{ id: string; name: string; email: string }[]>([])

  // Creator options for filters
  const [creatorOptions, setCreatorOptions] = useState<Profile[]>([])

  // Objects multi-select
  const [objectsSearch, setObjectsSearch] = useState('')
  const [objectsDropdownOpen, setObjectsDropdownOpen] = useState(false)

  const userId = user?.id || ''

  const canCreateBackup = () => {
    if (backups.length === 0) return true
    const lastBackup = backups[0]
    const lastDate = new Date(lastBackup.created_at)
    const now = new Date()
    const diffHours = (now.getTime() - lastDate.getTime()) / (1000 * 60 * 60)
    return diffHours >= 24
  }

  const getNextBackupTime = () => {
    if (backups.length === 0) return ''
    const lastDate = new Date(backups[0].created_at)
    return format(addDays(lastDate, 1), 'MMM d, yyyy h:mm a') + ' GMT+3'
  }

  // ─── Click outside to close objects dropdown ──────────
  useEffect(() => {
    function handleClickOutside() {
      setObjectsDropdownOpen(false)
    }
    if (objectsDropdownOpen) {
      document.addEventListener('click', handleClickOutside)
      return () => document.removeEventListener('click', handleClickOutside)
    }
  }, [objectsDropdownOpen])

  // ─── Fetch data ──────────────────────────────────────
  useEffect(() => {
    if (!workspaceId) return
    fetchBackups()
    fetchSchedule()
    fetchRestoreHistory()
    fetchWorkspaceMembers()
  }, [workspaceId])

  async function resolveProfiles(ids: (string | null)[]): Promise<Map<string, Profile>> {
    const uniqueIds = [...new Set(ids.filter(Boolean))] as string[]
    if (uniqueIds.length === 0) return new Map()
    const { data: profiles } = await api.get<{ data: { id: string; user_id: string; first_name: string; last_name: string; avatar_url: string }[]; meta: any }>('/profiles', {
      ids: uniqueIds.join(','),
    })
    const map = new Map<string, Profile>()
    profiles?.data?.forEach(p => {
      map.set(p.id, p as Profile)
      if (p.user_id) map.set(p.user_id, p as Profile)
    })
    return map
  }

  async function fetchBackups() {
    const { data } = await api.get<Backup[]>('/settings/backups', { workspace_id: workspaceId })

    if (data && data.length > 0) {
      const profileMap = await resolveProfiles(data.map(b => b.created_by))
      const enriched = data.map(b => ({
        ...b,
        creatorProfile: b.created_by ? profileMap.get(b.created_by) ?? null : null
      })) as Backup[]
      const profiles = [...new Map(enriched.filter(b => b.creatorProfile).map(b => [b.created_by, b.creatorProfile])).values()].filter((p): p is Profile => !!p)
      setCreatorOptions(profiles)
      setBackups(enriched)
    } else {
      setBackups([])
    }
  }

  async function fetchSchedule() {
    const { data } = await api.get<BackupSchedule>('/settings/backup-schedule', { workspace_id: workspaceId })
    if (data) {
      setSchedule(data)
      setScheduleEnabled(data.is_enabled)
      setScheduleFrequency(data.frequency)
      setScheduleDay(data.day_of_week)
    }
  }

  async function fetchRestoreHistory() {
    const { data } = await api.get<RestoreHistory[]>('/settings/restore-history', { workspace_id: workspaceId })

    if (data && data.length > 0) {
      const profileMap = await resolveProfiles(data.map(r => r.requested_by))
      const enriched = data.map(r => ({
        ...r,
        requesterProfile: r.requested_by ? profileMap.get(r.requested_by) ?? null : null
      })) as RestoreHistory[]
      setRestoreHistory(enriched)
    } else {
      setRestoreHistory([])
    }
  }

  async function fetchWorkspaceMembers() {
    try {
      const { data } = await api.get<{ members: any[] }>('/workspace/members')
      if (data?.members) {
        setWorkspaceMembers(data.members.map((m: any) => ({
          id: m.id,
          name: m.label || [m.first_name, m.last_name].filter(Boolean).join(' ') || m.email,
          email: m.email,
        })))
      }
    } catch {
      // fallback: leave empty
    }
  }

  // ─── Backup actions ──────────────────────────────────
  async function handleCreateBackup() {
    const expiresOn = addDays(new Date(), 14).toISOString()
    const resolvedUserId = await resolveProfileId(userId) ?? userId
    const { error } = await api.post('/settings/backups', {
      workspace_id: workspaceId,
      type: 'manual',
      status: 'processing',
      backup_date: new Date().toISOString(),
      expires_on: expiresOn,
      created_by: resolvedUserId,
    })
    if (error) {
      toast.error(t("backup.createFailed"))
      return
    }

    if (workspaceId) {
      logAudit({
        client: null,
        workspace_id: workspaceId,
        action: 'Create',
        category: 'Backup',
        subcategory: 'Backup Created',
        source: 'web',
        modifiedBy: user ? {
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          avatarUrl: user.avatarUrl,
        } : undefined,
      })
    }

    toast.success(t("backup.started"))
    setCreateDialogOpen(false)
    fetchBackups()
  }

  async function handleSaveSchedule() {
    const { error } = await api.patch('/settings/backup-schedule', {
      workspace_id: workspaceId,
      is_enabled: scheduleEnabled,
      frequency: scheduleFrequency,
      day_of_week: scheduleDay,
    })
    if (error) {
      toast.error(t("backup.scheduleFailed"))
      return
    }
    toast.success(t("backup.scheduleSaved"))
    setScheduleSheetOpen(false)
    fetchSchedule()
  }

  // ─── Restore actions ─────────────────────────────────
  function openRestoreSheet(type: 'crm' | 'deleted') {
    setRestoreSheetType(type)
    setRestoreSource('')
    setRestoreObjects([])
    setRestoreChangedBy('')
    setRestoreStartDate('')
    setRestoreStartTime('none')
    setRestoreEndDate('')
    setRestoreEndTime('none')
    setShowEndDate(false)
    setRestoreSheetOpen(true)
  }

  async function handlePrepareRestore() {
    const startTime = restoreStartTime === 'none' ? restoreStartDate : `${restoreStartDate}T${restoreStartTime}:00`
    const endTime = showEndDate && restoreEndDate
      ? (restoreEndTime === 'none' ? restoreEndDate : `${restoreEndDate}T${restoreEndTime}:00`)
      : null

    const resolvedUserId = await resolveProfileId(userId) ?? userId
    const { error } = await api.post('/settings/restore-history', {
      workspace_id: workspaceId,
      restore_type: restoreSheetType === 'crm' ? 'crm_changes' : 'deleted_records',
      status: 'processing',
      source: restoreSheetType === 'crm' ? restoreSource : null,
      objects: restoreSheetType === 'deleted' ? restoreObjects : null,
      changed_by: restoreSheetType === 'deleted' ? restoreChangedBy : null,
      start_date: startTime,
      end_date: endTime,
      requested_by: resolvedUserId,
    })
    if (error) {
      toast.error(t("backup.restoreFailed"))
      return
    }
    toast.success(t("backup.restoreStarted"))
    setRestoreSheetOpen(false)
    fetchRestoreHistory()
  }

  const canPrepareRestore = restoreSheetType === 'crm'
    ? !!restoreSource
    : restoreObjects.length > 0 && !!restoreStartDate

  // ─── Filtered data ──────────────────────────────────
  const filteredBackups = backups.filter(b => {
    if (backupFilterType !== 'all' && b.type !== backupFilterType) return false
    if (backupFilterStatus !== 'all' && b.status !== backupFilterStatus) return false
    if (backupFilterUser !== 'all') {
      const match = creatorOptions.find(p => p.user_id === backupFilterUser || p.id === backupFilterUser)
      if (!match || (b.created_by !== match.id && b.created_by !== match.user_id)) return false
    }
    return true
  })

  const filteredRestores = restoreHistory.filter(r => {
    if (restoreFilterType !== 'all' && r.restore_type !== restoreFilterType) return false
    if (restoreFilterStatus !== 'all' && r.status !== restoreFilterStatus) return false
    if (restoreFilterUser !== 'all') {
      const match = creatorOptions.find(p => p.user_id === restoreFilterUser || p.id === restoreFilterUser)
      if (!match || (r.requested_by !== match.id && r.requested_by !== match.user_id)) return false
    }
    return true
  })

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">{t("sidebar.backupRestore")}</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {t("backup.subtitle")}
        </p>
      </div>

      <Tabs dir={dir} defaultValue="backup" className="space-y-6">
        <TabsList>
          <TabsTrigger value="backup">{t("backup.tab.backup")}</TabsTrigger>
          <TabsTrigger value="restore">{t("props.restore")}</TabsTrigger>
        </TabsList>

        {/* ═══════════════ TAB: BACKUP ═══════════════ */}
        <TabsContent value="backup" className="space-y-6">
          {/* Schedule card */}
          <div className="border rounded-lg p-4 flex items-start justify-between">
            <div className="space-y-1">
              <h3 className="font-semibold text-sm text-foreground">{t("backup.schedule")}</h3>
              <p className="text-xs text-muted-foreground max-w-xl">
                {t("backup.scheduleHint")}
              </p>
            </div>
            <Switch
              checked={scheduleEnabled}
              onCheckedChange={(checked) => {
                setScheduleEnabled(checked)
                if (checked) setScheduleSheetOpen(true)
              }}
            />
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <Select dir={dir} value={backupFilterType} onValueChange={setBackupFilterType}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder={t("backup.typeCapital")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("backup.allTypes")}</SelectItem>
                <SelectItem value="manual">{t("backup.manual")}</SelectItem>
                <SelectItem value="automated">{t("backup.automated")}</SelectItem>
              </SelectContent>
            </Select>

            <Select dir={dir} value={backupFilterStatus} onValueChange={setBackupFilterStatus}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder={t("currency.col.status")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("backup.allStatuses")}</SelectItem>
                <SelectItem value="processing">{t("backup.processing")}</SelectItem>
                <SelectItem value="ready">{t("backup.ready")}</SelectItem>
                <SelectItem value="failed">{t("backup.failed")}</SelectItem>
              </SelectContent>
            </Select>

            <Select dir={dir} value={backupFilterUser} onValueChange={setBackupFilterUser}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder={t("props.createdBy")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("props.allUsers")}</SelectItem>
                {creatorOptions.map(p => (
                  <SelectItem key={p.id} value={p.user_id}>
                    {[p.first_name, p.last_name].filter(Boolean).join(' ') || t("audit.unknown")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex-1" />

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div>
                    <Button
                      onClick={() => setCreateDialogOpen(true)}
                      disabled={!canCreateBackup()}
                    >
                      {t("backup.createManual")}
                    </Button>
                  </div>
                </TooltipTrigger>
                {!canCreateBackup() && (
                  <TooltipContent dir={dir}>
                    <p>{t("backup.createLimit")} {getNextBackupTime()}</p>
                  </TooltipContent>
                )}
              </Tooltip>
            </TooltipProvider>
          </div>

          {/* Backups table */}
          <div className="border rounded-md overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("backup.type")}</TableHead>
                  <TableHead>{t("currency.col.status")}</TableHead>
                  <TableHead>{t("backup.date")}</TableHead>
                  <TableHead>{t("backup.expires")}</TableHead>
                  <TableHead>{t("backup.size")}</TableHead>
                  <TableHead>{t("props.createdBy")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBackups.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      {t("backup.empty")}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredBackups.map(backup => (
                    <TableRow key={backup.id}>
                      <TableCell>
                        <Badge variant={backup.type === 'manual' ? 'secondary' : 'outline'}>
                          {backup.type === 'manual' ? t("backup.manual") : t("backup.automated")}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${STATUS_COLORS[backup.status]}`} />
                          <span className="capitalize">{statusLabels[backup.status] || backup.status}</span>
                        </div>
                      </TableCell>
                      <TableCell>{formatDate(backup.backup_date)}</TableCell>
                      <TableCell>{backup.expires_on ? formatDate(backup.expires_on) : '-'}</TableCell>
                      <TableCell>{backup.size || '-'}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <CrmAvatar
                            firstName={backup.creatorProfile?.first_name}
                            lastName={backup.creatorProfile?.last_name}
                            avatarUrl={backup.creatorProfile?.avatar_url}
                            size="sm"
                          />
                          <span className="text-sm">
                            {backup.creatorProfile
                              ? [backup.creatorProfile.first_name, backup.creatorProfile.last_name].filter(Boolean).join(' ') || t("audit.unknown")
                              : t("audit.unknown")}
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* ═══════════════ TAB: RESTORE ═══════════════ */}
        <TabsContent value="restore" className="space-y-6">
          {/* Restore cards */}
          <div>
            <h2 className="font-semibold mb-1 text-foreground">{t("backup.prepareRestore")}</h2>
            <p className="text-sm text-muted-foreground mb-4">
              {t("backup.prepareRestoreHint")}
            </p>

            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={() => openRestoreSheet('crm')}
                className="border rounded-lg p-5 text-start hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <RefreshCw className="w-5 h-5 text-primary" />
                  </div>
                  <h3 className="font-semibold text-sm text-foreground">{t("backup.restoreCrm")}</h3>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("backup.restoreCrmHint")}
                </p>
              </button>

              <button
                onClick={() => openRestoreSheet('deleted')}
                className="border rounded-lg p-5 text-start hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-lg bg-destructive/10 flex items-center justify-center">
                    <Trash2 className="w-5 h-5 text-destructive" />
                  </div>
                  <h3 className="font-semibold text-sm text-foreground">{t("backup.restoreDeleted")}</h3>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("backup.restoreDeletedHint")}
                </p>
              </button>
            </div>
          </div>

          {/* Restore history */}
          <div>
            <h2 className="font-semibold mb-4 text-foreground">{t("backup.history")}</h2>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <Select dir={dir} value={restoreFilterType} onValueChange={setRestoreFilterType}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder={t("backup.restoreType")} />
                </SelectTrigger>
                <SelectContent className="z-[200]">
                  <SelectItem value="all">{t("backup.allTypes")}</SelectItem>
                  <SelectItem value="crm_changes">{t("backup.crmChanges")}</SelectItem>
                  <SelectItem value="deleted_records">{t("backup.deletedRecords")}</SelectItem>
                </SelectContent>
              </Select>

              <Select dir={dir} value={restoreFilterStatus} onValueChange={setRestoreFilterStatus}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder={t("currency.col.status")} />
                </SelectTrigger>
                <SelectContent className="z-[200]">
                  <SelectItem value="all">{t("backup.allStatuses")}</SelectItem>
                  <SelectItem value="processing">{t("backup.processing")}</SelectItem>
                  <SelectItem value="ready">{t("backup.ready")}</SelectItem>
                  <SelectItem value="failed">{t("backup.failed")}</SelectItem>
                </SelectContent>
              </Select>

              <Select dir={dir} value={restoreFilterDate} onValueChange={setRestoreFilterDate}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder={t("currency.historyDate")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("backup.allDates")}</SelectItem>
                </SelectContent>
              </Select>

              <Select dir={dir} value={restoreFilterUser} onValueChange={setRestoreFilterUser}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder={t("backup.requestedBy")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("props.allUsers")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Restore table */}
            <div className="border rounded-md overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("backup.restoreId")}</TableHead>
                    <TableHead>{t("backup.restoreTypeCapital")}</TableHead>
                    <TableHead>{t("currency.col.status")}</TableHead>
                    <TableHead>{t("currency.historyDate")}</TableHead>
                    <TableHead>{t("backup.requestedByCapital")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRestores.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-12">
                        <div className="flex flex-col items-center gap-2 text-muted-foreground">
                          <Shield className="w-10 h-10 opacity-30" />
                          <p className="font-medium">{t("backup.restoresEmpty")}</p>
                          <p className="text-xs">{t("backup.restoresEmptyHint")}</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredRestores
                      .slice((restorePage - 1) * RESTORE_PAGE_SIZE, restorePage * RESTORE_PAGE_SIZE)
                      .map(restore => (
                      <TableRow key={restore.id}>
                        <TableCell className="font-mono text-xs">{restore.id.slice(0, 8)}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {restore.restore_type === 'crm_changes' ? t("backup.crmChanges") : t("backup.deletedRecords")}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full ${STATUS_COLORS[restore.status]}`} />
                            <span className="capitalize">{statusLabels[restore.status] || restore.status}</span>
                          </div>
                        </TableCell>
                        <TableCell>{formatDateTime(restore.created_at)}</TableCell>
                        <TableCell>
                          {restore.requesterProfile
                            ? [restore.requesterProfile.first_name, restore.requesterProfile.last_name].filter(Boolean).join(' ') || t("audit.unknown")
                            : t("audit.unknown")}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-center gap-4 text-sm mt-4">
              <button
                className="text-muted-foreground hover:text-foreground disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={() => setRestorePage(p => Math.max(1, p - 1))}
                disabled={restorePage === 1}
              >
                {t("backup.previous")}
              </button>
              <span className="text-muted-foreground">{t("props.page")} {restorePage}</span>
              <button
                className="text-muted-foreground hover:text-foreground disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={() => setRestorePage(p => p + 1)}
                disabled={filteredRestores.length <= restorePage * RESTORE_PAGE_SIZE}
              >
                {t("backup.next")}
              </button>
              <span className="text-muted-foreground">{RESTORE_PAGE_SIZE} {t("backup.perPage")}</span>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* ═══════════════ SCHEDULE SHEET ═══════════════ */}
      <Sheet open={scheduleSheetOpen} onOpenChange={setScheduleSheetOpen}>
        <SheetContent closeLabel={t("props.close")} dir={dir} side={dir === "rtl" ? "left" : "right"} className="w-full! sm:w-[540px]!">
          <SheetHeader>
            <SheetTitle>{t("backup.schedule")}</SheetTitle>
          </SheetHeader>
          <div className="space-y-6 py-6 px-4">
            <div className="bg-primary/10 border border-primary/20 rounded-md p-3 text-sm text-primary dark:text-primary">
              <div className="flex gap-2">
                <Info className="w-4 h-4 mt-0.5 shrink-0" />
                <p>{t("backup.scheduleSheetHint")}</p>
              </div>
            </div>

            <div className="space-y-3">
              <Label className="text-sm font-medium">{t("backup.frequency")}</Label>
              <RadioGroup dir={dir} value={scheduleFrequency} onValueChange={setScheduleFrequency}>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="weekly" id="weekly" />
                  <Label htmlFor="weekly" className="text-sm font-normal">{t("backup.weekly")}</Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="biweekly" id="biweekly" />
                  <Label htmlFor="biweekly" className="text-sm font-normal">{t("backup.biweekly")}</Label>
                </div>
              </RadioGroup>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">{t("backup.weekday")}</Label>
              <Select dir={dir} value={scheduleDay} onValueChange={setScheduleDay}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[200]">
                  {DAYS_OF_WEEK.map(day => (
                    <SelectItem key={day} value={day}>{dayLabels[day] || day}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <SheetFooter>
            <Button variant="outline" onClick={() => setScheduleSheetOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={handleSaveSchedule}>{t("props.save")}</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* ═══════════════ CREATE BACKUP DIALOG ═══════════════ */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent closeLabel={t("props.close")} dir={dir} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("backup.createManualTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              {t("backup.manualHint")}
            </p>
            <p className="text-sm text-muted-foreground">
              {t("backup.expiryBefore")} <span className="font-semibold">{t("backup.fourteenDays")}</span> {t("backup.expiryAfter")}
            </p>
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={handleCreateBackup}>{t("backup.create")}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ═══════════════ RESTORE CRM CHANGES SHEET ═══════════════ */}
      <Sheet open={restoreSheetOpen && restoreSheetType === 'crm'} onOpenChange={(open) => { if (!open) setRestoreSheetOpen(false) }}>
        <SheetContent closeLabel={t("props.close")} dir={dir} side={dir === "rtl" ? "left" : "right"} className="w-full! sm:w-[540px]!">
          <SheetHeader>
            <SheetTitle>{t("backup.restoreCrm")}</SheetTitle>
          </SheetHeader>
          <div className="space-y-6 py-6 px-4">
            <div className="bg-primary/10 border border-primary/20 rounded-md p-3 text-sm text-primary dark:text-primary">
              <div className="flex gap-2">
                <Info className="w-4 h-4 mt-0.5 shrink-0" />
                <p>{t("backup.previewHint")}</p>
              </div>
            </div>

            <p className="text-sm text-muted-foreground">
              {t("backup.searchHint")}
            </p>

            <div className="space-y-2">
              <Label className="text-sm font-medium">{t("backup.source")}</Label>
              <Select dir={dir} value={restoreSource} onValueChange={setRestoreSource}>
                <SelectTrigger>
                  <SelectValue placeholder={t("backup.selectSource")} />
                </SelectTrigger>
                <SelectContent className="z-[200]">
                  <SelectItem value="crm_changes">{t("backup.crmChanges")}</SelectItem>
                  <SelectItem value="import">{t("backup.import")}</SelectItem>
                  <SelectItem value="workflow">{t("backup.workflow")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <SheetFooter>
            <Button variant="outline" onClick={() => setRestoreSheetOpen(false)}>{t("common.cancel")}</Button>
            <Button disabled={!canPrepareRestore} onClick={() => setRestoreConfirmOpen(true)}>{t("backup.preparePreview")}</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* ═══════════════ RESTORE DELETED RECORDS SHEET ═══════════════ */}
      <Sheet open={restoreSheetOpen && restoreSheetType === 'deleted'} onOpenChange={(open) => { if (!open) setRestoreSheetOpen(false) }}>
        <SheetContent closeLabel={t("props.close")} dir={dir} side={dir === "rtl" ? "left" : "right"} className="w-full! sm:w-[540px]!">
          <SheetHeader>
            <SheetTitle>{t("backup.restoreDeleted")}</SheetTitle>
          </SheetHeader>
          <div className="space-y-6 py-6 px-4">
            <div className="bg-primary/10 border border-primary/20 rounded-md p-3 text-sm text-primary dark:text-primary">
              <div className="flex gap-2">
                <Info className="w-4 h-4 mt-0.5 shrink-0" />
                <p>{t("backup.previewHint")}</p>
              </div>
            </div>

            <p className="text-sm text-muted-foreground">
              {t("backup.searchHint")}
            </p>

            <div className="space-y-2">
              <Label className="text-sm font-medium">{t("backup.objects")}</Label>
              <div className="relative">
                <button
                  onClick={(e) => { e.stopPropagation(); setObjectsDropdownOpen(!objectsDropdownOpen) }}
                  className="w-full border rounded-md px-3 py-2 text-sm flex justify-between items-center bg-background text-foreground border-border"
                >
                  <span className={restoreObjects.length === 0 ? 'text-muted-foreground' : ''}>
                    {restoreObjects.length === 0 ? t("backup.selectObjects") : settingsFill(t("props.selectedCount"), { count: String(restoreObjects.length) })}
                  </span>
                  <ChevronDown className="w-4 h-4" />
                </button>
                {objectsDropdownOpen && (
                  <div onClick={(e) => e.stopPropagation()} className="absolute z-50 w-full border rounded-md bg-background shadow-md mt-1">
                    <div className="p-2 border-b">
                      <input
                        autoFocus
                        placeholder={t("psets.search")}
                        value={objectsSearch}
                        onChange={e => setObjectsSearch(e.target.value)}
                        className="w-full outline-none text-sm px-3 py-1.5 border rounded-md bg-background text-foreground"
                      />
                    </div>
                    <div className="p-2 border-b">
                      <label className="flex items-center gap-2 text-sm cursor-pointer hover:bg-muted px-2 py-1 rounded">
                        <input
                          type="checkbox"
                          checked={restoreObjects.length === RESTORE_OBJECTS.length}
                          onChange={() => {
                            if (restoreObjects.length === RESTORE_OBJECTS.length) {
                              setRestoreObjects([])
                            } else {
                              setRestoreObjects([...RESTORE_OBJECTS])
                            }
                          }}
                          className="rounded"
                        />
                        {t("backup.selectAll")}
                      </label>
                    </div>
                    <div className="max-h-48 overflow-y-auto">
                      {RESTORE_OBJECTS
                        .filter(obj => propertyObjectLabel(t, obj).toLowerCase().includes(objectsSearch.toLowerCase()) || obj.toLowerCase().includes(objectsSearch.toLowerCase()))
                        .map(obj => (
                          <label
                            key={obj}
                            className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-muted cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={restoreObjects.includes(obj)}
                              onChange={() => {
                                setRestoreObjects(prev =>
                                  prev.includes(obj) ? prev.filter(o => o !== obj) : [...prev, obj]
                                )
                              }}
                              className="rounded"
                            />
                            {propertyObjectLabel(t, obj)}
                          </label>
                        ))}
                    </div>
                    <div className="p-2 border-t">
                      <button
                        onClick={() => { setRestoreObjects([]); setObjectsSearch(''); setObjectsDropdownOpen(false) }}
                        className="text-sm text-primary hover:underline w-full text-start px-2 py-1"
                      >
                        {t("backup.clearFilters")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">{t("backup.changedBy")}</Label>
              <Select dir={dir} value={restoreChangedBy} onValueChange={setRestoreChangedBy}>
                <SelectTrigger>
                  <SelectValue placeholder={t("backup.selectUser")}>
                    {restoreChangedBy && workspaceMembers.find(m => m.id === restoreChangedBy)?.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="z-[200]">
                  {workspaceMembers.map(member => (
                    <SelectItem key={member.id} value={member.id}>
                      <div className="flex flex-col -my-0.5">
                        <span className="font-medium">{member.name}</span>
                        <span className="text-[11px] text-muted-foreground leading-tight">{member.email}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">{t("props.startDateRequired")}</Label>
              <div className="flex gap-2">
                <DatePicker dir={dir} locale={dir === 'rtl' ? ar : undefined}
                  aria-label={t("props.startDate")} value={restoreStartDate}
                  onChange={setRestoreStartDate}
                  className="flex-1"
                />
                <Select dir={dir} value={restoreStartTime} onValueChange={setRestoreStartTime}>
                  <SelectTrigger className="w-[160px]">
                    <SelectValue placeholder={t("backup.optionalTime")} />
                  </SelectTrigger>
                  <SelectContent className="z-[200]">
                    <SelectItem value="none">{t("appearance.radius.none")}</SelectItem>
                    {Array.from({ length: 24 }, (_, i) => {
                      const h = i.toString().padStart(2, '0')
                      return (
                        <React.Fragment key={h}>
                          <SelectItem value={`${h}:00`}>{h}:00</SelectItem>
                          <SelectItem value={`${h}:30`}>{h}:30</SelectItem>
                        </React.Fragment>
                      )
                    })}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {!showEndDate ? (
              <button
                onClick={() => setShowEndDate(true)}
                className="text-sm text-primary hover:underline"
              >
                {t("backup.addEndDate")}
              </button>
            ) : (
              <div className="space-y-2">
                <Label className="text-sm font-medium">{t("props.endDate")}</Label>
                <div className="flex gap-2">
                  <DatePicker dir={dir} locale={dir === 'rtl' ? ar : undefined}
                    aria-label={t("props.endDate")} value={restoreEndDate}
                    onChange={setRestoreEndDate}
                    className="flex-1"
                  />
                  <Select dir={dir} value={restoreEndTime} onValueChange={setRestoreEndTime}>
                    <SelectTrigger className="w-[160px]">
                      <SelectValue placeholder={t("backup.optionalTime")} />
                    </SelectTrigger>
                    <SelectContent className="z-[200]">
                      <SelectItem value="none">{t("appearance.radius.none")}</SelectItem>
                      {Array.from({ length: 24 }, (_, i) => {
                        const h = i.toString().padStart(2, '0')
                        return (
                          <React.Fragment key={h}>
                            <SelectItem value={`${h}:00`}>{h}:00</SelectItem>
                            <SelectItem value={`${h}:30`}>{h}:30</SelectItem>
                          </React.Fragment>
                        )
                      })}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            <button
              onClick={() => {
                setRestoreObjects([])
                setRestoreChangedBy('')
                setRestoreStartDate('')
                setRestoreStartTime('none')
                setRestoreEndDate('')
                setRestoreEndTime('none')
                setShowEndDate(false)
              }}
              className="text-sm text-primary hover:underline"
            >
              {t("backup.clearFilters")}
            </button>
          </div>
          <SheetFooter>
            <Button variant="outline" onClick={() => setRestoreSheetOpen(false)}>{t("common.cancel")}</Button>
            <Button disabled={!canPrepareRestore} onClick={() => setRestoreConfirmOpen(true)}>{t("backup.preparePreview")}</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* ═══════════════ RESTORE CONFIRMATION DIALOG ═══════════════ */}
      <Dialog open={restoreConfirmOpen} onOpenChange={setRestoreConfirmOpen}>
        <DialogContent closeLabel={t("props.close")} dir={dir} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("backup.confirmRestore")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              {t("backup.confirmRestoreHint")}
            </p>
            <p className="text-sm font-medium text-foreground">
              {t("backup.irreversible")}
            </p>
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => setRestoreConfirmOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={() => { setRestoreConfirmOpen(false); handlePrepareRestore() }}>{t("backup.confirmPreview")}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
