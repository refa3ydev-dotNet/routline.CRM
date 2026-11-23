import * as React from "react"
import { Search, ExternalLink, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { displayDir, displayText, type CrmDisplayProps, type TranslationParams } from "@/lib/application-i18n"

interface Property {
  id: string
  label: string
  required?: boolean
  locked_required?: boolean
  supported?: boolean
  unsupported_reason?: string | null
  selected: boolean
  type?: string
}

interface PropertyGroup {
  id: string
  label: string
  properties: Property[]
}

export function PropertySelectionSidebar({
  groups,
  searchQuery,
  onSearchChange,
  expandedGroups,
  onToggleGroup,
  onToggleProperty,
  docsNote = "Email",
  docsNoteSuffix = "First name or Last name must be required.",
  entityLabel = "contact",
  disabled = false,
  language,
  dir,
}: {
  groups: PropertyGroup[]
  searchQuery: string
  onSearchChange: (query: string) => void
  expandedGroups: string[]
  onToggleGroup: (groupId: string) => void
  onToggleProperty: (propertyId: string) => void
  docsNote?: string
  docsNoteSuffix?: string
  entityLabel?: string
  disabled?: boolean
} & CrmDisplayProps) {
  // Only the contacts form editor passes a language; every other consumer keeps its English copy.
  const text = (value: string, params?: TranslationParams) => displayText({ language }, value, params)
  const filteredGroups = groups.map(group => ({
    ...group,
    properties: group.properties.filter(prop =>
      prop.label.toLowerCase().includes(searchQuery.toLowerCase())
    )
  })).filter(group => group.properties.length > 0)

  return (
    <div
      dir={displayDir({ language, dir })}
      className="w-[340px] bg-background border-e border-border flex flex-col shrink-0 shadow-[var(--shadow-panel-right)] z-10"
    >
      <div className="p-8 pb-5">
        <h2 className="text-[22px] font-bold text-foreground mb-3 tracking-tight">{text("Add properties")}</h2>
        <p className="text-[14px] text-muted-foreground mb-6 leading-relaxed">
          {text("Select the fields your team will see when adding a new {entity} record.", {
            entity: text(entityLabel),
          })}{" "}
          <a href="#" className="text-primary font-bold hover:underline inline-flex items-center gap-1">
            {text("Docs")} <ExternalLink className="h-3 w-3" />
          </a>
        </p>

        <div className="p-3.5 bg-muted/50 border border-border rounded-[4px] mb-6 shadow-sm">
          <p className="text-[13px] text-muted-foreground font-medium leading-snug">
            {text("Note:")} <span className="text-foreground font-bold">{text(docsNote)}</span> {text(docsNoteSuffix)}
          </p>
        </div>

        <div className="relative group">
          <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/60 group-focus-within:text-primary transition-colors" />
          <Input
            placeholder={text("Search properties...")}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="ps-10"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto crm-scrollbar px-4 pb-12">
        {filteredGroups.map(group => (
          <div key={group.id} className="mb-1">
            <Button
              variant="ghost"
              onClick={() => onToggleGroup(group.id)}
              className="w-full flex items-center justify-between p-3 hover:bg-accent rounded-sm text-start group h-auto"
            >
              <div className="flex items-center gap-2">
                <ChevronDown className={cn(
                  "h-4 w-4 text-muted-foreground/60 transition-transform duration-200",
                  !expandedGroups.includes(group.id) && "-rotate-90"
                )} />
                <span className="text-[14px] font-bold text-foreground uppercase tracking-wider text-[11px]">{group.label}</span>
              </div>
              <span className="text-[12px] text-muted-foreground/60 font-medium bg-muted/50 px-1.5 py-0.5 rounded border border-border/50">
                {group.properties.length}
              </span>
            </Button>

            {expandedGroups.includes(group.id) && (
              <div className="mt-1 space-y-0.5 ms-1">
                {group.properties.map(prop => {
                  const isUnsupported = prop.supported === false
                  const isDisabled = disabled || Boolean(prop.required) || isUnsupported
                  return (
                    <div
                      key={prop.id}
                      title={isUnsupported ? (prop.unsupported_reason ?? text("Unsupported on create")) : undefined}
                      className={cn(
                        "flex items-center gap-3 p-2 ps-8 rounded-sm transition-colors group/item",
                        isUnsupported || disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer",
                        prop.selected ? "bg-muted" : (!isUnsupported && !disabled ? "hover:bg-accent" : "")
                      )}
                      onClick={() => onToggleProperty(prop.id)}
                    >
                      <Checkbox
                        checked={prop.selected}
                        className={cn(
                          "border-border pointer-events-none data-[state=checked]:bg-primary data-[state=checked]:border-primary",
                          isDisabled && "opacity-50"
                        )}
                        disabled={isDisabled}
                      />
                      <div className="flex-1 py-1 min-w-0">
                        <span className="text-[14px] text-foreground font-medium select-none block truncate">
                          {text(prop.label)}{prop.required && <span className="text-primary ms-0.5">*</span>}
                        </span>
                        {isUnsupported && (
                          <span className="block text-[11px] text-muted-foreground truncate">
                            {text("Unsupported on create")}
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        ))}
        {filteredGroups.length === 0 && (
          <div className="p-8 text-center">
            <p className="text-[14px] text-muted-foreground">
              {text("No properties found matching \"{query}\"", { query: searchQuery })}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
