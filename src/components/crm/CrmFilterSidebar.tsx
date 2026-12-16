"use client"

import * as React from "react"
import { X, Search, ChevronDown, ChevronRight, Plus, Trash2, SlidersHorizontal } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  VisuallyHidden,
} from "@/components/ui/sheet"
import type { GenericCrmFilters, AdvancedFilter, DateRangeFilter, CustomDateRange } from "@/hooks/use-crm-filters"
import { displayText, type CrmDisplayProps } from "@/lib/application-i18n"
import { filterOperatorLabel, dateRangeLabel } from "@/lib/crm-filter-labels"

export interface SidebarFilterConfig {
  id: string
  label: string
  type: "text" | "property" | "number" | "date" | "check" | "link" | "fx" | "arrows" | "code"
  options?: (string | { value: string; label: string })[] // For 'property' type
  /** False when the server has no data source for this filter; the row then reports `reason` instead. */
  available?: boolean
  reason?: string | null
  /** False when a custom-filter entry would be dropped by the query builder; the row stays usable. */
  addable?: boolean
}

export interface SidebarFilterCategory {
  category: string
  items: SidebarFilterConfig[]
}

interface CrmFilterSidebarProps extends CrmDisplayProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  filters: GenericCrmFilters
  config: SidebarFilterConfig[] | SidebarFilterCategory[]
  onToggleProperty: (propertyId: string, value: string) => void
  onUpdateNumber: (propertyId: string, bound: "min" | "max", value: string) => void
  /** Text and quick-date editors; when absent (other modules) those rows stay hidden as before. */
  onUpdateText?: (propertyId: string, value: string) => void
  onUpdateDate?: (propertyId: string, value: DateRangeFilter) => void
  /** Opt-in custom calendar date range editor (from/to); absent keeps presets-only behavior. */
  onUpdateCustomDateRange?: (propertyId: string, bound: "from" | "to", value: string) => void
  onClearAll: () => void
  onAddAdvancedFilter: (filter: Omit<AdvancedFilter, "id">) => void
  onRemoveAdvancedFilter: (id: string) => void
  activeFilterCount: number
  /** Inventory the server cannot answer for yet, listed with its reason instead of being hidden. */
  unavailableConfig?: SidebarFilterCategory[]
}

/**
 * Quick ranges the list endpoint resolves on the server. Custom range is added only when the caller
 * opts in via `onUpdateCustomDateRange`, keeping every other module's preset list unchanged.
 */
const DATE_OPTIONS = [
  { value: "all", label: "All time" },
  { value: "today", label: "Today" },
  { value: "this_week", label: "This week" },
  { value: "this_month", label: "This month" },
  { value: "last_30", label: "Last 30 days" },
  { value: "last_90", label: "Last 90 days" },
]

function formatDateChipValue(
  range: DateRangeFilter,
  custom: CustomDateRange | undefined,
  language: string | undefined,
  text: DisplayText
): string {
  if (range === "custom") {
    const from = custom?.from?.trim()
    const to = custom?.to?.trim()
    if (from && to) return text("From {from} to {to}", { from, to })
    if (from) return text("From {date}", { date: from })
    if (to) return text("Until {date}", { date: to })
  }
  return dateRangeLabel(language ?? "en", range)
}

/**
 * A text or check filter stores the option's own text, while an id-backed option list (lifecycle
 * stages) stores an id. The chip shows the label either way, never the raw id.
 */
const optionLabel = (conf: SidebarFilterConfig | null | undefined, value: string) => {
  if (!conf?.options) return value
  for (const option of conf.options)
    if (typeof option !== "string" && option.value === value) return option.label
  return value
}

type DisplayText = (value: string, params?: Record<string, string | number>) => string

