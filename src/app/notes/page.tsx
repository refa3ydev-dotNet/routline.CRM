'use client'

import * as React from 'react'
import type { SortingState } from '@tanstack/react-table'
import { Plus, StickyNote, RefreshCw, Bookmark, RotateCcw, Copy, Eye, Trash2, Edit3 } from 'lucide-react'
import { toast } from 'sonner'

import { CrmPageLayout, CrmPageHeader, CrmPageContent } from '@/components/crm/CrmPageLayout'
import { CrmTabs } from '@/components/crm/CrmTabs'
import { SummaryStatsBar, type SummaryStat } from '@/components/crm/SummaryStatsBar'
import { CrmFilterBar, type GenericActiveFilter } from '@/components/crm/CrmFilterBar'
import { CrmFilterSidebar, type SidebarFilterCategory } from '@/components/crm/CrmFilterSidebar'
import { CrmDataTable } from '@/components/crm/CrmDataTable'
import { CrmColumnEditor, type ColumnItem } from '@/components/crm/CrmColumnEditor'
import { BulkActionToolbar } from '@/components/crm/BulkActionToolbar'
import { BulkEditSheet } from '@/components/crm/BulkEditSheet'
import { ExportSlideOver, type ExportColumn, type ExportFormat, type ExportScope } from '@/components/crm/ExportSlideOver'
import { RecordPreviewPanel } from '@/components/crm/RecordPreviewPanel'
import { PropertyHistoryPanel } from '@/components/crm/PropertyHistoryPanel'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

import { useAuth } from '@/hooks/use-auth'
import { usePermissions } from '@/hooks/use-permissions'
import { usePanelCards } from '@/hooks/use-panel-cards'
import { useCrmFilters, type DateRangeFilter, type GenericCrmFilters } from '@/hooks/use-crm-filters'
import { useRealtimeRecords } from '@/hooks/use-realtime-records'
import { useSavedNoteViews } from '@/hooks/use-saved-note-views'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'

import { notesService, type NoteFilters, type NoteFilterMetadata } from '@/services/notes'
import { authService } from '@/services/auth'
import { isMockMode } from '@/lib/api-mode'
import { displayText, formatCount } from '@/lib/application-i18n'
import { serviceErrorText } from '@/lib/service-error'
import {
  type NoteBaseView,
  type SavedNoteDefinition,
  defaultNoteColumns,
  decodeNoteDefinition,
  encodeNoteDefinition,
  isSystemNoteView,
} from '@/lib/saved-note-view'
import type { Note, NoteListMeta, Profile } from '@/lib/types/crm'

import { buildNoteColumns } from './columns'
import { CreateNoteSheet } from './create-note-sheet'
import { SavedViewDialog, type NoteSavedViewDialogMode } from './SavedViewDialog'

const SYSTEM_TABS: Array<{ id: NoteBaseView; label: string }> = [
  { id: 'all', label: 'All notes' },
  { id: 'my', label: 'My notes' },
  { id: 'linked', label: 'Linked' },
  { id: 'unlinked', label: 'Unlinked' },
  { id: 'duplicates', label: 'Duplicates' },
]

interface WorkspaceMember {
  id: string
  name: string
}

const NOTE_COLUMN_LABELS: Record<string, string> = {
  title: 'Note title',
  plain_text: 'Note content',
  contact: 'Contact',
  company: 'Company',
  deal: 'Deal',
  owner: 'Owner',
  author: 'Author',
  created_at: 'Create date',
  updated_at: 'Last modified date',
}

