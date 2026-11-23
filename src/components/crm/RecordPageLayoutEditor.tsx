"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter,
  useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core"
import {
  SortableContext, arrayMove, sortableKeyboardCoordinates,
  useSortable, verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import {
  Info, Plus, Check, RotateCcw, X, ChevronLeft, AlertTriangle, Lock,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Checkbox } from "@/components/ui/checkbox"
import { serviceErrorText } from "@/lib/service-error"
import { displayDir, displayText, type CrmDisplayProps, type TranslationParams } from "@/lib/application-i18n"
import { useRecordPageLayout } from "@/hooks/use-record-page-layout"
import type {
  RecordPageLayoutCatalogEntry,
  RecordPageLayoutObjectType,
} from "@/services/record-page-layouts"

type TextFn = (value: string, params?: TranslationParams) => string

interface RecordPageLayoutEditorProps extends CrmDisplayProps {
  objectType: RecordPageLayoutObjectType
  moduleName: string
  backHref: string
}

const REGION_LABELS: Record<string, string> = {
  details: "Details",
  related: "Related",
  form: "Form",
  main: "Main",
  sidebar: "Sidebar",
}

function CardRow({
  card, definition, regionId, canManage, onToggle, text,
}: {
  card: { id: string; enabled: boolean }
  definition?: RecordPageLayoutCatalogEntry
  regionId: string
  canManage: boolean
  onToggle: () => void
  text: TextFn
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    data: { region: regionId },
    disabled: !canManage,
  })
  const label = definition?.label ?? card.id
  const locked = Boolean(definition?.locked)

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "group relative flex items-center gap-2 px-3 py-2.5 bg-background border rounded-md select-none",
        card.enabled ? "border-border" : "border-dashed border-border/60 opacity-60",
        isDragging && "z-50 shadow-md opacity-70"
      )}
    >
      <div
        {...attributes}
        {...listeners}
        className={cn(
          "shrink-0 text-border group-hover:text-muted-foreground transition-colors",
          canManage ? "cursor-grab active:cursor-grabbing" : "cursor-not-allowed"
        )}
        aria-label={text("Drag to reorder")}
      >
        <svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor" aria-hidden="true">
          <circle cx="2" cy="3" r="1.5" /><circle cx="8" cy="3" r="1.5" />
          <circle cx="2" cy="8" r="1.5" /><circle cx="8" cy="8" r="1.5" />
          <circle cx="2" cy="13" r="1.5" /><circle cx="8" cy="13" r="1.5" />
        </svg>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1">
          <span className="text-[13px] font-bold text-foreground truncate">{text(label)}</span>
          <Info className="w-3 h-3 shrink-0 text-muted-foreground" />
          {locked && <Lock className="w-3 h-3 shrink-0 text-muted-foreground" aria-label={text("Locked")} />}
        </div>
        <p className="text-[11px] text-muted-foreground/60 truncate">
          {text("{name} · template", { name: text(label) })}
        </p>
      </div>
      <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={onToggle}
          disabled={!canManage || locked}
          title={locked ? text("This card cannot be hidden") : card.enabled ? text("Hide card") : text("Show card")}
          className={cn(
            "w-8 h-8 flex items-center justify-center rounded transition-colors",
            !canManage || locked
              ? "text-muted-foreground/40 cursor-not-allowed"
              : card.enabled
                ? "text-destructive/70 hover:text-destructive hover:bg-destructive/10"
                : "text-primary hover:bg-accent"
          )}
        >
          {card.enabled ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  )
}