const FilterItemRow = ({
  conf,
  filters,
  onToggleProperty,
  onUpdateNumber,
  onUpdateText,
  onUpdateDate,
  onUpdateCustomDateRange,
  text
}: {
  conf: SidebarFilterConfig,
  filters: GenericCrmFilters,
  onToggleProperty: (id: string, val: string) => void,
  onUpdateNumber: (id: string, bound: "min" | "max", val: string) => void,
  onUpdateText?: (id: string, val: string) => void,
  onUpdateDate?: (id: string, val: DateRangeFilter) => void,
  onUpdateCustomDateRange?: (id: string, bound: "from" | "to", val: string) => void,
  text: DisplayText
}) => {
  // A filter with no data source stays visible as its own section, but it must not look operable:
  // a control that changes nothing is the failure mode this row exists to prevent.
  if (conf.available === false) {
    return (
      <FilterSection key={conf.id} title={conf.label} defaultOpen={false}>
        <p className="text-[12px] text-muted-foreground leading-5">
          {conf.reason ?? text("This field has no query data source yet.")}
        </p>
      </FilterSection>
    )
  }
  if (conf.type === "text" && onUpdateText) {
    return (
      <FilterSection key={conf.id} title={conf.label} defaultOpen={false}>
        <Input
          aria-label={text("{label} contains", { label: conf.label })}
          placeholder={text("Contains...")}
          value={filters.properties[conf.id]?.[0] ?? ""}
          onChange={(event) => onUpdateText(conf.id, event.target.value)}
          className="h-8 text-[13px] border-border focus-visible:ring-0 focus-visible:border-primary"
        />
      </FilterSection>
    )
  }
  if (conf.type === "date" && onUpdateDate) {
    const selectedRange = filters.dateRanges[conf.id] ?? "all"
    const customRange = filters.customDateRanges?.[conf.id]
    const fromVal = customRange?.from ?? ""
    const toVal = customRange?.to ?? ""
    const inverted = Boolean(fromVal && toVal && fromVal > toVal)
    const options = onUpdateCustomDateRange
      ? [...DATE_OPTIONS, { value: "custom", label: "Custom range" }]
      : DATE_OPTIONS
    return (
      <FilterSection key={conf.id} title={conf.label} defaultOpen={false}>
        <div className="flex flex-col gap-2">
          <select
            aria-label={conf.label}
            value={selectedRange}
            onChange={(event) => onUpdateDate(conf.id, event.target.value as DateRangeFilter)}
            className="h-8 w-full rounded-md border border-border bg-background px-2 text-[13px] text-foreground"
          >
            {options.map(option => (
              <option key={option.value} value={option.value}>{text(option.label)}</option>
            ))}
          </select>
          {onUpdateCustomDateRange && selectedRange === "custom" && (
            <div className="flex flex-col gap-2 pt-1">
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{text("From")}</span>
                  <Input
                    type="date"
                    aria-label={text("{label} from", { label: conf.label })}
                    value={fromVal}
                    max={toVal || undefined}
                    onChange={(event) => onUpdateCustomDateRange(conf.id, "from", event.target.value)}
                    className="h-8 text-[12px] border-border focus-visible:ring-0 focus-visible:border-primary"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{text("To")}</span>
                  <Input
                    type="date"
                    aria-label={text("{label} to", { label: conf.label })}
                    value={toVal}
                    min={fromVal || undefined}
                    onChange={(event) => onUpdateCustomDateRange(conf.id, "to", event.target.value)}
                    className="h-8 text-[12px] border-border focus-visible:ring-0 focus-visible:border-primary"
                  />
                </label>
              </div>
              {inverted && (
                <p role="alert" className="text-[11px] text-destructive">
                  {text("End date must be on or after start date")}
                </p>
              )}
            </div>
          )}
        </div>
      </FilterSection>
    )
  }
  if (conf.type === "property" && conf.options) {
    return (
      <FilterSection key={conf.id} title={conf.label}>
        <PropertyFilterSection
          options={conf.options}
          selected={filters.properties[conf.id] || []}
          onToggle={(val) => onToggleProperty(conf.id, val)}
          text={text}
        />
      </FilterSection>
    )
  }
  if (conf.type === "number") {
    const numState = filters.numbers[conf.id] || { min: "", max: "" }
    return (
      <FilterSection key={conf.id} title={conf.label} defaultOpen={false}>
        <AmountFilterSection
          min={numState.min}
          max={numState.max}
          onChange={(bound, val) => onUpdateNumber(conf.id, bound, val)}
          text={text}
        />
      </FilterSection>
    )
  }

  // For types like check, fx, arrows, code, link - treat as property for now or simple toggle
  if (["check", "fx", "arrows", "code", "link"].includes(conf.type)) {
    return (
      <FilterSection key={conf.id} title={conf.label} defaultOpen={false}>
        <div className="px-5 py-2">
          <label className="flex items-center gap-2 cursor-pointer group">
            <input
              type="checkbox"
              className="rounded border-border text-primary focus:ring-primary"
              checked={(filters.properties[conf.id] || []).includes("true")}
              onChange={(e) => onToggleProperty(conf.id, e.target.checked ? "true" : "false")}
            />
            <span className="text-sm text-muted-foreground group-hover:text-foreground transition-colors">{text("Enabled")}</span>
          </label>
        </div>
      </FilterSection>
    )
  }

  return null
}