function formatIsoDay(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function resolveDateRangeBounds(
  range: DateRangeFilter | undefined,
  todayStr?: string
): { from?: string; to?: string } {
  if (!range || range === 'all') return {}
  const base = todayStr ? new Date(`${todayStr}T00:00:00`) : new Date()
  base.setHours(0, 0, 0, 0)
  const addDays = (days: number) => {
    const d = new Date(base)
    d.setDate(d.getDate() + days)
    return formatIsoDay(d)
  }

  switch (range) {
    case 'today':
      return { from: formatIsoDay(base), to: formatIsoDay(base) }
    case 'yesterday': {
      const y = addDays(-1)
      return { from: y, to: y }
    }
    case 'this_week': {
      const day = base.getDay()
      return { from: addDays(-day), to: formatIsoDay(base) }
    }
    case 'last_7_days':
      return { from: addDays(-6), to: formatIsoDay(base) }
    case 'this_month':
      return {
        from: formatIsoDay(new Date(base.getFullYear(), base.getMonth(), 1)),
        to: formatIsoDay(base),
      }
    case 'last_month':
      return {
        from: formatIsoDay(new Date(base.getFullYear(), base.getMonth() - 1, 1)),
        to: formatIsoDay(new Date(base.getFullYear(), base.getMonth(), 0)),
      }
    case 'last_30':
    case 'last_30_days':
      return { from: addDays(-29), to: formatIsoDay(base) }
    case 'last_90':
    case 'last_90_days':
      return { from: addDays(-89), to: formatIsoDay(base) }
    default:
      return {}
  }
}

export default function NotesPage() {
  const { workspaceId, loading: authLoading } = useAuth()
  const { canEdit, canCreate, canDelete } = usePermissions()
  const { tableSettings, saveTableSettings } = usePanelCards('notes')
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback(
    (key: string, params?: Record<string, string | number>) => displayText({ language }, key, params),
    [language]
  )

  const [activeTab, setActiveTab] = React.useState<string>('all')
  const [baseView, setBaseView] = React.useState<NoteBaseView>('all')
  const [summaryFilter, setSummaryFilter] = React.useState<'linked' | 'unlinked' | 'duplicates' | null>(null)
  const [sorting, setSorting] = React.useState<SortingState>([{ id: 'created_at', desc: true }])
  const [columnIds, setColumnIds] = React.useState<string[]>([...defaultNoteColumns])
  const [page, setPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(() =>
    typeof tableSettings.pagination === 'number' ? tableSettings.pagination : 25
  )

  const [notes, setNotes] = React.useState<Note[]>([])
  const [listMeta, setListMeta] = React.useState<NoteListMeta>({
    page: 1,
    limit: 25,
    total: 0,
    view_total: 0,
    workspace_total: 0,
    counts: { all: 0, my: 0, linked: 0, unlinked: 0, duplicates: 0 },
  })
  const [loading, setLoading] = React.useState(true)
  const [profiles, setProfiles] = React.useState<Profile[]>([])
  const [filterMeta, setFilterMeta] = React.useState<NoteFilterMetadata | null>(null)

  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set())
  const [isInlineEditing, setIsInlineEditing] = React.useState(false)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [columnEditorOpen, setColumnEditorOpen] = React.useState(false)
  const [exportOpen, setExportOpen] = React.useState(false)
  const [exportDefaultScope, setExportDefaultScope] = React.useState<ExportScope>('all')
  const [bulkEditOpen, setBulkEditOpen] = React.useState(false)
  const [previewOpen, setPreviewOpen] = React.useState(false)
  const [previewNoteId, setPreviewNoteId] = React.useState<string | null>(null)
  const [previewSignal, setPreviewSignal] = React.useState(0)
  const [historyOpen, setHistoryOpen] = React.useState(false)
  const [historyNote, setHistoryNote] = React.useState<Note | null>(null)
  const [viewDialog, setViewDialog] = React.useState<NoteSavedViewDialogMode>(null)

  const {
    filters,
    replaceFilters,
    activeFilterCount,
    sidebarOpen,
    setSidebarOpen,
    pinnedFilterIds,
    updateSearch,
    toggleProperty,
    setProperty,
    updateDateRange,
    updateNumber,
    clearAll,
    addAdvancedFilter,
    removeAdvancedFilter,
    addPinnedFilter,
    removePinnedFilter,
  } = useCrmFilters(['owner', 'linked', 'createDate'], undefined, activeTab)

  const sortPair = React.useMemo<{
    sortBy: 'created_at' | 'updated_at' | 'title' | 'owner'
    sortDir: 'asc' | 'desc'
  }>(() => {
    const first = sorting[0]
    const valid = ['created_at', 'updated_at', 'title', 'owner']
    const field = (first && valid.includes(first.id) ? first.id : 'created_at') as
      | 'created_at'
      | 'updated_at'
      | 'title'
      | 'owner'
    return { sortBy: field, sortDir: first?.desc === false ? 'asc' : 'desc' }
  }, [sorting])

  const currentDefinition = React.useMemo<SavedNoteDefinition>(
    () =>
      encodeNoteDefinition({
        filters,
        baseView,
        summary: summaryFilter,
        sortBy: sortPair.sortBy,
        sortDir: sortPair.sortDir,
        columns: columnIds,
      }),
    [filters, baseView, summaryFilter, sortPair, columnIds]
  )

  const applyViewDefinition = React.useCallback(
    (tabId: string, definition: SavedNoteDefinition, restoredFilters?: GenericCrmFilters) => {
      const decoded = decodeNoteDefinition(definition)
      setBaseView(definition.base_view)
      setSummaryFilter(definition.filters.summary ?? null)
      setSorting(decoded.sorting)
      setColumnIds(definition.columns.length >= 2 ? [...definition.columns] : [...defaultNoteColumns])
      replaceFilters(restoredFilters ?? decoded.filters, tabId)
      setPage(1)
    },
    [replaceFilters]
  )

  const savedViews = useSavedNoteViews({
    workspaceId,
    activeId: activeTab,
    definition: currentDefinition,
    draftFilters: filters,
    unsupported: filters.advancedFilters.length,
    deferApply: isInlineEditing,
    select: (id) => {
      setActiveTab(id)
      setSelectedIds(new Set())
      setPage(1)
    },
    apply: applyViewDefinition,
  })

  React.useEffect(() => {
    if (!workspaceId) return
    let active = true
    authService
      .listProfiles(workspaceId)
      .then(({ data }) => {
        if (active && data) setProfiles(data)
      })
      .catch(() => {})

    if (typeof notesService.getFilterFields === 'function') {
      notesService
        .getFilterFields()
        .then((meta) => {
          if (active && meta) setFilterMeta(meta)
        })
        .catch(() => {})
    }

    return () => {
      active = false
    }
  }, [workspaceId])

  const dateBounds = React.useMemo(
    () => resolveDateRangeBounds(filters.dateRanges.createDate, listMeta.workspace_today),
    [filters.dateRanges.createDate, listMeta.workspace_today]
  )
  const createdFrom = dateBounds.from
  const createdTo = dateBounds.to

  const listQuery = React.useMemo<NoteFilters>(() => {
    const ownerIds = filters.properties.owner ?? []
    const hasUnassigned = ownerIds.includes('unassigned')
    const realOwners = ownerIds.filter((id) => id !== 'unassigned')
    const linkedProps = filters.properties.linked ?? []
    const linked =
      linkedProps.length === 1
        ? linkedProps[0] === 'linked'
          ? true
          : linkedProps[0] === 'unlinked'
            ? false
            : undefined
        : undefined
    return {
      workspace_id: workspaceId ?? undefined,
      page,
      limit: pageSize,
      q: filters.search.trim() || undefined,
      sort_by: sortPair.sortBy,
      sort_dir: sortPair.sortDir,
      base_view: baseView,
      owner_ids: realOwners.length ? realOwners : undefined,
      owner_unassigned: hasUnassigned || undefined,
      linked,
      created_from: createdFrom,
      created_to: createdTo,
      summary: summaryFilter ?? undefined,
    }
  }, [
    workspaceId,
    page,
    pageSize,
    filters,
    sortPair,
    baseView,
    summaryFilter,
    createdFrom,
    createdTo,
  ])

  const fetchNotes = React.useCallback(
    async (signal?: AbortSignal) => {
      if (!workspaceId) return
      setLoading(true)
      try {
        let res
        if (filters.advancedFilters.length > 0 && typeof notesService.advancedSearch === 'function') {
          const rules: Array<Record<string, unknown>> = filters.advancedFilters.map((af) => {
            let op = af.operator.toLowerCase()
            if (op === 'is_known') op = 'is_not_empty'
            if (op === 'is_unknown') op = 'is_empty'
            if (op === 'eq') op = 'equals'
            if (op === 'neq') op = 'not_equals'
            if (['is_empty', 'is_not_empty', 'is_true', 'is_false', 'is_unknown'].includes(op)) {
              return { field: af.property, operator: op }
            }
            if (['in', 'not_in'].includes(op)) {
              return { field: af.property, operator: op, values: [af.value] }
            }
            return { field: af.property, operator: op, value: af.value }
          })

          if (listQuery.owner_ids?.length) {
            rules.push({ field: 'owner_id', operator: 'in', values: listQuery.owner_ids })
          } else if (listQuery.owner_unassigned) {
            rules.push({ field: 'owner_id', operator: 'is_empty' })
          }
          if (typeof listQuery.linked === 'boolean') {
            rules.push({ field: 'linked', operator: listQuery.linked ? 'is_true' : 'is_false' })
          }

          res = await notesService.advancedSearch(
            {
              view: { kind: 'system', key: baseView },
              base_view: baseView,
              search: listQuery.q,
              summary: listQuery.summary,
              where: rules.length ? { op: 'and', rules } : undefined,
              sort: [{ field: sortPair.sortBy, direction: sortPair.sortDir }],
              page: { number: page, size: pageSize },
            },
            signal
          )
        } else {
          res = await notesService.getAll(listQuery, signal)
        }

        if (signal?.aborted) return
        if (res.error) {
          toast.error(serviceErrorText(language, res.error, text('Failed to load notes')))
          return
        }
        setNotes(res.data)
        setListMeta(res.meta)
        setPreviewSignal((n) => n + 1)
      } catch (err) {
        if (signal?.aborted) return
        console.error('[notes]', err)
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [workspaceId, filters.advancedFilters, listQuery, baseView, sortPair, page, pageSize, language, text]
  )

  React.useEffect(() => {
    if (authLoading || !workspaceId) return
    const controller = new AbortController()
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) void fetchNotes(controller.signal)
    })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [authLoading, workspaceId, fetchNotes])

  useRealtimeRecords({
    workspaceId,
    resources: ['notes', 'saved_views'],
    enabled: !isMockMode && Boolean(workspaceId),
    onChange: () => {
      if (!isInlineEditing) void fetchNotes()
    },
  })

  const handleInlineUpdate = React.useCallback(
    async (note: Note, columnId: string, value: string | number | boolean | null) => {
      if (columnId !== 'title') return
      const res = await notesService.update(note.id, { title: value }, undefined, note.version)
      if (res.error) {
        toast.error(serviceErrorText(language, res.error, text('Failed to update note')))
        return
      }
      toast.success(text('Note updated'))
      await fetchNotes()
    },
    [language, text, fetchNotes]
  )

  const toggleSelectOne = React.useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const selectedVersions = React.useMemo(() => {
    const versions: Record<string, string> = {}
    for (const n of notes) {
      if (selectedIds.has(n.id) && n.version) versions[n.id] = n.version
    }
    return versions
  }, [notes, selectedIds])

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds)
    if (!ids.length) return
    const res = await notesService.bulk('delete', ids, { versions: selectedVersions })
    if (res.error) {
      toast.error(serviceErrorText(language, res.error, text('Failed to delete notes')))
      return
    }
    toast.success(text('Notes deleted'))
    setSelectedIds(new Set())
    await fetchNotes()
  }

  const handleBulkAssignOwner = async (ownerId: string, ownerName: string) => {
    const ids = Array.from(selectedIds)
    if (!ids.length) return
    const res = await notesService.bulk('assign', ids, {
      ownerId: ownerId || null,
      versions: selectedVersions,
    })
    if (res.error) {
      toast.error(serviceErrorText(language, res.error, text('Failed to assign notes')))
      return
    }
    toast.success(text('Assigned notes to {name}', { name: ownerName }))
    setSelectedIds(new Set())
    await fetchNotes()
  }

  const handleExport = async (format: ExportFormat, colIds: string[], scope: ExportScope) => {
    if (format !== 'csv') {
      toast.info(text('CSV format will be exported from the server'))
    }
    const ids = scope === 'selected' ? Array.from(selectedIds) : undefined
    const exportCols = colIds.filter((c) => c !== 'select' && c !== 'actions')
    const res = await notesService.export(listQuery, {
      scope,
      columns: exportCols.length ? exportCols : ['title', 'plain_text', 'owner', 'created_at'],
      ids,
      sortBy: sortPair.sortBy,
      sortDir: sortPair.sortDir,
    })
    if (res.error || !res.data) {
      toast.error(serviceErrorText(language, res.error, text('Export failed')))
      return false
    }
    const blob = new Blob([res.data.csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = res.data.file_name || 'notes-export.csv'
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    toast.success(text('Export complete'))
    return true
  }

  const allColumns = React.useMemo(
    () => buildNoteColumns({ text, language, canEdit }),
    [text, language, canEdit]
  )

  const visibleColumns = React.useMemo(() => {
    const ordered = columnIds
      .map((id) => allColumns.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c))
    const selectCol = allColumns.find((c) => c.id === 'select')
    const titleCol = allColumns.find((c) => c.id === 'title')
    const withSelect = ordered.some((c) => c.id === 'select')
      ? ordered
      : selectCol
        ? [selectCol, ...ordered]
        : ordered
    return withSelect.some((c) => c.id === 'title')
      ? withSelect
      : titleCol
        ? [withSelect[0], titleCol, ...withSelect.slice(1)].filter(Boolean)
        : withSelect
  }, [columnIds, allColumns])

  const editorColumnItems: ColumnItem[] = React.useMemo(() => {
    const ids = Object.keys(NOTE_COLUMN_LABELS)
    const active = columnIds.filter((id) => ids.includes(id))
    const hidden = ids.filter((id) => !active.includes(id))
    return [...active, ...hidden].map((id) => ({
      id,
      label: text(NOTE_COLUMN_LABELS[id] || id),
      visible: columnIds.includes(id),
    }))
  }, [columnIds, text])

  const exportColumns: ExportColumn[] = React.useMemo(
    () =>
      Object.entries(NOTE_COLUMN_LABELS).map(([id, label]) => ({
        id,
        label: text(label),
        visible: columnIds.includes(id),
      })),
    [columnIds, text]
  )

  const ownerOptions = React.useMemo(
    () => [
      { value: 'unassigned', label: text('Unassigned') },
      ...profiles.map((p) => ({
        value: p.id,
        label: `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.id,
      })),
    ],
    [profiles, text]
  )

  const quickFilters = React.useMemo<GenericActiveFilter[]>(() => {
    const result: GenericActiveFilter[] = []
    if (pinnedFilterIds.includes('owner')) {
      result.push({
        id: 'owner',
        label: text('Owner'),
        type: 'searchable-property',
        options: ownerOptions,
        value: filters.properties.owner ?? [],
        onChange: (val: string[]) => {
          setProperty('owner', val)
          setPage(1)
        },
      })
    }
    if (pinnedFilterIds.includes('linked')) {
      result.push({
        id: 'linked',
        label: text('Associations'),
        type: 'simple-property',
        options: [
          { value: 'linked', label: text('Linked') },
          { value: 'unlinked', label: text('Unlinked') },
        ],
        value: filters.properties.linked ?? [],
        onChange: (val: string[]) => {
          setProperty('linked', val)
          setPage(1)
        },
      })
    }
    if (pinnedFilterIds.includes('createDate')) {
      result.push({
        id: 'createDate',
        label: text('Create date'),
        type: 'date',
        value: filters.dateRanges.createDate ?? 'all',
        onChange: (val: DateRangeFilter) => {
          updateDateRange('createDate', val)
          setPage(1)
        },
      })
    }
    return result
  }, [pinnedFilterIds, text, ownerOptions, filters, setProperty, updateDateRange])

  const sidebarConfig = React.useMemo<SidebarFilterCategory[]>(() => {
    const detailItems = (filterMeta?.fields ?? [])
      .filter((f) => f.available && ['title', 'plain_text', 'created_at', 'updated_at'].includes(f.key))
      .map((f) => ({
        id: f.key,
        label: text(f.label),
        type: (f.type === 'date' ? 'date' : 'text') as 'date' | 'text',
        available: true,
        addable: true,
      }))

    return [
      {
        category: text('Note information'),
        items: [
          { id: 'owner', label: text('Owner'), type: 'property', options: ownerOptions, available: true },
          {
            id: 'linked',
            label: text('Associations'),
            type: 'property',
            options: [
              { value: 'linked', label: text('Linked') },
              { value: 'unlinked', label: text('Unlinked') },
            ],
            available: true,
          },
          { id: 'createDate', label: text('Create date'), type: 'date', available: true },
          ...detailItems.filter((item) => item.id !== 'created_at'),
        ],
      },
    ]
  }, [filterMeta, ownerOptions, text])

  const counts = React.useMemo(
    () => listMeta.counts ?? { all: 0, my: 0, linked: 0, unlinked: 0, duplicates: 0 },
    [listMeta.counts]
  )

  const summaryStats = React.useMemo<SummaryStat<Note>[]>(
    () => [
      {
        key: 'all',
        label: text('All notes'),
        filterFn: () => true,
        displayValue: () => formatCount(language, counts.all),
      },
      {
        key: 'linked',
        label: text('Linked'),
        color: 'text-status-success',
        filterFn: () => true,
        displayValue: () => formatCount(language, counts.linked),
      },
      {
        key: 'unlinked',
        label: text('Unlinked'),
        color: 'text-badge-warning-text',
        filterFn: () => true,
        displayValue: () => formatCount(language, counts.unlinked),
      },
      {
        key: 'duplicates',
        label: text('Duplicates'),
        color: 'text-destructive',
        filterFn: () => true,
        displayValue: () => formatCount(language, counts.duplicates),
      },
    ],
    [text, language, counts]
  )

  const tabItems = React.useMemo(() => {
    const sys = SYSTEM_TABS.map((t) => ({
      id: t.id,
      label: text(t.label),
      count: counts[t.id],
      showCount: true,
    }))
    const custom = savedViews.views.map((v) => ({
      id: v.id,
      label: v.name,
      closable: v.can_delete,
      canRename: v.can_edit,
      canReorder: v.can_edit,
    }))
    return [...sys, ...custom]
  }, [text, counts, savedViews.views])

  const workspaceMembers: WorkspaceMember[] = React.useMemo(
    () =>
      profiles.map((p) => ({
        id: p.id,
        name: `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.id,
      })),
    [profiles]
  )

  const handleSaveViewSubmit = async (title: string, visibility: 'private' | 'workspace') => {
    if (!viewDialog) return
    if (viewDialog.type === 'create') {
      await savedViews.create({
        resource: 'notes',
        name: title,
        visibility,
        team_id: null,
        definition: currentDefinition,
      })
    } else if (viewDialog.type === 'duplicate') {
      await savedViews.create({
        resource: 'notes',
        name: title,
        visibility,
        team_id: null,
        definition: currentDefinition,
      })
    } else if (viewDialog.type === 'rename') {
      const target = savedViews.views.find((v) => v.id === viewDialog.id)
      if (target) await savedViews.update(target, { name: title })
    } else if (viewDialog.type === 'visibility') {
      const target = savedViews.views.find((v) => v.id === viewDialog.id)
      if (target) await savedViews.update(target, { visibility })
    }
    setViewDialog(null)
  }

  return (
    <CrmPageLayout lang={language} dir={dir}>
      <CrmPageHeader
        title={text('Notes')}
        icon={<StickyNote className="h-4 w-4" />}
        actions={
          canCreate ? (
            <Button
              onClick={() => setCreateOpen(true)}
              size="sm"
              className="h-9 gap-1.5 font-semibold bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="h-4 w-4" />
              {text('Create note')}
            </Button>
          ) : null
        }
      >
        <CrmTabs
          items={tabItems}
          activeTab={activeTab}
          onTabChange={(id) => savedViews.select(id)}
          onAddTab={() => setViewDialog({ type: 'create', title: '' })}
          onTabClose={(id) => {
            const target = savedViews.views.find((v) => v.id === id)
            if (target) void savedViews.remove(target)
          }}
          onRenameTab={(id, newName) => {
            const target = savedViews.views.find((v) => v.id === id)
            if (target) void savedViews.update(target, { name: newName })
          }}
          onReorder={(ordered) => {
            const customIds = ordered.map((o) => o.id).filter((id) => !isSystemNoteView(id))
            if (customIds.length) void savedViews.reorder(customIds)
          }}
          language={language}
          dir={dir}
        />
      </CrmPageHeader>

      {!isSystemNoteView(activeTab) && savedViews.active && (
        <div className="px-4 py-2 bg-muted/40 border-b border-border flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <Bookmark className="h-3.5 w-3.5 text-primary" />
            <span className="font-semibold text-foreground">{savedViews.active.name}</span>
            <Badge variant="outline" className="text-[10px]">
              {savedViews.active.visibility === 'workspace'
                ? text('Everyone in workspace')
                : text('Private')}
            </Badge>
            {savedViews.dirty && (
              <Badge variant="secondary" className="text-[10px]">
                {text('Unsaved changes')}
              </Badge>
            )}
            {savedViews.conflict && (
              <span className="text-destructive font-medium">
                {text('View updated elsewhere')}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {savedViews.dirty && savedViews.active.can_edit && (
              <>
                <Button
                  size="sm"
                  variant="default"
                  className="h-7 text-xs gap-1"
                  disabled={savedViews.busy}
                  onClick={() =>
                    void savedViews.update(savedViews.active!, { definition: currentDefinition })
                  }
                >
                  {text('Save')}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1"
                  disabled={savedViews.busy}
                  onClick={() => savedViews.discard()}
                >
                  <RotateCcw className="h-3 w-3" />
                  {text('Reset')}
                </Button>
              </>
            )}
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs gap-1"
              onClick={() =>
                setViewDialog({
                  type: 'duplicate',
                  title: `${savedViews.active!.name} (${text('Copy')})`,
                  visibility: 'private',
                })
              }
            >
              <Copy className="h-3 w-3" />
              {text('Duplicate')}
            </Button>
            {savedViews.active.can_edit && (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs gap-1"
                  onClick={() =>
                    setViewDialog({
                      type: 'rename',
                      id: savedViews.active!.id,
                      title: savedViews.active!.name,
                    })
                  }
                >
                  <Edit3 className="h-3 w-3" />
                  {text('Rename')}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs gap-1"
                  onClick={() =>
                    setViewDialog({
                      type: 'visibility',
                      id: savedViews.active!.id,
                      title: savedViews.active!.name,
                      visibility:
                        savedViews.active!.visibility === 'workspace' ? 'workspace' : 'private',
                    })
                  }
                >
                  <Eye className="h-3 w-3" />
                  {text('Visibility')}
                </Button>
              </>
            )}
            {savedViews.active.can_delete && (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-xs gap-1 text-destructive hover:text-destructive"
                onClick={() => void savedViews.remove(savedViews.active!)}
              >
                <Trash2 className="h-3 w-3" />
                {text('Delete')}
              </Button>
            )}
          </div>
        </div>
      )}

      <SummaryStatsBar
        data={notes}
        stats={summaryStats}
        activeFilter={summaryFilter}
        onFilterChange={(key) => {
          setSummaryFilter(key === 'all' || !key ? null : (key as 'linked' | 'unlinked' | 'duplicates'))
          setPage(1)
        }}
        language={language}
        dir={dir}
      />

      <CrmFilterBar
        searchValue={filters.search}
        onSearchChange={(val) => {
          updateSearch(val)
          setPage(1)
        }}
        placeholder={text('Search notes...')}
        activeFilters={quickFilters}
        pinnedFilterIds={pinnedFilterIds}
        onAddPinnedFilter={addPinnedFilter}
        onRemovePinnedFilter={removePinnedFilter}
        onClearAll={() => {
          clearAll()
          setSummaryFilter(null)
          setPage(1)
        }}
        activeFilterCount={activeFilterCount + (summaryFilter ? 1 : 0)}
        onAdvancedFilterClick={() => setSidebarOpen(true)}
        onEditColumnsClick={() => setColumnEditorOpen(true)}
        onExportClick={() => {
          setExportDefaultScope(selectedIds.size > 0 ? 'selected' : 'filtered')
          setExportOpen(true)
        }}
        tableSettings={tableSettings}
        onTableSettingsChange={saveTableSettings}
        hideCopyButton
        language={language}
        dir={dir}
      />

      <CrmPageContent
        inlinePanel={
          previewOpen && previewNoteId ? (
            <RecordPreviewPanel
              recordType="note"
              recordId={previewNoteId}
              open={previewOpen}
              onOpenChange={setPreviewOpen}
              refreshSignal={previewSignal}
              onSuccess={() => void fetchNotes()}
              language={language}
              dir={dir}
            />
          ) : null
        }
      >
        <CrmDataTable
          columns={visibleColumns}
          data={notes}
          isLoading={loading}
          entityName="note"
          selectedIds={selectedIds}
          onToggleOne={toggleSelectOne}
          onRowClick={(note) => {
            setPreviewNoteId(note.id)
            setPreviewOpen(true)
          }}
          onHistoryClick={(note) => {
            setHistoryNote(note)
            setHistoryOpen(true)
          }}
          onUpdateCell={handleInlineUpdate}
          onEditingChange={setIsInlineEditing}
          sorting={sorting}
          onSortingChange={(next) => {
            setSorting(next)
            setPage(1)
          }}
          tableSettings={tableSettings}
          serverPagination={{
            page,
            pageSize,
            total: listMeta.total,
            onPageChange: setPage,
            onPageSizeChange: (nextSize) => {
              setPageSize(nextSize)
              setPage(1)
            },
          }}
          emptyState={
            <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
              <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-3">
                <StickyNote className="h-6 w-6" />
              </div>
              <h3 className="text-base font-semibold text-foreground mb-1">
                {activeFilterCount > 0 || filters.search || summaryFilter
                  ? text('No notes match the current filters')
                  : text('No notes yet')}
              </h3>
              <p className="text-sm text-muted-foreground max-w-sm mb-4">
                {activeFilterCount > 0 || filters.search || summaryFilter
                  ? text('Try adjusting your search or filter criteria.')
                  : text('Create your first note to capture customer context and team updates.')}
              </p>
              <div className="flex items-center gap-2">
                {(activeFilterCount > 0 || filters.search || summaryFilter) && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      clearAll()
                      setSummaryFilter(null)
                      setPage(1)
                    }}
                  >
                    <RefreshCw className="h-3.5 w-3.5 me-1.5" />
                    {text('Clear all filters')}
                  </Button>
                )}
                {canCreate && (
                  <Button size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus className="h-3.5 w-3.5 me-1.5" />
                    {text('Create note')}
                  </Button>
                )}
              </div>
            </div>
          }
          language={language}
          dir={dir}
        />
      </CrmPageContent>

      {selectedIds.size > 0 && (
        <BulkActionToolbar
          count={selectedIds.size}
          entityName="note"
          members={workspaceMembers}
          onAssignOwner={canEdit ? handleBulkAssignOwner : undefined}
          onEdit={canEdit ? () => setBulkEditOpen(true) : undefined}
          onExport={() => {
            setExportDefaultScope('selected')
            setExportOpen(true)
          }}
          onDelete={canDelete ? handleBulkDelete : async () => {}}
          onClear={() => setSelectedIds(new Set())}
          language={language}
          dir={dir}
        />
      )}

      <BulkEditSheet
        open={bulkEditOpen}
        onClose={() => setBulkEditOpen(false)}
        onSaved={() => {
          setSelectedIds(new Set())
          void fetchNotes()
        }}
        entityName="note"
        count={selectedIds.size}
        fields={[
          {
            id: 'owner_id',
            label: text('Owner'),
            type: 'select',
            options: ownerOptions.map((o) => ({ value: o.value, label: o.label })),
          },
        ]}
        onBulkUpdate={async (updates) => {
          const ids = Array.from(selectedIds)
          const rawOwner = updates.owner_id
          const ownerId = rawOwner === 'unassigned' ? null : String(rawOwner || '')
          const res = await notesService.bulk('update', ids, {
            fields: { owner_id: ownerId || null },
            versions: selectedVersions,
          })
          if (res.error || !res.data) {
            return { success: 0, failed: ids.length }
          }
          return { success: res.data.succeeded, failed: res.data.failed }
        }}
        language={language}
        dir={dir}
      />

      <CrmFilterSidebar
        open={sidebarOpen}
        onOpenChange={setSidebarOpen}
        filters={filters}
        config={sidebarConfig}
        onToggleProperty={(prop, val) => {
          toggleProperty(prop, val)
          setPage(1)
        }}
        onUpdateNumber={(prop, bound, val) => {
          updateNumber(prop, bound, val)
          setPage(1)
        }}
        onUpdateDate={(prop, val) => {
          updateDateRange(prop, val)
          setPage(1)
        }}
        onClearAll={() => {
          clearAll()
          setSummaryFilter(null)
          setPage(1)
        }}
        onAddAdvancedFilter={(f) => {
          addAdvancedFilter(f)
          setPage(1)
        }}
        onRemoveAdvancedFilter={(id) => {
          removeAdvancedFilter(id)
          setPage(1)
        }}
        activeFilterCount={activeFilterCount}
        language={language}
        dir={dir}
      />

      <CrmColumnEditor
        open={columnEditorOpen}
        onOpenChange={setColumnEditorOpen}
        columns={editorColumnItems}
        onSave={(cols) => {
          const next = ['select', 'title', ...cols.filter((c) => c.visible && c.id !== 'title').map((c) => c.id)]
          setColumnIds(next)
          setColumnEditorOpen(false)
        }}
        language={language}
        dir={dir}
      />

      <ExportSlideOver
        open={exportOpen}
        onOpenChange={setExportOpen}
        entityLabel="notes"
        columns={exportColumns}
        totalCount={counts.all}
        filteredCount={listMeta.view_total ?? listMeta.total}
        selectedCount={selectedIds.size}
        hasActiveFilter={activeFilterCount > 0 || Boolean(filters.search) || Boolean(summaryFilter)}
        defaultScope={exportDefaultScope}
        formats={['csv']}
        onExport={handleExport}
        language={language}
        dir={dir}
      />

      <CreateNoteSheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSuccess={() => void fetchNotes()}
      />

      {historyOpen && historyNote && (
        <PropertyHistoryPanel
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          entityType="note"
          entityId={historyNote.id}
          entityTitle={historyNote.title || text('Untitled note')}
          language={language}
          dir={dir}
        />
      )}

      <SavedViewDialog
        dialog={viewDialog}
        sharing={savedViews.sharing}
        busy={savedViews.busy}
        onClose={() => setViewDialog(null)}
        onSubmit={handleSaveViewSubmit}
        language={language}
        dir={dir}
      />
    </CrmPageLayout>
  )
}
