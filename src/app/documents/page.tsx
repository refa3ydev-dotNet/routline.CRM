"use client"

import * as React from "react"
import { FolderOpen, Plus, Download, Folder, Trash2, FolderPlus, Pencil, ArrowLeft, FolderInput } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Modal } from "@/components/ui/modal"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { toast } from "sonner"
import type { ColumnDef, SortingState } from "@tanstack/react-table"

// Generic CRM Components
import { CrmPageLayout, CrmPageHeader, CrmPageContent } from "@/components/crm/CrmPageLayout"
import { ExportSlideOver, ExportColumn, ExportFormat, ExportScope } from "@/components/crm/ExportSlideOver"
import { BulkActionToolbar } from "@/components/crm/BulkActionToolbar"
import { BulkEditSheet, type BulkEditField } from "@/components/crm/BulkEditSheet"
import { CrmTabs } from "@/components/crm/CrmTabs"
import { CrmDataTable } from "@/components/crm/CrmDataTable"
import { CrmFilterBar, GenericActiveFilter } from "@/components/crm/CrmFilterBar"
import { CrmFilterSidebar, SidebarFilterConfig } from "@/components/crm/CrmFilterSidebar"
import { EmptyState } from "@/components/shared/EmptyState"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { getBadgeClasses } from "@/lib/badge-colors"
import { useCrmFilters } from "@/hooks/use-crm-filters"
import { useBulkSelection } from "@/hooks/use-bulk-selection"
import { SummaryStatsBar, type SummaryStat } from "@/components/crm/SummaryStatsBar"
import { UploadDocumentSheet } from "@/components/documents/UploadDocumentSheet"
import { CreateFolderModal } from "@/components/documents/CreateFolderModal"
import { documentsService, type DocumentBulkResult } from "@/services/documents"
import { useRouter } from "next/navigation"
import { useAuth } from "@/hooks/use-auth"
import { Skeleton } from "@/components/ui/skeleton"
import { usePanelCards } from "@/hooks/use-panel-cards"
import { useRealtimeRecords } from "@/hooks/use-realtime-records"
import type { Document, DocumentFolder, DocumentListMeta } from "@/lib/types/crm"
import { applicationPlural, codeLabel, displayText, formatCount } from "@/lib/application-i18n"
import { DOCUMENT_TYPES, documentSizeUnit, documentTypeLabel } from "@/lib/field-configs/documents"
import { fromThrown, serviceErrorText } from "@/lib/service-error"

const DOC_TYPES = [...DOCUMENT_TYPES]

const BUILT_IN_TAB_LABELS: Record<string, string> = {
  all: "All documents",
  proposal: "Proposals",
  contract: "Contracts",
}

const arabicUploadDate = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  month: "short",
  day: "numeric",
  year: "numeric",
})

const englishUploadDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
})

const uploadDateCache = new Map<string, string>()

function formatUploadDateLabel(raw: string, language: string): string {
  const key = `${language}:${raw}`
  const cached = uploadDateCache.get(key)
  if (cached !== undefined) return cached
  const parsed = new Date(raw)
  if (isNaN(parsed.getTime())) return ""
  const formatted = (language === "ar" ? arabicUploadDate : englishUploadDate).format(parsed)
  if (uploadDateCache.size > 500) uploadDateCache.clear()
  uploadDateCache.set(key, formatted)
  return formatted
}


function formatDateYMD(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function getDateBounds(preset?: string): { from?: string; to?: string } {
  if (!preset || preset === 'all' || preset === '') return {}
  if (preset.includes(':')) {
    const [f, t] = preset.split(':')
    return { from: f || undefined, to: t || undefined }
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(preset)) {
    return { from: preset, to: preset }
  }
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  switch (preset) {
    case 'today':
      return { from: formatDateYMD(today), to: formatDateYMD(today) }
    case 'yesterday': {
      const yest = new Date(today)
      yest.setDate(yest.getDate() - 1)
      return { from: formatDateYMD(yest), to: formatDateYMD(yest) }
    }
    case 'this_week': {
      const day = today.getDay()
      const start = new Date(today)
      start.setDate(start.getDate() - day)
      return { from: formatDateYMD(start), to: formatDateYMD(today) }
    }
    case 'this_month': {
      const start = new Date(today.getFullYear(), today.getMonth(), 1)
      return { from: formatDateYMD(start), to: formatDateYMD(today) }
    }
    case 'last_month': {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1)
      const end = new Date(today.getFullYear(), today.getMonth(), 0)
      return { from: formatDateYMD(start), to: formatDateYMD(end) }
    }
    case 'last_7_days':
    case 'last_7': {
      const start = new Date(today)
      start.setDate(start.getDate() - 6)
      return { from: formatDateYMD(start), to: formatDateYMD(today) }
    }
    case 'last_30_days':
    case 'last_30': {
      const start = new Date(today)
      start.setDate(start.getDate() - 29)
      return { from: formatDateYMD(start), to: formatDateYMD(today) }
    }
    case 'last_90_days':
    case 'last_90': {
      const start = new Date(today)
      start.setDate(start.getDate() - 89)
      return { from: formatDateYMD(start), to: formatDateYMD(today) }
    }
    default:
      return {}
  }
}