const FilterSection = ({
  title,
  children,
  defaultOpen = true
}: {
  title: string,
  children: React.ReactNode,
  defaultOpen?: boolean
}) => {
  const [open, setOpen] = React.useState(defaultOpen)
  return (
    <div className="border-b border-border last:border-0">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center justify-between w-full px-5 py-3.5 text-start hover:bg-muted/50 transition-colors"
      >
        <span className="text-[13px] font-bold text-foreground">{title}</span>
        <ChevronRight className={cn("h-4 w-4 text-muted-foreground transition-transform", open && "rotate-90")} />
      </button>
      {open && <div className="px-5 pb-4">{children}</div>}
    </div>
  )
}

function PropertyFilterSection({ options, selected, onToggle, text }: {
  options: (string | { value: string; label: string })[]
  selected: string[]
  onToggle: (val: string) => void
  text: DisplayText
}) {
  const [search, setSearch] = React.useState("")
  const filtered = options.filter((o) => (typeof o === "string" ? o : o.label).toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="flex flex-col gap-2">
      {options.length > 5 && (
        <div className="relative">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder={text("Search...")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ps-8 h-8 text-[13px] border-border focus-visible:ring-0 focus-visible:border-primary rounded-md"
          />
        </div>
      )}
      <div className="flex flex-col gap-0.5 max-h-[200px] overflow-y-auto">
        {filtered.map((opt) => {
          const value = typeof opt === "string" ? opt : opt.value
          const label = typeof opt === "string" ? opt : opt.label
          return <label key={value} className="flex items-center gap-3 px-1 py-1.5 hover:bg-muted/50 rounded-md cursor-pointer">
            <Checkbox
              checked={selected.includes(value)}
              onCheckedChange={() => onToggle(value)}
              className="h-4 w-4 rounded-sm border-border data-[state=checked]:bg-primary data-[state=checked]:border-primary"
            />
            <span className="text-[13px] text-foreground font-medium truncate">{label}</span>
          </label>
        })}
        {filtered.length === 0 && (
          <p className="text-[12px] text-muted-foreground py-2 text-center">{text("No options found")}</p>
        )}
      </div>
    </div>
  )
}

function AmountFilterSection({ min, max, onChange, text }: {
  min: string
  max: string
  onChange: (bound: "min" | "max", val: string) => void
  text: DisplayText
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1 block">{text("Min")}</label>
          <Input
            placeholder={text("e.g. 10,000")}
            value={min}
            onChange={(e) => onChange("min", e.target.value)}
            className="h-8 text-[13px] border-border focus-visible:ring-0 focus-visible:border-primary"
          />
        </div>
        <div className="flex-1">
          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1 block">{text("Max")}</label>
          <Input
            placeholder={text("e.g. 1,000,000")}
            value={max}
            onChange={(e) => onChange("max", e.target.value)}
            className="h-8 text-[13px] border-border focus-visible:ring-0 focus-visible:border-primary"
          />
        </div>
      </div>
    </div>
  )
}

function AddFilterSection({ config, onAdd, text }: {
  config: SidebarFilterConfig[],
  onAdd: (filter: Omit<AdvancedFilter, "id">) => void,
  text: DisplayText
}) {
  const [search, setSearch] = React.useState("")
  const filtered = config.filter((p) =>
    p.available !== false && p.addable !== false && p.label.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          placeholder={text("Search properties...")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="ps-8 h-8 text-[13px] border-border focus-visible:ring-0 focus-visible:border-primary rounded-md"
        />
      </div>
      <div className="flex flex-col gap-0.5 max-h-[180px] overflow-y-auto">
        {filtered.map((prop) => (
          <button
            key={prop.id}
            onClick={() =>
              onAdd({
                property: prop.id,
                operator: "is_known", // Default to simple operator for generic behavior
                value: "",
              })
            }
            className="flex items-center gap-3 px-2 py-2 hover:bg-muted/50 rounded-md text-start transition-colors group"
          >
            <Plus className="h-3.5 w-3.5 text-primary shrink-0" />
            <span className="text-[13px] text-foreground group-hover:text-foreground font-medium">{prop.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export function CrmFilterSidebar({
  open,
  onOpenChange,
  filters,
  config,
  onToggleProperty,
  onUpdateNumber,
  onUpdateText,
  onUpdateDate,
  onUpdateCustomDateRange,
  onClearAll,
  onAddAdvancedFilter,
  onRemoveAdvancedFilter,
  activeFilterCount,
  unavailableConfig,
  language,
  dir,
}: CrmFilterSidebarProps) {
  const text = React.useCallback(
    (value: string, params?: Record<string, string | number>) => displayText({ language }, value, params),
    [language]
  )
  const [filterSearch, setFilterSearch] = React.useState("")
  const unavailableCount = unavailableConfig?.reduce((sum, group) => sum + group.items.length, 0) ?? 0

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        dir={dir}
        side={dir === "rtl" ? "left" : "right"}
        showCloseButton={false}
        className="w-full sm:max-w-[400px] p-0 flex flex-col gap-0 border-s border-border shadow-2xl"
      >
        <SheetHeader className="sr-only">
          <SheetTitle>{text("Advanced filters")}</SheetTitle>
          <SheetDescription>{text("Apply complex filters to your CRM data")}</SheetDescription>
        </SheetHeader>
        {/* Visual Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-background shrink-0">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-4 w-4 text-primary" />
            <h2 className="text-[15px] font-bold text-foreground m-0">
              {text("Advanced filters")}
            </h2>
            {activeFilterCount > 0 && (
              <span className="inline-flex items-center justify-center h-5 min-w-5 px-1.5 rounded-full text-[11px] font-bold bg-primary text-primary-foreground">
                {activeFilterCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-4">
            {activeFilterCount > 0 && (
              <button
                onClick={onClearAll}
                className="text-[12px] font-semibold text-primary hover:text-primary/80 transition-colors"
              >
                {text("Clear all")}
              </button>
            )}
            <button
              onClick={() => onOpenChange(false)}
              className="p-1.5 hover:bg-muted rounded-md transition-colors text-muted-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Global Search within filters */}
        <div className="px-5 py-3 bg-muted/50 border-b border-border shrink-0">
          <div className="relative">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder={text("Search all filters...")}
              value={filterSearch}
              onChange={(e) => setFilterSearch(e.target.value)}
              className="h-9 ps-9 text-[13px] bg-background border-border focus-visible:ring-primary/20 focus-visible:border-primary"
            />
          </div>
        </div>

        {/* Active filters chips */}
        {activeFilterCount > 0 && (
          <div className="flex flex-wrap gap-1.5 px-5 py-3 bg-muted/80 border-b border-border shrink-0 max-h-[120px] overflow-y-auto">
            {(() => {
              const getConfig = (id: string) => {
                if (!config) return null;
                if ('category' in config[0]) {
                  for (const cat of config as SidebarFilterCategory[]) {
                    const found = cat.items.find(i => i.id === id);
                    if (found) return found;
                  }
                } else {
                  return (config as SidebarFilterConfig[]).find(c => c.id === id);
                }
                return null;
              };

              return (
                <>
                  {/* Generate chips for active array properties */}
                  {Object.entries(filters.properties).flatMap(([propId, values]) =>
                    values.map((v) => {
                      const conf = getConfig(propId);
                      return (
                        <span key={`${propId}-${v}`} className="inline-flex items-center gap-1.5 h-6 px-2.5 bg-primary/10 text-primary text-[12px] font-semibold rounded-full border border-primary/20 truncate max-w-full">
                          {conf ? conf.label : propId}: {optionLabel(conf, v)}
                          <button onClick={() => onToggleProperty(propId, v)} className="shrink-0 ms-1"><X className="h-3 w-3" /></button>
                        </span>
                      )
                    })
                  )}

                  {/* Generate chips for date ranges */}
                  {Object.entries(filters.dateRanges).map(([propId, range]) => {
                    if (range === "all") return null;
                    const conf = getConfig(propId);
                    return (
                      <span key={propId} className="inline-flex items-center gap-1.5 h-6 px-2.5 bg-status-purple-light text-status-purple text-[12px] font-semibold rounded-full border border-status-purple/20">
                        {conf ? conf.label : propId}: {formatDateChipValue(range, filters.customDateRanges?.[propId], language, text)}
                        {/* Without a handler the button could not clear anything, so it is not a button. */}
                        {onUpdateDate && (
                          <button onClick={() => onUpdateDate(propId, "all")} className="ms-1"><X className="h-3 w-3" /></button>
                        )}
                      </span>
                    )
                  })}

                  {/* Generate chips for number ranges */}
                  {Object.entries(filters.numbers).map(([propId, b]) => {
                    if (!b.min && !b.max) return null;
                    const conf = getConfig(propId);
                    return (
                      <span key={propId} className="inline-flex items-center gap-1.5 h-6 px-2.5 bg-status-success-light text-status-success text-[12px] font-semibold rounded-full border border-status-success/20">
                        {conf ? conf.label : propId}: {b.min || "0"} - {b.max || "∞"}
                        <button onClick={() => { onUpdateNumber(propId, "min", ""); onUpdateNumber(propId, "max", "") }} className="ms-1"><X className="h-3 w-3" /></button>
                      </span>
                    )
                  })}

                  {/* Advanced Filters */}
                  {filters.advancedFilters.map((f) => {
                    const conf = getConfig(f.property);
                    return (
                      <span key={f.id} className="inline-flex items-center gap-1.5 h-6 px-2.5 bg-muted text-foreground text-[12px] font-semibold rounded-full border border-border">
                        {conf ? conf.label : f.property}: {f.value || filterOperatorLabel(language ?? "en", f.operator)}
                        <button onClick={() => onRemoveAdvancedFilter(f.id)} className="ms-1"><X className="h-3 w-3" /></button>
                      </span>
                    )
                  })}
                </>
              );
            })()}
          </div>
        )}

        {/* Scrollable filter body */}
        <div className="flex-1 overflow-y-auto">
          {(() => {
            const isCategorized = config.length > 0 && 'category' in config[0];

            if (isCategorized) {
              return (config as SidebarFilterCategory[]).map((cat) => {
                const filteredItems = cat.items.filter(item =>
                  item.label.toLowerCase().includes(filterSearch.toLowerCase())
                );

                if (filterSearch && filteredItems.length === 0) return null;

                return (
                  <div key={cat.category} className="mb-2">
                    <div className="px-5 py-2 bg-muted/50 border-y border-border">
                      <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{cat.category}</span>
                    </div>
                    {filteredItems.map((conf) => (
                      <FilterItemRow
                        key={conf.id}
                        conf={conf}
                        filters={filters}
                        onToggleProperty={onToggleProperty}
                        onUpdateNumber={onUpdateNumber}
                        onUpdateText={onUpdateText}
                        onUpdateDate={onUpdateDate}
                        onUpdateCustomDateRange={onUpdateCustomDateRange}
                        text={text}
                      />
                    ))}
                  </div>
                );
              });
            }

            return (config as SidebarFilterConfig[])
              .filter(conf => conf.label.toLowerCase().includes(filterSearch.toLowerCase()))
              .map((conf) => (
                <FilterItemRow
                  key={conf.id}
                  conf={conf}
                  filters={filters}
                  onToggleProperty={onToggleProperty}
                  onUpdateNumber={onUpdateNumber}
                  onUpdateText={onUpdateText}
                  onUpdateDate={onUpdateDate}
                  onUpdateCustomDateRange={onUpdateCustomDateRange}
                  text={text}
                />
              ));
          })()}

          <FilterSection title={text("Add a custom filter")} defaultOpen={false}>
            {(() => {
              const flatConfig = config.length > 0 && 'category' in config[0]
                ? (config as SidebarFilterCategory[]).flatMap(c => c.items)
                : (config as SidebarFilterConfig[]);
              return <AddFilterSection config={flatConfig} onAdd={onAddAdvancedFilter} text={text} />;
            })()}
          </FilterSection>

          {unavailableCount > 0 && (
            <FilterSection title={text("Not available yet ({count})", { count: unavailableCount })} defaultOpen={false}>
              <div className="flex flex-col gap-3">
                <p className="text-[12px] text-muted-foreground leading-5">
                  {text("These filters are not sent to the server, so the list and its counts ignore them.")}
                </p>
                {unavailableConfig?.map(group => (
                  <div key={group.category}>
                    <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1">
                      {group.category}
                    </p>
                    {group.items.map(item => (
                      <p key={item.id} className="text-[12px] leading-5 text-muted-foreground">
                        <span className="font-medium text-foreground/80">{item.label}</span>
                        {item.reason ? ` — ${item.reason}` : null}
                      </p>
                    ))}
                  </div>
                ))}
              </div>
            </FilterSection>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 flex items-center justify-between px-5 py-4 border-t border-border bg-background">
          <button
            onClick={onClearAll}
            className="flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground hover:text-destructive transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {text("Reset all")}
          </button>
          <Button
            onClick={() => onOpenChange(false)}
            className="h-9 px-6 bg-primary hover:bg-primary/90 text-primary-foreground text-[13px] font-bold rounded-lg shadow-sm"
          >
            {text("Apply filters")}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