function AddCardMenu({
  region, hidden, unavailable, canManage, onAdd, text, dir,
}: {
  region: string
  hidden: RecordPageLayoutCatalogEntry[]
  unavailable: RecordPageLayoutCatalogEntry[]
  canManage: boolean
  onAdd: (id: string) => void
  text: TextFn
  dir: "ltr" | "rtl"
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={!canManage}
          title={text("Add card")}
          className={cn(
            "w-full h-7 flex items-center justify-center rounded transition-colors",
            canManage ? "text-muted-foreground/60 hover:text-primary hover:bg-accent" : "text-muted-foreground/30 cursor-not-allowed"
          )}
        >
          <Plus className="w-4 h-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent dir={dir} align="start" className="w-64 p-2">
        <p className="px-2 py-1 text-[12px] font-bold text-foreground">{text(REGION_LABELS[region] ?? region)}</p>
        {hidden.length === 0 && (
          <p className="px-2 py-2 text-[12px] text-muted-foreground">{text("No hidden cards in this region.")}</p>
        )}
        {hidden.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => onAdd(entry.id)}
            className="w-full flex items-center gap-2 px-2 py-2 rounded text-start text-[13px] text-foreground hover:bg-accent"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" /> {text(entry.label)}
          </button>
        ))}
        {unavailable.length > 0 && (
          <>
            <p className="px-2 pt-2 pb-1 text-[11px] font-bold uppercase text-muted-foreground">
              {text("Unavailable cards")}
            </p>
            {unavailable.map((entry) => (
              <div key={entry.id} className="px-2 py-1.5 text-[12px] text-muted-foreground/70" title={entry.unsupported_reason ?? undefined}>
                {text(entry.label)} — {entry.unsupported_reason ?? text("Not supported in this release.")}
              </div>
            ))}
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}

export function RecordPageLayoutEditor({
  objectType,
  moduleName,
  backHref,
  language,
  dir,
}: RecordPageLayoutEditorProps) {
  const text: TextFn = (value, params) => displayText({ language }, value, params)
  const resolvedDir = displayDir({ language, dir })
  const router = useRouter()
  const layout = useRecordPageLayout(objectType)
  const [activeTab, setActiveTab] = React.useState<"layout" | "settings">("layout")
  const [justSaved, setSaved] = React.useState(false)

  const catalogById = React.useMemo(
    () => new Map(layout.catalog.map((entry) => [entry.id, entry])),
    [layout.catalog]
  )
  const regionIds = React.useMemo(
    () => layout.draft.map((region) => region.id),
    [layout.draft]
  )

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const activeRegion = active.data.current?.region
    const overRegion = over.data.current?.region
    // Version 1 reorders inside a region only; dropping into another region is ignored.
    if (typeof activeRegion !== "string" || activeRegion !== overRegion) return
    layout.setDraft((prev) => prev.map((region) => {
      if (region.id !== activeRegion) return region
      const from = region.cards.findIndex((card) => card.id === active.id)
      const to = region.cards.findIndex((card) => card.id === over.id)
      return from < 0 || to < 0 ? region : { ...region, cards: arrayMove(region.cards, from, to) }
    }))
  }

  const toggleCard = (regionId: string, cardId: string) => {
    if (!layout.canManage || layout.blocked) return
    if (catalogById.get(cardId)?.locked) return
    layout.setDraft((prev) => prev.map((region) => region.id !== regionId ? region : {
      ...region,
      cards: region.cards.map((card) => card.id === cardId ? { ...card, enabled: !card.enabled } : card),
    }))
  }

  const handleSave = async (exit = false) => {
    const ok = await layout.save()
    if (!ok) return
    setSaved(true)
    window.setTimeout(() => setSaved(false), 2000)
    if (exit) router.push(backHref)
  }

  const errorText = layout.refreshError
    ? text("The record page layout could not be loaded.")
    : serviceErrorText(language || "en", layout.loadError ?? layout.saveError)
  const canSave = layout.canManage && !layout.blocked && !layout.loading &&
    !layout.refreshing && layout.hasChanges && !layout.saving

  return (
    <div
      dir={resolvedDir}
      className="h-screen bg-muted/50 flex flex-col"
      style={resolvedDir === "rtl" ? undefined : { fontFamily: "'Inter', sans-serif" }}
    >
      <header className="bg-background border-b border-border h-[52px] flex items-center px-5 relative shrink-0 z-10 shadow-sm">
        <button
          type="button"
          onClick={() => router.push(backHref)}
          className="px-4 py-1.5 text-[13px] font-bold text-foreground border border-border rounded hover:bg-accent transition-colors absolute start-5 flex items-center gap-1.5"
        >
          <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" /> {text("Back")}
        </button>

        <div className="mx-auto flex items-center gap-2">
          <span className="text-[14px] font-bold text-foreground">
            {text("{name} record page", { name: text(moduleName) })}
          </span>
          <span className="text-border">|</span>
          <span className="text-[14px] text-muted-foreground">{text("Default view")}</span>
          {layout.hasChanges && (
            <span className="text-[11px] font-bold text-amber-600">({text("Unsaved changes")})</span>
          )}
        </div>

        <div className="flex items-center gap-2 absolute end-5">
          <Button
            type="button"
            variant="outline"
            disabled={!canSave}
            onClick={() => handleSave(false)}
            className={cn(
              "px-4 py-1.5 text-[13px] font-bold h-auto",
              justSaved && "border-status-success/30 text-status-success"
            )}
          >
            {(justSaved || layout.saving) && <Check className="w-3.5 h-3.5" />}
            {layout.saving ? text("Saving...") : text("Save")}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!canSave}
            onClick={() => handleSave(true)}
            className="px-4 py-1.5 text-[13px] font-bold h-auto"
          >
            {text("Save and exit")}
          </Button>
        </div>
      </header>

      {(layout.loadError || layout.saveError || layout.conflict || layout.staleFromRealtime || layout.refreshError) && (
        <div className="bg-destructive/10 border-b border-destructive/20 px-5 py-2 flex items-center gap-3 shrink-0">
          <AlertTriangle className="w-4 h-4 text-destructive shrink-0" />
          <span className="text-[13px] text-foreground flex-1">
            {layout.conflict || layout.staleFromRealtime
              ? text("This layout changed in another session. Reload before saving again.")
              : errorText}
          </span>
          <button
            type="button"
            onClick={() => layout.conflict || layout.staleFromRealtime ? layout.applyLatestLayout() : layout.retry()}
            className="text-[13px] font-bold text-primary flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" /> {text("Reload")}
          </button>
        </div>
      )}

      <div className="bg-background border-b border-border flex items-center justify-center gap-8 shrink-0">
        {(["layout", "settings"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={cn(
              "py-3 text-[13px] font-bold capitalize transition-all relative",
              activeTab === tab
                ? "text-foreground after:absolute after:bottom-0 after:start-0 after:end-0 after:h-[2px] after:bg-primary"
                : "text-muted-foreground/60 hover:text-foreground"
            )}
          >
            {tab === "layout" ? text("Edit layout") : text("Settings")}
          </button>
        ))}
      </div>

      {activeTab === "layout" && (
        <div className="flex flex-1 overflow-hidden gap-px bg-border">
          {layout.loading ? (
            <div className="flex-1 bg-muted/50 flex items-center justify-center text-[13px] text-muted-foreground">
              {text("Loading record page layout...")}
            </div>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
              {regionIds.map((regionId) => {
                const cards = layout.draft.find((region) => region.id === regionId)?.cards ?? []
                const hidden = layout.catalog.filter((entry) =>
                  entry.region === regionId && entry.supported && !cards.some((card) => card.id === entry.id && card.enabled)
                )
                const unavailable = layout.catalog.filter((entry) => entry.region === regionId && !entry.supported)
                return (
                  <div key={regionId} className="w-[280px] shrink-0 bg-muted/50 flex flex-col">
                    <div className="h-10 shrink-0 flex items-center justify-between px-4 border-b border-border/70">
                      <span className="text-[12px] font-bold uppercase tracking-wide text-muted-foreground">
                        {text(REGION_LABELS[regionId] ?? regionId)}
                      </span>
                      <AddCardMenu
                        region={regionId}
                        hidden={hidden}
                        unavailable={unavailable}
                        canManage={layout.canManage && !layout.blocked}
                        onAdd={(cardId) => toggleCard(regionId, cardId)}
                        text={text}
                        dir={resolvedDir}
                      />
                    </div>
                    <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-2">
                      <SortableContext items={cards.map((card) => card.id)} strategy={verticalListSortingStrategy}>
                        {cards.map((card) => (
                          <CardRow
                            key={card.id}
                            card={card}
                            definition={catalogById.get(card.id)}
                            regionId={regionId}
                            canManage={layout.canManage && !layout.blocked}
                            onToggle={() => toggleCard(regionId, card.id)}
                            text={text}
                          />
                        ))}
                      </SortableContext>
                    </div>
                  </div>
                )
              })}

              <div className="flex-1 bg-muted/50 overflow-y-auto p-4 flex flex-col gap-3 min-w-[320px]">
                <div className="bg-background border border-border rounded-md flex items-center justify-between px-4 py-2.5 shadow-sm">
                  <span className="text-[13px] font-bold text-foreground">{text("History")}</span>
                  <div className="flex items-center gap-2 text-muted-foreground/60">
                    <RotateCcw className="w-3.5 h-3.5" />
                  </div>
                </div>
                <div className="bg-background border border-border rounded-md p-6 shadow-sm flex flex-col items-center text-center flex-1">
                  <p className="text-[15px] font-bold text-foreground mb-1">{text("Your customer activity timeline.")}</p>
                  <p className="text-[13px] text-muted-foreground mb-4 max-w-[380px] leading-relaxed">
                    {text("This area stays visible on the record page and is not part of the card layout.")}
                  </p>
                </div>
              </div>
            </DndContext>
          )}
        </div>
      )}

      {activeTab === "settings" && (
        <div className="flex-1 p-8">
          <div className="max-w-2xl">
            <h2 className="text-[16px] font-bold text-foreground mb-1">{text("User customization")}</h2>
            <p className="text-[14px] text-muted-foreground mb-6">{text("Specify where users are allowed to reorder cards within this view.")}</p>

            <div className="flex flex-col gap-4 mb-6">
              <label className="flex items-center gap-3 cursor-not-allowed opacity-60">
                <Checkbox checked disabled className="w-4 h-4 rounded border-input accent-primary" />
                <span className="text-[14px] text-foreground">{text("Left sidebar")}</span>
              </label>
              <label className="flex items-center gap-3 cursor-not-allowed opacity-60">
                <Checkbox checked disabled className="w-4 h-4 rounded border-input accent-primary" />
                <span className="text-[14px] text-foreground">{text("Right sidebar")}</span>
              </label>
            </div>

            <div className="bg-muted/50 border border-border rounded-md p-4">
              <p className="text-[14px] text-muted-foreground">{text("Any new cards added to this view will display, even if users have customized and reordered their cards.")}</p>
              <p className="text-[13px] text-muted-foreground mt-3">
                {text("Per-user customization is not available in this release. This layout is shared by the whole workspace.")}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