function FolderRenameInput({
  initialName,
  onCommit,
  onCancel,
}: {
  initialName: string
  onCommit: (nextName: string) => Promise<void> | void
  onCancel: () => void
}) {
  const [draft, setDraft] = React.useState(initialName)
  const committedRef = React.useRef(false)

  const commit = async () => {
    if (committedRef.current) return
    committedRef.current = true
    const trimmed = draft.trim()
    if (trimmed && trimmed !== initialName) {
      await onCommit(trimmed)
    } else {
      onCancel()
    }
  }

  return (
    <input
      type="text"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => void commit()}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault()
          void commit()
        }
        if (e.key === "Escape") {
          committedRef.current = true
          onCancel()
        }
      }}
      className="h-6 w-48 text-sm font-semibold border border-primary rounded px-2 focus:outline-none"
      autoFocus
      onClick={(e) => e.stopPropagation()}
    />
  )
}

export default function DocumentsPage() {
  const router = useRouter()
  const { workspaceId, loading: authLoading } = useAuth()
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback(
    (value: string, params?: Record<string, string | number>) => displayText({ language }, value, params),
    [language]
  )
  const number = React.useCallback((value: number) => formatCount(language, value), [language])
  // Keeps loadData free of a language dependency so toggling UI language never re-fetches documents.
  const languageRef = React.useRef(language)
  React.useEffect(() => {
    languageRef.current = language
  }, [language])
  const routerRef = React.useRef(router)
  React.useEffect(() => {
    routerRef.current = router
  }, [router])
  const { tableSettings, saveTableSettings } = usePanelCards("documents")

  React.useEffect(() => {
    if (!authLoading && !workspaceId) {
      router.replace("/login")
    }
  }, [authLoading, workspaceId, router])

  const [activeTab, setActiveTab] = React.useState("all")
  const [tabColors, setTabColors] = React.useState<Record<string, string>>({})
  const [tabLabels, setTabLabels] = React.useState<Record<string, string>>({})
  const [docs, setDocs] = React.useState<Document[]>([])
  const [folders, setFolders] = React.useState<DocumentFolder[]>([])
  const [meta, setMeta] = React.useState<DocumentListMeta | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [summaryFilter, setSummaryFilter] = React.useState<string | null>(null)
  const [selectedFolderId, setSelectedFolderId] = React.useState<string | null>(null)
  const [isUploadSheetOpen, setIsUploadSheetOpen] = React.useState(false)
  const [isCreateFolderOpen, setIsCreateFolderOpen] = React.useState(false)
  const [refreshKey, setRefreshKey] = React.useState(0)
  const [exportOpen, setExportOpen] = React.useState(false)
  const [bulkEditOpen, setBulkEditOpen] = React.useState(false)
  const [editingFolderId, setEditingFolderId] = React.useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<
    | { kind: "document"; doc: Document }
    | { kind: "folder"; folder: DocumentFolder }
    | null
  >(null)
  const [deleting, setDeleting] = React.useState(false)

  // Server-side pagination & sorting
  const [page, setPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(25)
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: 'created_at', desc: true },
  ])
  const fetchGenRef = React.useRef(0)




  const [tabsConfig, setTabsConfig] = React.useState<{ id: string; label: string; closable?: boolean }[]>(() => {
    if (typeof window === 'undefined') {
      return [
        { id: "all", label: "All documents", closable: false },
        { id: "proposal", label: "Proposals", closable: true },
        { id: "contract", label: "Contracts", closable: true },
      ]
    }
    try {
      const saved = localStorage.getItem("crm_document_tabs")
      return saved ? JSON.parse(saved) : [
        { id: "all", label: "All documents", closable: false },
        { id: "proposal", label: "Proposals", closable: true },
        { id: "contract", label: "Contracts", closable: true },
      ]
    } catch {
      return [
        { id: "all", label: "All documents", closable: false },
        { id: "proposal", label: "Proposals", closable: true },
        { id: "contract", label: "Contracts", closable: true },
      ]
    }
  })

  const {
    filters,
    activeFilterCount,
    sidebarOpen,
    setSidebarOpen,
    updateSearch,
    toggleProperty,
    updateDateRange,
    updateNumber,
    clearAll,
    removeAdvancedFilter,
    addAdvancedFilter,
  } = useCrmFilters()

  // Reset page to 1 whenever filters change
  const filterKey = React.useMemo(
    () =>
      `${filters.search}|${JSON.stringify(filters.properties)}|${JSON.stringify(
        filters.dateRanges
      )}|${activeTab}|${selectedFolderId}|${summaryFilter}`,
    [filters.search, filters.properties, filters.dateRanges, activeTab, selectedFolderId, summaryFilter]
  )
  const prevFilterKeyRef = React.useRef(filterKey)

  React.useEffect(() => {
    if (prevFilterKeyRef.current !== filterKey) {
      prevFilterKeyRef.current = filterKey
      setPage(1)
    }
  }, [filterKey])


  // Real-time synchronization for shared data
  useRealtimeRecords({
    workspaceId,
    resources: ["documents", "document_folders"],
    enabled: !!workspaceId,
    onChange: () => {
      if (editingFolderId) return // keep inline edit draft intact
      setRefreshKey((k) => k + 1)
    },
  })

  // Load documents and folders from server
  React.useEffect(() => {
    let cancelled = false
    const currentGen = ++fetchGenRef.current

    async function loadData() {
      if (!workspaceId) return
      setLoading(true)
      try {
        // Resolve tab and property type filters
        let docTypeFilter: string | string[] | undefined
        if (activeTab === "proposal") docTypeFilter = "Proposal"
        else if (activeTab === "contract") docTypeFilter = "Contract"

        const selectedTypes = filters.properties["type"] || []
        if (selectedTypes.length > 0) {
          docTypeFilter = selectedTypes
        }

        // Summary chip filter mapping
        let summaryParam: string | undefined
        let noTypeParam: boolean | undefined
        if (summaryFilter === "duplicates") summaryParam = "duplicates"
        else if (summaryFilter === "no_type") noTypeParam = true

        // Upload date filter (yyyy-MM-dd bounds)
        const dateRangePreset = filters.dateRanges["createDate"]
        const { from: uploadedFrom, to: uploadedTo } = getDateBounds(dateRangePreset)

        // Sorting mapping
        let sortBy = "created_at"
        let sortDir: "asc" | "desc" = "desc"
        if (sorting.length > 0) {
          const colId = sorting[0].id
          if (colId === "type") sortBy = "document_type"
          else if (["created_at", "updated_at", "name", "size", "owner"].includes(colId)) {
            sortBy = colId
          }
          sortDir = sorting[0].desc ? "desc" : "asc"
        }

        const [docsRes, foldersRes] = await Promise.all([
          documentsService.getAll({
            workspace_id: workspaceId,
            limit: pageSize,
            page,
            sort_by: sortBy,
            sort_dir: sortDir,
            q: filters.search || undefined,
            document_type: docTypeFilter,
            folder_id: selectedFolderId || undefined,
            uploaded_from: uploadedFrom,
            uploaded_to: uploadedTo,
            summary: summaryParam,
            no_type: noTypeParam,
          }),
          documentsService.getFolders(),
        ])

        if (cancelled || currentGen !== fetchGenRef.current) return

        if (docsRes.error) {
          const lang = languageRef.current
          toast.error(serviceErrorText(lang, docsRes.error) ?? displayText({ language: lang }, "Failed to load documents"))
          setDocs([])
        } else {
          setDocs(docsRes.data)
          setMeta(docsRes.meta)
        }

        if (foldersRes.error) {
          setFolders([])
        } else {
          setFolders(foldersRes.data || [])
        }
      } catch (err: unknown) {
        if (cancelled || currentGen !== fetchGenRef.current) return
        const lang = languageRef.current
        toast.error(
          serviceErrorText(lang, fromThrown(err, "Failed to load documents"))
            ?? displayText({ language: lang }, "Failed to load documents")
        )
      } finally {
        if (!cancelled && currentGen === fetchGenRef.current) {
          setLoading(false)
        }
      }
    }

    loadData()

    return () => {
      cancelled = true
    }
  }, [
    workspaceId,
    refreshKey,
    activeTab,
    selectedFolderId,
    summaryFilter,
    filters.search,
    filters.properties,
    filters.dateRanges,
    page,
    pageSize,
    sorting,
  ])

  // Summary counts from server meta
  const docStats: SummaryStat<any>[] = React.useMemo(() => {
    const totalDocs = meta?.counts?.documents ?? meta?.total ?? 0
    const totalFolders = meta?.counts?.folders ?? folders.length
    const noTypeCount = meta?.counts?.no_type ?? 0
    const duplicatesCount = meta?.counts?.duplicates ?? 0

    return [
      {
        key: "all",
        label: codeLabel(language, "doc summary.documents", "documents"),
        filterFn: () => true,
        displayValue: () => number(totalDocs),
      },
      {
        key: "folders",
        label: codeLabel(language, "doc summary.folders", "folders"),
        filterFn: () => true,
        displayValue: () => number(totalFolders),
      },
      {
        key: "no_type",
        label: codeLabel(language, "doc summary.no_type", "no type"),
        color: "text-badge-warning-text",
        filterFn: () => true,
        displayValue: () => number(noTypeCount),
      },
      {
        key: "duplicates",
        label: codeLabel(language, "doc summary.duplicates", "duplicates"),
        color: "text-destructive",
        filterFn: () => true,
        displayValue: () => number(duplicatesCount),
      },
    ]
  }, [meta, folders.length, language, number])

  // Combine folders and documents for the table
  const tableData = React.useMemo(() => {
    // If viewing folders specifically: paginate folders by page & pageSize
    if (summaryFilter === "folders") {
      const start = (page - 1) * pageSize
      return folders.slice(start, start + pageSize).map((f) => ({
        id: f.id,
        name: f.name,
        type: "Folder" as const,
        documentCount: f.document_count,
        created_at: f.created_at,
        version: f.version,
      }))
    }

    // Inside a folder: only documents in this folder
    if (selectedFolderId) {
      return docs
    }

    // If filtering by duplicates or no_type, folders are not shown
    if (summaryFilter === "duplicates" || summaryFilter === "no_type") {
      return docs
    }

    // Root level view: in documents view, table data contains documents only
    return docs
  }, [docs, folders, selectedFolderId, summaryFilter, page, pageSize])

  const isFoldersView = summaryFilter === "folders"
  const selectableDocs = React.useMemo(
    () => (isFoldersView ? [] : docs),
    [isFoldersView, docs]
  )
  const selectionScope = React.useMemo(
    () =>
      `${workspaceId ?? ""}#${filterKey}#${summaryFilter ?? ""}#${page}#${pageSize}#${JSON.stringify(
        sorting
      )}`,
    [workspaceId, filterKey, summaryFilter, page, pageSize, sorting]
  )
  const {
    selectedIds,
    selectedItems,
    toggleOne,
    clearSelection,
    retain: retainSelection,
    count,
  } = useBulkSelection(selectableDocs, selectionScope)

  React.useEffect(() => {
    retainSelection(selectableDocs.map((d) => d.id))
  }, [selectableDocs, retainSelection])

  const tabItems = tabsConfig.map((tab) => {
    let count: number | undefined
    if (tab.id === "all") count = meta?.counts?.documents
    else if (tab.id === "proposal") count = meta?.counts?.proposal
    else if (tab.id === "contract") count = meta?.counts?.contract

    const defaultBuiltIn = BUILT_IN_TAB_LABELS[tab.id]
    return {
      ...tab,
      label:
        tabLabels[tab.id]
        || (defaultBuiltIn && tab.label === defaultBuiltIn ? text(defaultBuiltIn) : tab.label),
      color: tabColors[tab.id],
      count,
    }
  })

  const handleTabClose = (id: string) => {
    const newTabs = tabsConfig.filter((t) => t.id !== id)
    setTabsConfig(newTabs)
    localStorage.setItem("crm_document_tabs", JSON.stringify(newTabs))
    if (activeTab === id) setActiveTab("all")
  }

  const handleTabReorder = (
    newTabs: { id: string; label: string; icon?: React.ReactNode; count?: number; closable?: boolean; color?: string }[]
  ) => {
    setTabsConfig(newTabs)
    localStorage.setItem("crm_document_tabs", JSON.stringify(newTabs))
  }

  const handleAddTab = () => {
    const name = prompt(text("Enter view name:"))
    if (!name) return
    const id = name.toLowerCase().replace(/\s+/g, "-") + "-" + Date.now()
    const newTabs = [...tabsConfig, { id, label: name, closable: true }]
    setTabsConfig(newTabs)
    localStorage.setItem("crm_document_tabs", JSON.stringify(newTabs))
    setActiveTab(id)
  }

  const handleDeleteFolder = React.useCallback((folderId: string) => {
    const folder = folders.find((f) => f.id === folderId)
    if (!folder) return
    setDeleteTarget({ kind: "folder", folder })
  }, [folders])

  const handleRenameFolder = React.useCallback(async (folderId: string, newName: string) => {
    const folder = folders.find((f) => f.id === folderId)
    try {
      const ifMatch = folder?.version ? `"${folder.version}"` : undefined
      const { error } = await documentsService.updateFolder(folderId, newName, { ifMatch })
      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Failed to rename folder"))
        return
      }
      toast.success(text("Folder renamed"))
      setRefreshKey((k) => k + 1)
    } catch (error: unknown) {
      toast.error(
        serviceErrorText(language, fromThrown(error))
          ?? text("Rename failed: {error}", {
            error: error instanceof Error ? error.message : text("Unknown error"),
          })
      )
    }
  }, [folders, language, text])

  const handleDownload = React.useCallback(async (doc: Document) => {
    try {
      const { data, error } = await documentsService.getDownloadUrl(doc.id)
      if (error || !data?.url) {
        toast.error(serviceErrorText(language, error) ?? text("Download URL not available"))
        return
      }
      window.open(data.url, "_blank")
    } catch {
      toast.error(text("Download failed"))
    }
  }, [language, text])

  const handleDelete = React.useCallback((doc: Document) => {
    setDeleteTarget({ kind: "document", doc })
  }, [])

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    try {
      if (deleteTarget.kind === "folder") {
        const { folder } = deleteTarget
        const ifMatch = folder.version ? `"${folder.version}"` : undefined
        const { error } = await documentsService.deleteFolder(folder.id, { ifMatch })
        if (error) {
          toast.error(serviceErrorText(language, error) ?? text("Failed to delete folder"))
          return
        }
        toast.success(text('Folder "{name}" deleted', { name: folder.name }))
        if (selectedFolderId === folder.id) setSelectedFolderId(null)
      } else {
        const { doc } = deleteTarget
        const ifMatch = doc.version ? `"${doc.version}"` : undefined
        const { error } = await documentsService.delete(doc.id, { ifMatch })
        if (error) {
          toast.error(serviceErrorText(language, error) ?? text("Failed to delete document"))
          return
        }
        toast.success(text("Document deleted"))
      }
      setDeleteTarget(null)
      setRefreshKey((k) => k + 1)
    } catch (error: unknown) {
      toast.error(
        serviceErrorText(language, fromThrown(error))
          ?? text("Delete failed: {error}", {
            error: error instanceof Error ? error.message : text("Unknown error"),
          })
      )
    } finally {
      setDeleting(false)
    }
  }

  const handleMoveDocument = React.useCallback(async (doc: Document, folderId: string | null) => {
    try {
      const ifMatch = doc.version ? `"${doc.version}"` : undefined
      const { error } = await documentsService.update(
        doc.id,
        { folder_id: folderId },
        { ifMatch }
      )
      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Failed to move document"))
        if (error.status === 412 || error.status === 409) {
          setRefreshKey((k) => k + 1)
        }
        return
      }
      const targetFolder = folderId ? folders.find((f) => f.id === folderId) : null
      toast.success(
        targetFolder
          ? text('Moved "{name}" to "{folder}"', { name: doc.name, folder: targetFolder.name })
          : text('Moved "{name}" to root', { name: doc.name })
      )
      setRefreshKey((k) => k + 1)
    } catch (error: unknown) {
      toast.error(
        serviceErrorText(language, fromThrown(error))
          ?? text("Move failed: {error}", {
            error: error instanceof Error ? error.message : text("Unknown error"),
          })
      )
    }
  }, [folders, language, text])

  const handleFolderRowClick = React.useCallback((folderId: string) => {
    setSummaryFilter(null)
    setSelectedFolderId(folderId)
    setPage(1)
  }, [])

  const handleFolderRenameSubmit = React.useCallback(async (folderId: string, nextName: string) => {
    try {
      if (nextName.trim()) {
        await handleRenameFolder(folderId, nextName.trim())
      }
    } finally {
      setEditingFolderId(null)
    }
  }, [handleRenameFolder])

  const bulkCounts = (data: DocumentBulkResult | null, fallback: number) => ({
    succeeded: data?.succeeded ?? 0,
    failed: data?.failed ?? fallback,
  })

  const handleBulkDelete = async () => {
    if (selectedItems.length === 0) return
    try {
      const { data, error } = await documentsService.bulk("delete", selectedItems)
      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Failed to delete documents"))
        return
      }
      const { succeeded, failed } = bulkCounts(data, selectedItems.length)
      if (failed > 0) {
        toast.error(
          text(failed > 1 ? "Failed to delete {count} documents" : "Failed to delete {count} document", {
            count: number(failed),
          })
        )
      }
      if (succeeded > 0) {
        toast.success(
          text(succeeded > 1 ? "Deleted {count} documents" : "Deleted {count} document", {
            count: number(succeeded),
          })
        )
      }
      clearSelection()
      if (succeeded > 0 || failed > 0) setRefreshKey((k) => k + 1)
    } catch {
      toast.error(text("Failed to delete documents"))
    }
  }

  const handleBulkMoveToFolder = async (folderId: string | null, folderName: string) => {
    if (selectedItems.length === 0) return
    try {
      const { data, error } = await documentsService.bulk("update", selectedItems, {
        fields: { folder_id: folderId },
      })
      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Failed to move documents"))
        return
      }
      const { succeeded, failed } = bulkCounts(data, selectedItems.length)
      if (failed > 0) {
        toast.error(
          text(failed > 1 ? "Failed to move {count} documents" : "Failed to move {count} document", {
            count: number(failed),
          })
        )
      }
      if (succeeded > 0) {
        toast.success(
          folderId
            ? text(
                succeeded > 1 ? 'Moved {count} documents to "{folder}"' : 'Moved {count} document to "{folder}"',
                { count: number(succeeded), folder: folderName }
              )
            : text(succeeded > 1 ? "Moved {count} documents to root" : "Moved {count} document to root", {
                count: number(succeeded),
              })
        )
      }
      clearSelection()
      if (succeeded > 0 || failed > 0) setRefreshKey((k) => k + 1)
    } catch {
      toast.error(text("Failed to move documents"))
    }
  }

  const handleBulkEditUpdate = async (updates: Record<string, unknown>) => {
    if (selectedItems.length === 0) return { success: 0, failed: 0 }
    const fields: { document_type?: string | null; folder_id?: string | null } = {}
    if (typeof updates.document_type === "string" && updates.document_type !== "__no_change__") {
      fields.document_type = updates.document_type === "__none__" ? null : updates.document_type
    }
    if (typeof updates.folder_id === "string" && updates.folder_id !== "__no_change__") {
      fields.folder_id = updates.folder_id === "__root__" ? null : updates.folder_id
    }
    if (Object.keys(fields).length === 0) return { success: 0, failed: 0 }
    try {
      const { data, error } = await documentsService.bulk("update", selectedItems, { fields })
      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Failed to update documents"))
        return { success: 0, failed: selectedItems.length }
      }
      const { succeeded, failed } = bulkCounts(data, selectedItems.length)
      // BulkEditSheet renders its own per-batch toast from these counts; refreshing keeps row versions synced.
      if (succeeded > 0 || failed > 0) setRefreshKey((k) => k + 1)
      return { success: succeeded, failed }
    } catch {
      toast.error(text("Failed to update documents"))
      return { success: 0, failed: selectedItems.length }
    }
  }

  const bulkEditFields: BulkEditField[] = React.useMemo(
    () => [
      {
        id: "document_type",
        label: text("Document type"),
        type: "select",
        options: [
          ...DOC_TYPES.map((type) => ({ value: type, label: documentTypeLabel(language, type) })),
          { value: "__none__", label: text("No type (clear)") },
        ],
      },
      {
        id: "folder_id",
        label: text("Folder"),
        type: "select",
        options: [
          { value: "__root__", label: text("Root (no folder)") },
          ...folders.map((folder) => ({ value: folder.id, label: folder.name })),
        ],
      },
    ],
    [folders, language, text]
  )

  type DocumentsTableRow = Document & { documentCount?: number }

  const selectColumns: ColumnDef<DocumentsTableRow>[] = React.useMemo(
    () =>
      !isFoldersView
        ? [
            {
              id: "select",
              header: ({ table }) => (
                <div className="flex items-center justify-center">
                  <Checkbox
                    checked={table.getIsAllPageRowsSelected()}
                    onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
                    aria-label={text("Select all")}
                    className="size-4 rounded-[4px] data-checked:bg-stage-blue data-checked:border-stage-blue data-checked:text-white dark:data-checked:bg-stage-blue data-indeterminate:bg-stage-blue data-indeterminate:border-stage-blue data-indeterminate:text-white"
                  />
                </div>
              ),
              cell: ({ row }) => (
                <div className="flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={row.getIsSelected()}
                    onCheckedChange={(value) => row.toggleSelected(!!value)}
                    aria-label={text("Select row")}
                    className="size-4 rounded-[4px] data-checked:bg-stage-blue data-checked:border-stage-blue data-checked:text-white dark:data-checked:bg-stage-blue"
                  />
                </div>
              ),
              enableSorting: false,
              enableHiding: false,
              size: 28,
            },
          ]
        : [],
    [isFoldersView, text]
  )

  const columns: ColumnDef<DocumentsTableRow>[] = React.useMemo(() => {
    const untitledLabel = text("Untitled")
    const mbUnit = documentSizeUnit("MB", language)
    const kbUnit = documentSizeUnit("KB", language)
    const renameLabel = text("Rename")
    const deleteLabel = text("Delete")
    const moveLabel = text("Move to folder")
    const rootLabel = text("Root (no folder)")
    const noFoldersLabel = text("No folders available")
    const downloadLabel = text("Download")

    return [
    ...selectColumns,
    {
      accessorKey: "name",
      header: text("Name"),
      cell: ({ row }: any) => {
        const isFolder = row.original.type === "Folder"
        const isSelected = isFolder && selectedFolderId === row.original.id

        if (isFolder) {
          return (
            <div
              className="flex items-center gap-3 cursor-pointer"
              onClick={() => handleFolderRowClick(row.original.id)}
            >
              <div
                className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${
                  isSelected ? "bg-primary/20" : "bg-primary/10"
                }`}
              >
                <Folder className="h-4 w-4 text-primary" />
              </div>
              {editingFolderId === row.original.id ? (
                <FolderRenameInput
                  initialName={row.original.name}
                  onCommit={(nextName) => handleFolderRenameSubmit(row.original.id, nextName)}
                  onCancel={() => setEditingFolderId(null)}
                />
              ) : (
                <span
                  className={`font-semibold truncate max-w-[260px] ${
                    isSelected ? "text-primary" : "text-foreground hover:text-primary"
                  }`}
                >
                  <bdi>{row.original.name}</bdi>
                </span>
              )}
              <span className="text-xs text-muted-foreground">
                {applicationPlural(
                  language,
                  row.original.documentCount ?? 0,
                  language === "ar"
                    ? {
                        zero: "لا توجد عناصر",
                        one: "عنصر واحد",
                        two: "عنصران",
                        few: "{count} عناصر",
                        many: "{count} عنصرًا",
                        other: "{count} عنصر",
                      }
                    : { one: "{count} items", other: "{count} items" }
                )}
              </span>
            </div>
          )
        }

        return (
          <div
            className="flex items-center gap-3 cursor-pointer"
            onClick={() => routerRef.current.push(`/documents/${row.original.id}`)}
          >
            <div className="w-8 h-8 rounded-md bg-muted flex items-center justify-center shrink-0">
              <FolderOpen className="h-4 w-4 text-muted-foreground" />
            </div>
            <span className="font-semibold text-foreground hover:text-primary truncate max-w-[260px]">
              <bdi>{row.original.name || untitledLabel}</bdi>
            </span>
          </div>
        )
      },
    },
    {
      accessorKey: "type",
      header: text("Type"),
      cell: ({ row }: any) => {
        const isFolder = row.original.type === "Folder"
        if (isFolder) return <span className="text-muted-foreground">—</span>

        const type = row.original.document_type || row.original.type
        if (!type) return <span className="text-muted-foreground">—</span>
        const badgeClass = getBadgeClasses("document_type", type)
        return (
          <span className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${badgeClass}`}>
            {documentTypeLabel(language, type)}
          </span>
        )
      },
    },
    {
      accessorKey: "size",
      header: text("Size"),
      cell: ({ row }: any) => {
        const isFolder = row.original.type === "Folder"
        if (isFolder) return <span className="text-muted-foreground">—</span>

        const size = row.original.size
        if (!size) return <span className="text-muted-foreground">—</span>
        if (size > 1024 * 1024) {
          return (
            <bdi className="text-muted-foreground">
              {(size / (1024 * 1024)).toFixed(1)} {mbUnit}
            </bdi>
          )
        }
        return (
          <bdi className="text-muted-foreground">
            {(size / 1024).toFixed(1)} {kbUnit}
          </bdi>
        )
      },
    },
    {
      accessorKey: "created_at",
      header: text("Uploaded"),
      cell: ({ row }: any) => {
        try {
          const formatted = formatUploadDateLabel(row.original.created_at, language)
          if (!formatted) return <span className="text-muted-foreground">—</span>
          return (
            <span className="text-muted-foreground whitespace-nowrap">
              {formatted}
            </span>
          )
        } catch {
          return <span className="text-muted-foreground">—</span>
        }
      },
    },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      cell: ({ row }: any) => {
        const isFolder = row.original.type === "Folder"

        if (isFolder) {
          return (
            <div className="flex items-center justify-end gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted opacity-0 group-hover:opacity-100 transition-all"
                onClick={(e) => {
                  e.stopPropagation()
                  setEditingFolderId(row.original.id)
                }}
                title={renameLabel}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/5 opacity-0 group-hover:opacity-100 transition-all"
                onClick={(e) => {
                  e.stopPropagation()
                  handleDeleteFolder(row.original.id)
                }}
                title={deleteLabel}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          )
        }

        return (
          <div className="flex items-center justify-end gap-1">
            <DropdownMenu dir={dir === "rtl" ? "rtl" : undefined}>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-primary hover:bg-primary/5 opacity-0 group-hover:opacity-100 focus:opacity-100 data-[state=open]:opacity-100 transition-all"
                  onClick={(e) => e.stopPropagation()}
                  title={moveLabel}
                  aria-label={moveLabel}
                >
                  <FolderInput className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="min-w-44"
                onClick={(e) => e.stopPropagation()}
              >
                <DropdownMenuLabel>{moveLabel}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={!row.original.folder_id}
                  onClick={() => handleMoveDocument(row.original, null)}
                >
                  {rootLabel}
                </DropdownMenuItem>
                {folders.length === 0 ? (
                  <DropdownMenuItem disabled>{noFoldersLabel}</DropdownMenuItem>
                ) : (
                  folders.map((folder) => (
                    <DropdownMenuItem
                      key={folder.id}
                      disabled={row.original.folder_id === folder.id}
                      onClick={() => handleMoveDocument(row.original, folder.id)}
                    >
                      <bdi>{folder.name}</bdi>
                    </DropdownMenuItem>
                  ))
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-primary hover:bg-primary/5 opacity-0 group-hover:opacity-100 transition-all"
              onClick={(e) => {
                e.stopPropagation()
                handleDownload(row.original)
              }}
              title={downloadLabel}
            >
              <Download className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/5 opacity-0 group-hover:opacity-100 transition-all"
              onClick={(e) => {
                e.stopPropagation()
                handleDelete(row.original)
              }}
              title={deleteLabel}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        )
      },
    },
  ]
  }, [
    selectColumns,
    text,
    language,
    dir,
    folders,
    selectedFolderId,
    editingFolderId,
    handleFolderRowClick,
    handleFolderRenameSubmit,
    handleDeleteFolder,
    handleMoveDocument,
    handleDownload,
    handleDelete,
  ])

  const docTypeOptions = React.useMemo(
    () => DOC_TYPES.map((type) => ({ value: type, label: documentTypeLabel(language, type) })),
    [language]
  )

  const activeFilters: GenericActiveFilter[] = [
    {
      id: "type",
      label: text("Document type"),
      type: "simple-property",
      options: docTypeOptions,
      value: filters.properties["type"] || [],
      onChange: (val) => toggleProperty("type", val),
    },
    {
      id: "createDate",
      label: text("Upload date"),
      type: "date",
      value: filters.dateRanges["createDate"] || "all",
      onChange: (val) => updateDateRange("createDate", val as any),
    },
  ]

  const sidebarConfig: SidebarFilterConfig[] = [
    { id: "name", label: text("Document name"), type: "text" },
    { id: "type", label: text("Document type"), type: "property", options: docTypeOptions },
    { id: "createDate", label: text("Upload date"), type: "date" },
  ]

  const exportColumns = React.useMemo<ExportColumn[]>(
    () => [
      { id: "name", label: text("Name"), visible: true },
      { id: "type", label: text("Type"), visible: true },
      { id: "size", label: text("Size"), visible: true },
      { id: "created_at", label: text("Uploaded"), visible: true },
    ],
    [text]
  )

  const handleExportSlideOver = (_format: ExportFormat, _columnIds: string[], _scope: ExportScope) => {
    toast.info(text("Export is not available yet"))
  }

  const emptyState = (
    <EmptyState
      variant="fancy"
      title={text("No documents yet")}
      description={text("Upload a proposal, contract, invoice, or other business document to get started.")}
      icon={FolderOpen}
      actionLabel={text("Upload document")}
      onAction={() => setIsUploadSheetOpen(true)}
    />
  )

  return (
    <CrmPageLayout lang={language} dir={dir}>
      <CrmPageHeader
        title={text("Documents")}
        icon={<FolderOpen className="h-5 w-5" />}
        actions={
          <div className="flex flex-wrap items-center gap-2 max-w-full">
            <Button
              variant="outline"
              onClick={() => setIsCreateFolderOpen(true)}
              className="h-9 font-bold px-4 gap-2 border-border shadow-sm transition-all active:scale-95"
            >
              <FolderPlus className="h-4 w-4" />
              {text("New folder")}
            </Button>
            <Button
              onClick={() => setIsUploadSheetOpen(true)}
              className="h-9 bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-4 gap-2 border-0 shadow-sm transition-all active:scale-95"
            >
              <Plus className="h-4 w-4" />
              {text("Upload document")}
            </Button>
          </div>
        }
      >
        <CrmTabs
          language={language}
          dir={dir}
          items={tabItems}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onTabClose={handleTabClose}
          onReorder={handleTabReorder}
          onAddTab={handleAddTab}
          onRenameTab={(id, newName) => {
            setTabLabels((prev) => ({ ...prev, [id]: newName }))
            toast.success(text('View renamed to "{name}"', { name: newName }))
          }}
          onColorChangeTab={(id, color) => {
            setTabColors((prev) => ({ ...prev, [id]: color }))
            toast.success(text("Color updated"))
          }}
          className="ms-0"
        />
      </CrmPageHeader>

      <div className="flex flex-col flex-1 min-h-0 border border-border rounded-xl overflow-hidden mx-2 mt-2 shadow-sm">
        <CrmFilterBar
          language={language}
          dir={dir}
          placeholder={text("Search documents...")}
          searchValue={filters.search}
          onSearchChange={updateSearch}
          activeFilters={activeFilters}
          onClearAll={clearAll}
          activeFilterCount={activeFilterCount}
          onAdvancedFilterClick={() => setSidebarOpen(true)}
          onExportClick={() => setExportOpen(true)}
          tableSettings={tableSettings}
          onTableSettingsChange={saveTableSettings}
        />

        {selectedFolderId && (
          <div className="px-4 py-2 border-b border-border bg-muted/30">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedFolderId(null)}
              className="gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              {text("Back to all documents")}
            </Button>
          </div>
        )}

        <CrmPageContent>
          <div className="p-2 flex-1 min-h-0 flex flex-col">
            <div className="bg-background rounded-xl border border-border/60 overflow-hidden shadow-sm flex-1 flex flex-col min-h-0">
              {loading ? (
                <div className="p-6 space-y-4">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : (
                <>
                  <SummaryStatsBar
                    language={language}
                    dir={dir}
                    data={tableData as any}
                    stats={docStats}
                    activeFilter={summaryFilter}
                    onFilterChange={setSummaryFilter}
                  />
                  {/* Separate folders section in root documents view */}
                  {!selectedFolderId && summaryFilter !== "folders" && summaryFilter !== "duplicates" && summaryFilter !== "no_type" && folders.length > 0 && (
                    <div className="p-3 border-b border-border bg-muted/20">
                      <div className="text-xs font-semibold text-muted-foreground mb-2 flex items-center gap-1.5">
                        <Folder className="h-3.5 w-3.5" />
                        <span>{text("Folders ({count})", { count: number(folders.length) })}</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {folders.map((f) => (
                          <button
                            key={f.id}
                            onClick={() => handleFolderRowClick(f.id)}
                            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-accent text-sm font-medium transition-colors shadow-xs group"
                          >
                            <Folder className="h-4 w-4 text-primary shrink-0" />
                            <span className="truncate max-w-[180px]"><bdi>{f.name}</bdi></span>
                            <span className="text-xs text-muted-foreground group-hover:text-foreground">({number(f.document_count ?? 0)})</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <CrmDataTable
                    language={language}
                    dir={dir}
                    columns={columns}
                    data={tableData as any}
                    emptyState={emptyState}
                    tableSettings={tableSettings}
                    hideRowActions
                    selectedIds={isFoldersView ? undefined : selectedIds}
                    onToggleOne={isFoldersView ? undefined : toggleOne}
                    serverPagination={{
                      page,
                      pageSize,
                      total: summaryFilter === "folders" ? folders.length : (meta?.total ?? 0),
                      onPageChange: (newPage) => setPage(newPage),
                      onPageSizeChange: (newPageSize) => {
                        setPageSize(newPageSize)
                        setPage(1)
                      },
                    }}
                    sorting={sorting}
                    onSortingChange={(newSorting) => {
                      setSorting(newSorting)
                      setPage(1)
                    }}
                  />
                </>
              )}
            </div>
          </div>
        </CrmPageContent>
      </div>

      <CrmFilterSidebar
        language={language}
        dir={dir}
        open={sidebarOpen}
        onOpenChange={setSidebarOpen}
        filters={filters}
        config={sidebarConfig}
        onToggleProperty={toggleProperty}
        onUpdateNumber={updateNumber}
        onClearAll={clearAll}
        onAddAdvancedFilter={addAdvancedFilter}
        onRemoveAdvancedFilter={removeAdvancedFilter}
        activeFilterCount={activeFilterCount}
      />

      <UploadDocumentSheet
        open={isUploadSheetOpen}
        onOpenChange={setIsUploadSheetOpen}
        folderId={selectedFolderId}
        language={language}
        dir={dir}
        onSuccess={() => setRefreshKey((k) => k + 1)}
      />

      <CreateFolderModal
        open={isCreateFolderOpen}
        onOpenChange={setIsCreateFolderOpen}
        language={language}
        dir={dir}
        onSuccess={() => setRefreshKey((k) => k + 1)}
      />

      <ExportSlideOver
        language={language}
        dir={dir}
        open={exportOpen}
        onOpenChange={setExportOpen}
        entityLabel="Documents"
        columns={exportColumns}
        totalCount={meta?.total ?? docs.length}
        filteredCount={docs.length}
        selectedCount={isFoldersView ? 0 : count}
        hasActiveFilter={activeFilterCount > 0}
        onExport={handleExportSlideOver}
      />

      {count > 0 && !isFoldersView && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40">
          <BulkActionToolbar
            language={language}
            dir={dir}
            count={count}
            entityName="document"
            onDelete={handleBulkDelete}
            onMoveToFolder={handleBulkMoveToFolder}
            folders={folders}
            onEdit={() => setBulkEditOpen(true)}
            onClear={clearSelection}
          />
        </div>
      )}

      {bulkEditOpen && (
        <BulkEditSheet
          language={language}
          dir={dir}
          open={bulkEditOpen}
          onClose={() => setBulkEditOpen(false)}
          onSaved={() => {
            clearSelection()
            setRefreshKey((k) => k + 1)
          }}
          entityName="document"
          count={count}
          fields={bulkEditFields}
          onBulkUpdate={handleBulkEditUpdate}
        />
      )}

      <Modal.Modal
        dir={dir}
        active={deleteTarget !== null}
        onClickOutside={() => {
          if (!deleting) setDeleteTarget(null)
        }}
      >
        <Modal.Body>
          <Modal.Header>
            <Modal.Title>
              {deleteTarget?.kind === "folder" ? text("Delete folder") : text("Delete document")}
            </Modal.Title>
            <Modal.Subtitle>
              {deleteTarget?.kind === "folder"
                ? text('Delete folder "{name}"? Documents in this folder will be moved to the root level.', {
                    name: deleteTarget.folder.name,
                  })
                : deleteTarget
                  ? text('Are you sure you want to delete "{name}"?', { name: deleteTarget.doc.name })
                  : ""}
            </Modal.Subtitle>
          </Modal.Header>
          <p className="text-sm text-muted-foreground">
            {deleteTarget?.kind === "folder"
              ? text("This removes the folder only; documents inside remain in the workspace root.")
              : text("This action cannot be undone.")}
          </p>
        </Modal.Body>

        <Modal.Actions>
          <Modal.Action
            type="secondary"
            disabled={deleting}
            onClick={() => setDeleteTarget(null)}
          >
            {text("Cancel")}
          </Modal.Action>
          <Modal.Action
            type="error"
            loading={deleting}
            onClick={handleConfirmDelete}
          >
            {text("Delete")}
          </Modal.Action>
        </Modal.Actions>
      </Modal.Modal>
    </CrmPageLayout>
  )
}
