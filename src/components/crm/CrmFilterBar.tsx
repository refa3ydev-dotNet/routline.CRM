"use client"

import * as React from "react"
import {
  Search, Settings, ChevronDown, Plus, ArrowUpDown,
  Copy, LayoutGrid, Columns2, Sliders, X, Download,
  Pencil, GripVertical, Trash2, Calendar, Hash, CheckSquare, ListFilter, ChevronLeft as BackIcon,
} from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { CrmFilterChipRow } from "./CrmFilterChipRow"
import {
  TableSettingsDialog,
  TableSettings,
  loadTableSettings,
  saveTableSettings,
} from "@/components/crm/TableSettingsDialog"
import { displayText, type CrmDisplayProps } from "@/lib/application-i18n"

export interface MoreFilterItem {
  id: string
  name: string
  type: string
  /** When false, rendered disabled with `reason` and cannot be added as a quick filter. */
  available?: boolean
  reason?: string | null
}

export interface MoreFilterCategory {
  category: string
  items: MoreFilterItem[]
}

export interface GenericActiveFilter {
  id: string
  label: string
  type: "searchable-property" | "simple-property" | "date" | "text" | "number" | "check" | "arrows" | "generic"
  options?: (string | { value: string, label: string, color?: string })[]
  value: unknown
  onChange: (val: any) => void
  disabled?: boolean
  reason?: string
}

interface CrmFilterBarProps extends CrmDisplayProps {
  // Search
  onSearchChange?: (value: string) => void
  searchValue?: string

  // The generic active filters configuration
  activeFilters?: GenericActiveFilter[]

  // Dynamic pinning
  pinnedFilterIds?: string[]
  onAddPinnedFilter?: (id: string, label: string) => void
  onRemovePinnedFilter?: (id: string) => void

  onClearAll?: () => void
  activeFilterCount?: number

  // Advanced filters sidebar
  onAdvancedFilterClick?: () => void

  // Columns management
  onEditColumnsClick?: () => void

  // View mode
  viewMode?: "table" | "board"
  onViewModeChange?: (mode: "table" | "board") => void
  className?: string
  placeholder?: string
  moreFilters?: MoreFilterCategory[]
  /** Opt in after this screen connects every offered filter to its query engine. */
  enableMoreFilters?: boolean
  /**
   * Opt in to render the capability-aware More menu directly in CrmFilterBar: unavailable items
   * stay disabled with their server reason, and an "Advanced filters" entry opens the sidebar.
   * Omitted by other screens so their existing CrmFilterChipRow behavior stays unchanged.
   */
  capabilityAwareMoreMenu?: boolean

  // Pipeline filter (only shown in Deals)
  showPipelineFilter?: boolean
  pipelines?: { id: string; name: string; is_default?: boolean }[]
  selectedPipelineId?: string
  onPipelineChange?: (pipelineId?: string) => void

  // Table settings
  tableSettings?: TableSettings
  onTableSettingsChange?: (settings: TableSettings) => void

  // Export
  onExportClick?: () => void

  // Visibility toggles
  hideTableSettings?: boolean
  hideCopyButton?: boolean
  /** Language code for the bar chrome; absent keeps English. */
  language?: string
  /** Explicit direction; the dropdown and the settings sheet render in portals. */
  dir?: 'ltr' | 'rtl'
}

