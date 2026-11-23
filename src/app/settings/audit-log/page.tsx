"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { ExternalLink, RefreshCw, Copy, Download, ChevronDown, MoreHorizontal, Search, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { auditActivityService } from '@/services/audit-activity';
import { useRouter } from "next/navigation"
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider';
import { settingsFill, type SettingsKey } from '@/lib/settings-i18n';

interface AuditLog {
  id: string
  category: string
  subcategory: string | null
  action: string
  modified_by_name: string | null
  modified_by_email: string | null
  modified_by_avatar: string | null
  assisted_by: string | null
  source: string | null
  source_url: string | null
  date_of_change: string
}

const TABS = ['All Logs', 'Login History', 'Security Activity'] as const
type Tab = typeof TABS[number]

const CATEGORIES = ['All', 'Crm Record View', 'Login', 'Security', 'Settings', 'Deal', 'Contact', 'Company', 'Task']
const SUBCATEGORIES = ['All', 'Contact', 'Login Succeeded', 'Login Failed', 'Deal', 'Company', 'Task', 'Setting']
const ACTIONS = ['All', 'Update', 'Create', 'Delete', 'Perform', 'View', 'Export']
const MODIFIED_BY = ['All', 'Anyone', 'Me']
// No source records assistance yet, so this filter can only report an empty result. "None" was
// mapped to has_assisted_by=true and returned the opposite of its label.
const ASSISTED_BY = ['All', 'Assist Bot']
const DATE_RANGES = ['Last 7 days', 'Last 30 days', 'Last 90 days', 'Last 365 days']

// Filters travel to SQL as the server's own values, and the rows carry those same values back. The
// maps below only decide how a value is rendered; an unknown value still renders as stored.
const TAB_KEYS: Record<Tab, SettingsKey> = {
  'All Logs': 'audit.tab.all',
  'Login History': 'audit.tab.login',
  'Security Activity': 'audit.tab.security',
}

const CATEGORY_KEYS: Record<string, SettingsKey> = {
  All: 'audit.category.all',
  'Crm Record View': 'audit.category.crmRecordView',
  Login: 'audit.category.login',
  Security: 'audit.category.security',
  Settings: 'audit.category.settings',
  Deal: 'audit.category.deal',
  Contact: 'audit.category.contact',
  Company: 'audit.category.company',
  Task: 'audit.category.task',
}

const SUBCATEGORY_KEYS: Record<string, SettingsKey> = {
  All: 'audit.subcategory.all',
  Contact: 'audit.subcategory.contact',
  'Login Succeeded': 'audit.subcategory.loginSucceeded',
  'Login Failed': 'audit.subcategory.loginFailed',
  Deal: 'audit.subcategory.deal',
  Company: 'audit.subcategory.company',
  Task: 'audit.subcategory.task',
  Setting: 'audit.subcategory.setting',
}

const ACTION_KEYS: Record<string, SettingsKey> = {
  All: 'audit.action.all',
  Update: 'audit.action.update',
  Create: 'audit.action.create',
  Delete: 'audit.action.delete',
  Perform: 'audit.action.perform',
  View: 'audit.action.view',
  Export: 'audit.action.export',
}

const MODIFIED_BY_KEYS: Record<string, SettingsKey> = {
  All: 'audit.modifiedBy.all',
  Anyone: 'audit.modifiedBy.anyone',
  Me: 'audit.modifiedBy.me',
}

const ASSISTED_BY_KEYS: Record<string, SettingsKey> = {
  All: 'audit.assistedBy.all',
  'Assist Bot': 'audit.assistedBy.assistBot',
}

const DATE_RANGE_KEYS: Record<string, SettingsKey> = {
  'Last 7 days': 'audit.range.days7',
  'Last 30 days': 'audit.range.days30',
  'Last 90 days': 'audit.range.days90',
  'Last 365 days': 'audit.range.days365',
}

const AVATAR_COLORS = ['#0091AE', '#FF7A59', '#F5A623', '#7C98B6', '#2E7D32', '#D12B3C', '#6B5B9E', '#E87C3E']

