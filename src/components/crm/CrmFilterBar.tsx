"use client"

import * as React from "react"
import {
  Search, Settings, ChevronDown, Plus, Filter, ArrowUpDown,
  Copy, LayoutGrid, Columns2, Sliders, X, Download,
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
import { CrmFilterChipRow } from "./CrmFilterChipRow"
import {
  TableSettingsDialog,
  TableSettings,
  loadTableSettings,
  saveTableSettings,
} from "@/components/crm/TableSettingsDialog"
import { displayText, type CrmDisplayProps } from "@/lib/application-i18n"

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
  moreFilters?: { category: string, items: { id: string, name: string, type: string }[] }[]
  /** Opt in after this screen connects every offered filter to its query engine. */
  enableMoreFilters?: boolean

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
  language,
  dir,
}: CrmFilterBarProps) {
  const text = (value: string, params?: Record<string, string | number>) => displayText({ language }, value, params)
  const [tableSettingsOpen, setTableSettingsOpen] = React.useState(false)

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