export function CrmFilterBar({
  onSearchChange,
  searchValue = "",
  activeFilters,
  pinnedFilterIds = [],
  onAddPinnedFilter,
  onRemovePinnedFilter,
  onClearAll,
  activeFilterCount = 0,
  onAdvancedFilterClick,
  onEditColumnsClick,
  viewMode = "table",
  onViewModeChange,
  className,
  placeholder = "Search",
  showPipelineFilter = false,
  pipelines,
  selectedPipelineId,
  onPipelineChange,
  tableSettings,
  onTableSettingsChange,
  onExportClick,
  hideTableSettings,
  hideCopyButton,
  moreFilters,
  enableMoreFilters = false,
  capabilityAwareMoreMenu = false,
  language,
  dir,
}: CrmFilterBarProps) {
  const text = (value: string, params?: Record<string, string | number>) => displayText({ language }, value, params)
  const [tableSettingsOpen, setTableSettingsOpen] = React.useState(false)
  const [moreOpen, setMoreOpen] = React.useState(false)
  const [editMoreFiltersView, setEditMoreFiltersView] = React.useState(false)
  const [moreSearchQuery, setMoreSearchQuery] = React.useState("")

  const capabilityMoreGroups = React.useMemo(() => {
    if (!capabilityAwareMoreMenu || !enableMoreFilters) return []
    const query = moreSearchQuery.trim().toLowerCase()
    const pinnedSet = new Set(pinnedFilterIds)
    return (moreFilters ?? [])
      .map(group => {
        const matching = group.items.filter(item => {
          if (pinnedSet.has(item.id)) return false
          if (!query) return true
          return item.name.toLowerCase().includes(query)
            || (item.reason ?? "").toLowerCase().includes(query)
        })
        const availableItems = matching.filter(item => item.available !== false)
        const unavailableItems = matching.filter(item => item.available === false)
        return {
          category: group.category,
          items: [...availableItems, ...unavailableItems],
          hasAvailable: availableItems.length > 0,
        }
      })
      .filter(group => group.items.length > 0)
      .sort((a, b) => Number(b.hasAvailable) - Number(a.hasAvailable))
  }, [capabilityAwareMoreMenu, enableMoreFilters, moreFilters, moreSearchQuery, pinnedFilterIds])

  return (
    <div className={cn("flex flex-col bg-background border-b border-border shrink-0", className)}>
      {/* Row 1: Search and Action buttons */}
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border flex-wrap">
        <div className="relative flex-1 min-w-0 max-w-[420px]">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={text(placeholder)}
            value={searchValue}
            className="ps-9 pe-8 h-9 rounded-full border-border bg-background text-[13px] focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:border-primary/40 transition-colors"
            onChange={(e) => onSearchChange?.(e.target.value)}
          />
          {searchValue && (
            <button
              onClick={() => onSearchChange?.("")}
              className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 ms-auto flex-wrap">
          {onViewModeChange ? (
            <DropdownMenu dir={dir}>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 px-3 font-medium text-[13px] border-border rounded-lg gap-1.5 min-w-[130px] justify-between hover:bg-muted/60 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    {viewMode === "table" ? (
                      <LayoutGrid className="h-3.5 w-3.5" />
                    ) : (
                      <Columns2 className="h-3.5 w-3.5" />
                    )}
                    {viewMode === "table" ? text("Table view") : text("Board view")}
                  </div>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-[180px] p-1 shadow-xl border-border">
                <DropdownMenuItem
                  className={cn(
                    "flex items-center gap-2.5 px-3 py-2 text-[13px] cursor-pointer rounded-sm",
                    viewMode === "table" && "bg-muted/50 font-bold"
                  )}
                  onClick={() => onViewModeChange("table")}
                >
                  <LayoutGrid className="h-4 w-4 text-muted-foreground" />
                  {text('Table view')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={cn(
                    "flex items-center gap-2.5 px-3 py-2 text-[13px] cursor-pointer rounded-sm",
                    viewMode === "board" && "bg-muted/50 font-bold"
                  )}
                  onClick={() => onViewModeChange("board")}
                >
                  <Columns2 className="h-4 w-4 text-muted-foreground" />
                  {text('Board view')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}

          {!hideTableSettings && (
            <Button aria-label={text('Table settings')} variant="outline" size="icon" className="h-9 w-9 border-border rounded-lg hover:bg-muted/60 transition-colors" onClick={() => setTableSettingsOpen(true)}>
              <Settings className="h-4 w-4 text-muted-foreground" />
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            className="h-9 px-3 font-medium text-[13px] border-border rounded-lg gap-1.5 hover:bg-muted/60 transition-colors"
            onClick={onEditColumnsClick}
          >
            <Columns2 className="h-3.5 w-3.5 text-muted-foreground" />
            {text('Edit columns')}
          </Button>

          {showPipelineFilter && (
            pipelines && onPipelineChange ? (
              <DropdownMenu dir={dir}>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 px-3 font-medium text-[13px] border-border rounded-lg gap-1.5 hidden md:inline-flex hover:bg-muted/60 transition-colors"
                  >
                    <span className="truncate max-w-[140px]">
                      {selectedPipelineId
                        ? (pipelines.find(p => p.id === selectedPipelineId)?.name ?? text('All Pipelines'))
                        : text('All Pipelines')}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[200px] p-1 shadow-xl border-border">
                  <DropdownMenuItem
                    className={cn(
                      "flex items-center px-3 py-2 text-[13px] cursor-pointer rounded-sm",
                      !selectedPipelineId && "bg-muted/50 font-bold"
                    )}
                    onClick={() => onPipelineChange(undefined)}
                  >
                    {text('All Pipelines')}
                  </DropdownMenuItem>
                  {pipelines.map((p) => (
                    <DropdownMenuItem
                      key={p.id}
                      className={cn(
                        "flex items-center px-3 py-2 text-[13px] cursor-pointer rounded-sm",
                        selectedPipelineId === p.id && "bg-muted/50 font-bold"
                      )}
                      onClick={() => onPipelineChange(p.id)}
                    >
                      <span className="truncate">{p.name}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="h-9 px-3 font-medium text-[13px] border-border rounded-lg gap-1.5 hidden md:inline-flex hover:bg-muted/60 transition-colors"
              >
                {text('All Pipelines')}
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </Button>
            )
          )}

          <Button
            variant="secondary"
            size="sm"
            onClick={onAdvancedFilterClick}
            className={cn(
              "h-9 px-3 font-semibold text-[13px] gap-1.5 rounded-lg transition-all",
              activeFilterCount > 0
                ? "bg-primary/10 text-primary border border-primary/30 hover:bg-primary/20"
                : "bg-secondary/80 text-foreground border-border hover:bg-secondary dark:bg-accent dark:text-foreground dark:border-accent dark:hover:bg-accent/80"
            )}
          >
            <Sliders className="h-3.5 w-3.5" />
            {text('Filters')}
            {activeFilterCount > 0 && (
              <span className="inline-flex items-center justify-center h-4 min-w-4 px-1 rounded bg-primary text-primary-foreground text-[10px] font-bold">
                {activeFilterCount}
              </span>
            )}
          </Button>

          <Button
            variant="outline"
            size="sm"
            className="h-9 px-3 font-medium text-[13px] border-border rounded-lg gap-1.5 hover:bg-muted/60 transition-colors"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            {text('Sort')}
          </Button>

          {/* A page without an export handler (or a reader without the grant) gets no dead button. */}
          {onExportClick && (
            <Button
              variant="outline"
              size="sm"
              className="h-9 px-3 font-medium text-[13px] border-border rounded-lg gap-1.5 hidden sm:inline-flex hover:bg-muted/60 transition-colors"
              onClick={onExportClick}
            >
              <Download className="h-3.5 w-3.5" />
              {text('Export')}
            </Button>
          )}

          {!hideCopyButton && (
            <Button variant="outline" size="icon" className="h-9 w-9 border-border rounded-lg hidden sm:inline-flex hover:bg-muted/60 transition-colors">
              <Copy className="h-4 w-4 text-muted-foreground" />
            </Button>
          )}

          <Button
            disabled
            variant="outline"
            size="sm"
            className="h-9 px-4 font-medium text-[13px] border-border rounded-lg text-muted-foreground hidden sm:inline-flex"
          >
            {text('Save')}
          </Button>
        </div>
      </div>

      {/* Row 2: Quick Filters */}
      {capabilityAwareMoreMenu ? (
        <div className="flex items-center gap-2 px-4 py-2.5 overflow-x-auto">
          <CrmFilterChipRow
            activeFilters={activeFilters}
            pinnedFilterIds={pinnedFilterIds}
            onAddPinnedFilter={onAddPinnedFilter}
            onRemovePinnedFilter={onRemovePinnedFilter}
            onClearAll={onClearAll}
            activeFilterCount={activeFilterCount}
            onAdvancedFilterClick={onAdvancedFilterClick}
            moreFilters={[]}
            showMoreButton={false}
            className="px-0 py-0 flex-1 min-w-0"
            language={language}
            dir={dir}
          />
          {enableMoreFilters && (
            <Popover
              open={moreOpen}
              onOpenChange={(open) => {
                setMoreOpen(open)
                if (!open) {
                  setEditMoreFiltersView(false)
                  setMoreSearchQuery("")
                }
              }}
            >
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-1.5 h-9 px-3 rounded-lg border border-dashed border-border text-[13px] font-medium text-primary hover:text-primary/80 hover:bg-primary/5 transition-colors shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {text('More')}
                </button>
              </PopoverTrigger>
              <PopoverContent
                dir={dir}
                className="w-[380px] p-0 rounded-sm shadow-xl mt-1 flex flex-col border-border overflow-hidden"
                align="start"
              >
                {editMoreFiltersView ? (
                  <div className="flex flex-col">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                      <button
                        type="button"
                        onClick={() => setEditMoreFiltersView(false)}
                        className="flex items-center gap-1 text-[13px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <BackIcon className={cn("h-3.5 w-3.5", dir === "rtl" && "rotate-180")} /> {text('Back')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditMoreFiltersView(false)}
                        className="flex items-center gap-1 text-[13px] font-semibold text-primary hover:text-primary/80 transition-colors"
                      >
                        <Plus className="h-3.5 w-3.5" /> {text('Add')}
                      </button>
                    </div>

                    <div className="px-4 pt-4 pb-3">
                      <h3 className="text-[15px] font-bold text-foreground tracking-tight mb-3">{text('Edit quick filters')}</h3>
                      <div className="flex flex-wrap gap-2">
                        {(activeFilters ?? []).map((f) => (
                          <div
                            key={f.id}
                            className="flex items-center gap-1.5 bg-background border border-border rounded-sm px-2 py-1.5 text-[12px] font-medium text-foreground shadow-sm group"
                          >
                            <GripVertical className="h-3.5 w-3.5 text-muted-foreground cursor-grab shrink-0" />
                            <span className="truncate max-w-[90px]">{f.label}</span>
                            <button
                              type="button"
                              aria-label={text('Remove')}
                              onClick={() => onRemovePinnedFilter?.(f.id)}
                              className="ms-0.5 h-4 w-4 rounded-full flex items-center justify-center hover:border-border bg-background transition-colors shrink-0"
                            >
                              <X className="h-2.5 w-2.5 text-muted-foreground" />
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => setEditMoreFiltersView(false)}
                          className="flex items-center gap-1 border border-dashed border-border rounded-sm px-2.5 py-1.5 text-[12px] font-medium text-primary hover:bg-muted/50 cursor-pointer transition-colors"
                        >
                          <Plus className="h-3 w-3" /> {text('Add quick filter')}
                        </button>
                      </div>
                    </div>

                    {onClearAll && (
                      <div className="border-t border-border px-4 py-3">
                        <button
                          type="button"
                          onClick={onClearAll}
                          className="flex items-center gap-2 text-[13px] font-semibold text-foreground hover:text-destructive transition-colors group"
                        >
                          <Trash2 className="h-4 w-4 text-muted-foreground group-hover:text-destructive transition-colors" />
                          {text('Delete all quick filters')}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col bg-muted/80 border-b border-border shrink-0">
                      <div className="flex justify-center p-2.5 border-b border-border">
                        <button
                          type="button"
                          onClick={() => setEditMoreFiltersView(true)}
                          className="flex items-center gap-1.5 text-[13px] font-semibold text-primary hover:text-primary/80 hover:underline underline-offset-2"
                        >
                          <Pencil className="h-3.5 w-3.5" /> {text('Edit quick filters')}
                        </button>
                      </div>
                      <div className="px-4 py-3 pb-4">
                        <h3 className="text-[14px] font-bold text-foreground mb-3 tracking-tight">{text('Add a quick filter')}</h3>
                        <div className="relative">
                          <Input
                            placeholder={text('Search')}
                            value={moreSearchQuery}
                            onChange={(e) => setMoreSearchQuery(e.target.value)}
                            className="h-9 rounded-full ps-4 pe-10 border-border focus-visible:ring-1 focus-visible:ring-primary focus-visible:border-primary bg-background"
                          />
                          <Search className="absolute end-3.5 top-2 h-5 w-5 text-muted-foreground" />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col py-2 max-h-[350px] overflow-y-auto">
                      {capabilityMoreGroups.length === 0 ? (
                        <p className="px-5 py-4 text-[13px] text-muted-foreground text-center">
                          {text('No results')}
                        </p>
                      ) : (
                        capabilityMoreGroups.map((group) => (
                          <div key={group.category} className="flex flex-col pb-4 last:pb-2">
                            <h4 className="px-5 py-2 text-[14px] font-bold text-foreground tracking-tight">
                              {group.category}
                            </h4>
                            {group.items.map((item) => {
                              const isUnavailable = item.available === false
                              const reasonText = item.reason ?? text('This field has no query data source yet.')
                              const typeIcon = item.type === "text"
                                ? <span className="text-[11px] font-medium tracking-tighter">Abc</span>
                                : item.type === "date"
                                  ? <Calendar className="h-[15px] w-[15px] stroke-[1.5]" />
                                  : item.type === "number"
                                    ? <Hash className="h-[15px] w-[15px] stroke-[1.5]" />
                                    : item.type === "property"
                                      ? <ListFilter className="h-[15px] w-[15px] stroke-[1.5]" />
                                      : <CheckSquare className="h-[15px] w-[15px] stroke-[1.5]" />
                              if (isUnavailable) {
                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    disabled
                                    aria-disabled="true"
                                    title={reasonText}
                                    className="w-full text-start flex items-start px-5 py-2 opacity-60 cursor-not-allowed"
                                  >
                                    <div className="w-5 flex shrink-0 justify-center me-3 mt-0.5 text-muted-foreground">
                                      {typeIcon}
                                    </div>
                                    <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-[13px] text-muted-foreground truncate">{item.name}</span>
                                        <span className="text-[10px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded shrink-0">
                                          {text('Unavailable')}
                                        </span>
                                      </div>
                                      <span className="text-[11px] text-muted-foreground leading-4">
                                        {reasonText}
                                      </span>
                                    </div>
                                  </button>
                                )
                              }
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => {
                                    onAddPinnedFilter?.(item.id, item.name)
                                    setMoreOpen(false)
                                    setMoreSearchQuery("")
                                  }}
                                  className="w-full text-start flex items-center px-5 py-2 hover:bg-muted/50 cursor-pointer transition-colors"
                                >
                                  <div className="w-5 flex shrink-0 justify-center me-3 text-muted-foreground">
                                    {typeIcon}
                                  </div>
                                  <span className="text-[13px] text-foreground truncate">{item.name}</span>
                                </button>
                              )
                            })}
                          </div>
                        ))
                      )}
                    </div>

                    {onAdvancedFilterClick && (
                      <div className="border-t border-border px-4 py-2.5 bg-muted/40 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setMoreOpen(false)
                            setMoreSearchQuery("")
                            onAdvancedFilterClick()
                          }}
                          className="w-full flex items-center justify-center gap-2 py-1.5 rounded-md text-[13px] font-semibold text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                        >
                          <Sliders className="h-3.5 w-3.5" />
                          {text('Advanced filters')}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </PopoverContent>
            </Popover>
          )}
        </div>
      ) : (
        <CrmFilterChipRow
          activeFilters={activeFilters}
          pinnedFilterIds={pinnedFilterIds}
          onAddPinnedFilter={onAddPinnedFilter}
          onRemovePinnedFilter={onRemovePinnedFilter}
          onClearAll={onClearAll}
          activeFilterCount={activeFilterCount}
          onAdvancedFilterClick={onAdvancedFilterClick}
          moreFilters={enableMoreFilters ? moreFilters ?? [] : []}
          language={language}
          dir={dir}
        />
      )}

      <TableSettingsDialog
        open={tableSettingsOpen}
        onOpenChange={setTableSettingsOpen}
        settings={tableSettings || loadTableSettings()}
        onSettingsChange={onTableSettingsChange || saveTableSettings}
        language={language}
        dir={dir}
      />
    </div>
  )
}