function getAvatarColor(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

function getInitials(name: string | null): string {
  if (!name) return '?'
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
}

function formatDate(dateStr: string, language = 'en'): string {
  const d = new Date(dateStr)
  return d.toLocaleDateString(language === 'ar' ? 'ar-EG-u-ca-gregory-nu-latn' : 'en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  })
}

function getDateRange(dateRange: string): Date {
  const now = new Date()
  switch (dateRange) {
    case 'Last 7 days': return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    case 'Last 30 days': return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    case 'Last 90 days': return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
    case 'Last 365 days': return new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000)
    default: return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  }
}

export default function AuditLogPage() {
  const router = useRouter()
  const { workspaceId, loading: authLoading } = useAuth()
  const { t, dir, language } = useSettingsLanguage()
  // Falls back to the stored value so a category the catalogue does not know is never blanked.
  const label = (map: Record<string, SettingsKey>, value: string) => map[value] ? t(map[value]) : value

  React.useEffect(() => {
    if (!authLoading && !workspaceId) {
      router.replace("/login")
    }
  }, [authLoading, workspaceId, router])
  const [activeTab, setActiveTab] = useState<Tab>('All Logs')
  const [category, setCategory] = useState('All')
  const [subcategory, setSubcategory] = useState('All')
  const [action, setAction] = useState('All')
  const [modifiedBy, setModifiedBy] = useState('All')
  const [assistedBy, setAssistedBy] = useState('All')
  const [dateRange, setDateRange] = useState('Last 30 days')

  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(0)
  const [totalCount, setTotalCount] = useState(0)
  const PAGE_SIZE = 50

  const filterKey = `${activeTab}|${category}|${subcategory}|${action}|${modifiedBy}|${assistedBy}|${dateRange}`
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey)
  if (filterKey !== prevFilterKey) {
    setPage(0)
    setPrevFilterKey(filterKey)
  }

  const fetchLogs = useCallback(async () => {
    if (!workspaceId) return
    setLoading(true)
    try {
      // All filtering happens inside SQL: tab, category, subcategory, action, actor and date range.
      const result = await auditActivityService.list({
        tab: activeTab === 'Login History' ? 'login' : activeTab === 'Security Activity' ? 'security' : undefined,
        category: category !== 'All' ? category : undefined,
        subcategory: subcategory !== 'All' ? subcategory : undefined,
        action: action !== 'All' ? action : undefined,
        modified_by_me: modifiedBy === 'Me' || undefined,
        has_assisted_by: assistedBy === 'Assist Bot' || undefined,
        date_from: getDateRange(dateRange).toISOString(),
        page,
        page_size: PAGE_SIZE,
      })

      setLogs(result.logs)
      setTotalCount(result.total)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('audit.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [workspaceId, activeTab, category, subcategory, action, modifiedBy, assistedBy, dateRange, page, t])

  useEffect(() => {
    fetchLogs()
  }, [fetchLogs])

  const handleCopy = async () => {
    const text = JSON.stringify(logs, null, 2)
    await navigator.clipboard.writeText(text)
    toast.success(t('audit.copied'))
  }

  const handleExport = () => {
    // The CSV header stays English: it is a data file, not interface text.
    const csv = [
      ['Category', 'Subcategory', 'Action', 'Modified By', 'Date', 'Source'].join(','),
      ...logs.map(l => [
        l.category, l.subcategory || '', l.action,
        l.modified_by_name || '', formatDate(l.date_of_change), l.source || '',
      ].map(v => `"${v}"`).join(',')),
    ].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    const rows = logs.length === 1 ? t('audit.rowOne') : t('audit.rowMany')
    toast.success(settingsFill(t('audit.exported'), { count: String(logs.length), rows }))
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">{t('audit.title')}</h1>
        <p className="text-[14px] text-muted-foreground mt-1">
          {t('audit.subtitle')}
        </p>
      </div>

      {/* Segmented Tabs + Actions */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex bg-muted/50 border border-border rounded-md p-0.5">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-1.5 text-[13px] font-semibold rounded-xs transition-all ${
                activeTab === tab
                  ? 'bg-background text-foreground shadow-sm border border-border'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {t(TAB_KEYS[tab])}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={fetchLogs} className="h-8 w-8">
                  <RefreshCw className="h-4 w-4 text-muted-foreground" />
                </Button>
              </TooltipTrigger>
              <TooltipContent dir={dir}>{t('audit.refresh')}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={handleCopy} className="h-8 w-8">
                  <Copy className="h-4 w-4 text-muted-foreground" />
                </Button>
              </TooltipTrigger>
              <TooltipContent dir={dir}>{t('audit.copy')}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={handleExport} className="h-8 w-8">
                  <Download className="h-4 w-4 text-muted-foreground" />
                </Button>
              </TooltipTrigger>
              <TooltipContent dir={dir}>{t('audit.download')}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <DropdownMenu dir={dir}>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-8 text-[13px] text-muted-foreground font-semibold gap-1">
                {t('audit.more')} <ChevronDown className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              {/* No endpoint generates reports, stores saved filters or delivers alert subscriptions,
                  so these stay disabled instead of reporting success for work the server never did. */}
              <DropdownMenuItem disabled>{t('audit.generateReport')}</DropdownMenuItem>
              <DropdownMenuItem disabled>{t('audit.saveFilter')}</DropdownMenuItem>
              <DropdownMenuItem disabled>{t('audit.subscribeAlerts')}</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-[11px] font-normal leading-snug text-muted-foreground">
                {t('audit.unavailableHint')}
              </DropdownMenuLabel>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <DropdownMenu dir={dir}>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 border-border text-[12px] text-foreground gap-1">
              {t('audit.filter.category')}: {label(CATEGORY_KEYS, category)} <ChevronDown className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {CATEGORIES.map(c => (
              <DropdownMenuItem key={c} onClick={() => setCategory(c)}>{label(CATEGORY_KEYS, c)}</DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu dir={dir}>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 border-border text-[12px] text-foreground gap-1">
              {t('audit.filter.subcategory')}: {label(SUBCATEGORY_KEYS, subcategory)} <ChevronDown className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {SUBCATEGORIES.map(s => (
              <DropdownMenuItem key={s} onClick={() => setSubcategory(s)}>{label(SUBCATEGORY_KEYS, s)}</DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu dir={dir}>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 border-border text-[12px] text-foreground gap-1">
              {t('audit.filter.action')}: {label(ACTION_KEYS, action)} <ChevronDown className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {ACTIONS.map(a => (
              <DropdownMenuItem key={a} onClick={() => setAction(a)}>{label(ACTION_KEYS, a)}</DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu dir={dir}>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 border-border text-[12px] text-foreground gap-1">
              {t('audit.filter.modifiedBy')}: {label(MODIFIED_BY_KEYS, modifiedBy)} <ChevronDown className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {MODIFIED_BY.map(m => (
              <DropdownMenuItem key={m} onClick={() => setModifiedBy(m)}>{label(MODIFIED_BY_KEYS, m)}</DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu dir={dir}>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 border-border text-[12px] text-foreground gap-1">
              {t('audit.filter.assistedBy')}: {label(ASSISTED_BY_KEYS, assistedBy)} <ChevronDown className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {ASSISTED_BY.map(a => (
              <DropdownMenuItem key={a} onClick={() => setAssistedBy(a)}>{label(ASSISTED_BY_KEYS, a)}</DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu dir={dir}>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 border-border text-[12px] text-foreground gap-1">
              {t('audit.filter.date')}: {label(DATE_RANGE_KEYS, dateRange)} <ChevronDown className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {DATE_RANGES.map(d => (
              <DropdownMenuItem key={d} onClick={() => setDateRange(d)}>{label(DATE_RANGE_KEYS, d)}</DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant="outline" size="sm" className="h-8 border-border text-[12px] text-primary font-bold ms-auto">
          {t('audit.exportReport')}
        </Button>
      </div>

      {/* Table */}
      {loading ? (
        <div className="bg-background border border-border rounded-xs p-12 flex items-center justify-center">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            <span className="text-[13px]">{t('audit.loading')}</span>
          </div>
        </div>
      ) : logs.length === 0 ? (
        <div className="bg-background border border-border rounded-xs p-12 flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 bg-muted/50 rounded-full flex items-center justify-center mb-4">
            <Search className="h-6 w-6 text-border" />
          </div>
          <h3 className="text-[15px] font-bold text-foreground mb-1">{t('audit.emptyTitle')}</h3>
          <p className="text-[13px] text-muted-foreground max-w-sm">
            {t('audit.emptyDesc')}
          </p>
        </div>
      ) : (
        <div className="bg-background border border-border rounded-xs overflow-hidden">
          <Table>
            <TableHeader className="bg-muted/80 backdrop-blur-sm">
              <TableRow className="border-b border-border">
                <TableHead className="text-[11px] font-bold text-foreground uppercase tracking-wider px-4 py-3">
                  {t('audit.col.category')}
                </TableHead>
                <TableHead className="text-[11px] font-bold text-foreground uppercase tracking-wider px-4 py-3">
                  <span className="flex items-center gap-1">
                    {t('audit.col.subcategory')}
                    <TooltipProvider delayDuration={200}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="inline-flex cursor-help">
                            <svg viewBox="0 0 24 24" className="h-3 w-3 text-muted-foreground/60" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                              <circle cx="12" cy="12" r="10" />
                              <line x1="12" y1="16" x2="12" y2="12" />
                              <line x1="12" y1="8" x2="12.01" y2="8" />
                            </svg>
                          </span>
                        </TooltipTrigger>
                        <TooltipContent dir={dir} className="text-xs">{t('audit.subcategoryHint')}</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </span>
                </TableHead>
                <TableHead className="text-[11px] font-bold text-foreground uppercase tracking-wider px-4 py-3">
                  {t('audit.col.action')}
                </TableHead>
                <TableHead className="text-[11px] font-bold text-foreground uppercase tracking-wider px-4 py-3">
                  {t('audit.col.modifiedBy')}
                </TableHead>
                <TableHead className="text-[11px] font-bold text-foreground uppercase tracking-wider px-4 py-3">
                  {t('audit.col.date')}
                  <span className="text-primary ms-1">↓</span>
                </TableHead>
                <TableHead className="text-[11px] font-bold text-foreground uppercase tracking-wider px-4 py-3">
                  <span className="flex items-center gap-1">
                    {t('audit.col.source')}
                    <TooltipProvider delayDuration={200}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="inline-flex cursor-help">
                            <svg viewBox="0 0 24 24" className="h-3 w-3 text-muted-foreground/60" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                              <circle cx="12" cy="12" r="10" />
                              <line x1="12" y1="16" x2="12" y2="12" />
                              <line x1="12" y1="8" x2="12.01" y2="8" />
                            </svg>
                          </span>
                        </TooltipTrigger>
                        <TooltipContent dir={dir} className="text-xs">{t('audit.sourceHint')}</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log) => (
                <TableRow key={log.id} className="group border-b border-border last:border-b-0 hover:bg-accent">
                  <TableCell className="px-4 py-4 text-[13px] text-foreground transition-colors">
                    {label(CATEGORY_KEYS, log.category)}
                  </TableCell>
                  <TableCell className="px-4 py-4 text-[13px] text-foreground transition-colors">
                    {log.subcategory ? label(SUBCATEGORY_KEYS, log.subcategory) : '—'}
                  </TableCell>
                  <TableCell className="px-4 py-4 text-[13px] text-foreground transition-colors">
                    {label(ACTION_KEYS, log.action)}
                  </TableCell>
                  <TableCell className="px-4 py-4">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center text-primary-foreground text-[11px] font-bold flex-none"
                        style={{ backgroundColor: getAvatarColor(log.modified_by_name || log.modified_by_email || '?') }}
                      >
                        {getInitials(log.modified_by_name)}
                      </div>
                      <div>
                        <div className="text-[13px] font-bold text-primary">
                          {log.modified_by_name || t('audit.unknown')}
                        </div>
                        {log.modified_by_email && (
                          <div className="text-[11px] text-muted-foreground">{log.modified_by_email}</div>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="px-4 py-4 text-[13px] text-foreground whitespace-nowrap">
                    {formatDate(log.date_of_change, language)}
                  </TableCell>
                  <TableCell className="px-4 py-4">
                    {log.source_url ? (
                      <a
                        href={log.source_url}
                        className="text-primary text-[13px] font-bold hover:underline inline-flex items-center gap-1"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {log.source || t('audit.link')} <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-[13px] text-muted-foreground">{
                        log.category === 'Login' && log.source === 'Signed in' ? t('audit.source.signedIn')
                          : log.category === 'Security' && log.source === 'Session revoked' ? t('audit.source.sessionRevoked')
                          : log.source || '—'
                      }</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Pagination */}
      {!loading && totalCount > PAGE_SIZE && (
        <div className="flex items-center justify-between mt-4 text-[13px] text-muted-foreground">
          <span>
            {settingsFill(t('audit.showing'), {
              from: String(page * PAGE_SIZE + 1),
              to: String(Math.min((page + 1) * PAGE_SIZE, totalCount)),
              total: String(totalCount),
            })}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-[12px]"
              disabled={page === 0}
              onClick={() => setPage(p => Math.max(0, p - 1))}
            >
              {t('audit.previous')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-[12px]"
              disabled={(page + 1) * PAGE_SIZE >= totalCount}
              onClick={() => setPage(p => p + 1)}
            >
              {t('audit.next')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
