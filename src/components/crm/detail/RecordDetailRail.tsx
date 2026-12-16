"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Hash, Settings } from "lucide-react"
import { CrmDetailRightRail, type CrmDetailRailTab } from "@/components/crm/CrmDetailLayout"
import { CollapsibleSection } from "@/components/crm/detail/CollapsibleSection"
import { RecordFieldEditor } from "@/components/crm/detail/RecordFieldEditor"
import {
  RecordOverviewCard,
  type OverviewSegment,
  type OverviewStat,
} from "@/components/crm/detail/RecordOverviewCard"
import { useRecordFields } from "@/hooks/use-record-fields"
import type { FieldOption } from "@/components/crm/EditableField"
import type { RecordObjectType } from "@/lib/field-configs"
import type { RecordPageLayoutRegion } from "@/services/record-page-layouts"
import type { RecordPageLayoutLoadStatus } from "@/hooks/use-record-page-layout"
import { useCardEditGuard } from "@/components/crm/LayoutDrivenCards"
import { DOCUMENT_BUILT_IN_GROUP_LABELS, localizeDocumentField } from "@/lib/field-configs/documents"
import { TICKET_BUILT_IN_GROUP_LABELS, localizeTicketField } from "@/lib/field-configs/tickets"
import { displayLanguage, displayText, type CrmDisplayProps } from "@/lib/application-i18n"

interface RecordDetailRailProps<T extends object> extends CrmDisplayProps {
  /** Which field registry / properties catalogue to read. */
  objectType: RecordObjectType
  /** The record the Summary and Details editors write back to. */
  record: T
  ownerName: string
  ownerOptions: FieldOption[]
  onUpdate: (patch: Partial<T>) => Promise<void>
  /** Route of this object's "Record fields" settings page. */
  settingsHref: string
  /** Number of associated records shown on the Related tab. */
  relatedCount: number
  /** Top-activities bar chart. Omitted when the object has no feed breakdown. */
  segments?: OverviewSegment[]
  stats?: OverviewStat[]
  /** The Related tab — association cards. */
  children: React.ReactNode
  /**
   * Server layout state. Omitted means a legacy consumer that never opted in and keeps the
   * historical order. Any explicit value means the layout is authoritative; only "loaded" may
   * render cards as allowed.
   */
  layoutStatus?: RecordPageLayoutLoadStatus
  layoutRegions?: RecordPageLayoutRegion[] | null
  onLayoutRetry?: () => void
  /** Reports unsaved record edits so the layout hook can defer an incoming update. */
  onEditingChange?: (dirty: boolean) => void
  /**
   * The record's `onUpdate` throws a reason when a save is refused: keep the typed value in the field
   * with that reason instead of returning to the stored value.
   */
  keepDraftOnError?: boolean
}

/** Deals save `pipeline`; the rail renders it as the Details block. Both ids stay valid on disk. */
const DETAIL_CARD_ALIASES: Record<string, string> = { pipeline: "keyinfo" }

/**
 * The right-hand Details / Related rail shared by every record page.
 *
 * Extracted from the contact page so companies, deals, tickets, orders and
 * documents render the exact same Summary / Details / Overview blocks instead
 * of a hand-rolled "About this record" card. With `layoutRegions`, the server
 * layout decides which of those blocks mount and in what order; their internal
 * field distribution still belongs to `record-fields`.
 */
export function RecordDetailRail<T extends object>({
  objectType,
  record,
  ownerName,
  ownerOptions,
  onUpdate,
  settingsHref,
  relatedCount,
  segments,
  stats,
  children,
  layoutStatus,
  layoutRegions,
  onLayoutRetry,
  onEditingChange,
  keepDraftOnError,
  language,
  dir,
}: RecordDetailRailProps<T>) {
  const router = useRouter()
  const guard = useCardEditGuard(onEditingChange)
  const { summaryFields: rawSummaryFields, detailGroups: rawDetailGroups, ready: fieldsReady } = useRecordFields(objectType)
  const [tab, setTab] = React.useState("details")
  // One stable object, so the tab memo below can list it without rebuilding its labels each render.
  const display = React.useMemo<CrmDisplayProps>(() => ({ language, dir }), [language, dir])
  const lang = displayLanguage(display)

  const summaryFields = React.useMemo(
    () =>
      objectType === "document"
        ? rawSummaryFields.map((f) => localizeDocumentField(f, lang))
        : objectType === "ticket"
          ? rawSummaryFields.map((f) => localizeTicketField(f, lang))
          : rawSummaryFields,
    [objectType, rawSummaryFields, lang]
  )

  const detailGroups = React.useMemo(
    () =>
      objectType === "document"
        ? rawDetailGroups.map((group) => ({
            title: DOCUMENT_BUILT_IN_GROUP_LABELS[group.title]
              ? displayText(display, DOCUMENT_BUILT_IN_GROUP_LABELS[group.title])
              : group.title,
            fields: group.fields.map((f) => localizeDocumentField(f, lang)),
          }))
        : objectType === "ticket"
          ? rawDetailGroups.map((group) => ({
              title: TICKET_BUILT_IN_GROUP_LABELS[group.title]
                ? displayText(display, TICKET_BUILT_IN_GROUP_LABELS[group.title])
                : group.title,
              fields: group.fields.map((f) => localizeTicketField(f, lang)),
            }))
          : rawDetailGroups,
    [objectType, rawDetailGroups, lang, display]
  )

  const tabs: CrmDetailRailTab[] = React.useMemo(
    () => [
      { id: "details", label: displayText(display, "Details") },
      { id: "related", label: displayText(display, "Related"), count: relatedCount },
    ],
    [relatedCount, display]
  )

  const active = tabs.some((t) => t.id === tab) ? tab : (tabs[0]?.id || "details")

  const settingsButton = (
    <button
      onClick={() => router.push(settingsHref)}
      className="w-7 h-7 rounded border border-input flex items-center justify-center hover:bg-accent text-muted-foreground"
      title={displayText(display, "Customize Summary & Details")}
    >
      <Settings className="w-4 h-4" />
    </button>
  )

  const usesLayout = layoutStatus !== undefined
  const loaded = !usesLayout || layoutStatus === "loaded"
  const rawDetailCards = loaded ? layoutRegions?.find((region) => region.id === "details")?.cards ?? null : null
  const detailCards = rawDetailCards?.map((card) => ({
    ...card,
    id: DETAIL_CARD_ALIASES[card.id] ?? card.id,
  })) ?? null
  // A legacy consumer keeps the historical all-visible behavior. A layout that is not loaded shows
  // nothing, so a hidden card can never reappear after a 403, a 500 or while the GET is in flight.
  const isVisible = (id: string) => !usesLayout || Boolean(detailCards?.some((card) => card.id === id && card.enabled))
  const orderOf = (id: string) => detailCards?.findIndex((card) => card.id === id) ?? -1

  const layoutNotice = usesLayout && layoutStatus !== "loaded"
    ? (
        <div className="rounded-md border border-border bg-muted/40 px-3 py-2 text-[12px] text-muted-foreground flex items-center gap-2">
          <span className="flex-1">
            {displayText(display, layoutStatus === "blocked"
              ? "Access to this record page layout was denied."
              : layoutStatus === "error"
                ? "The record page layout could not be loaded."
                : "Loading the record page layout...")}
          </span>
          {layoutStatus !== "loading" && onLayoutRetry && (
            <button
              type="button"
              onClick={onLayoutRetry}
              className="font-bold text-primary hover:underline"
            >
              {displayText(display, "Retry")}
            </button>
          )}
        </div>
      )
    : null

  const blocks: Array<{ id: string; node: React.ReactNode }> = []

  if (isVisible("about")) {
    blocks.push({ id: "about", node: (
      <CollapsibleSection
        title={displayText(display, "Summary")}
        bodyClassName="space-y-3"
        meta={fieldsReady ? `${summaryFields.length}` : undefined}
        actions={settingsButton}
      >
        {summaryFields.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">
            {displayText(display, "No properties in Summary. Open the settings to add one.")}
          </p>
        ) : (
          summaryFields.map((f) => {
            const Icon = f.icon ?? Hash
            return (
              <div key={f.key} className="group relative flex items-center gap-3">
                <span
                  className="w-7 h-7 shrink-0 rounded bg-muted text-muted-foreground flex items-center justify-center"
                  title={f.label}
                  aria-label={f.label}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <RecordFieldEditor
                    field={f}
                    record={record}
                    ownerName={ownerName}
                    ownerOptions={ownerOptions}
                    onUpdate={onUpdate}
                    keepDraftOnError={keepDraftOnError}
                    language={language}
                    dir={dir}
                  />
                </div>
              </div>
            )
          })
        )}
      </CollapsibleSection>
    ) })
  }

  if (isVisible("keyinfo")) {
    blocks.push({ id: "keyinfo", node: (
      <CollapsibleSection
        title={displayText(display, "Details")}
        defaultOpen={false}
        bodyClassName="space-y-5"
        actions={settingsButton}
      >
        {detailGroups.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">
            {displayText(display, "Every property is hidden. Open the settings to bring some back.")}
          </p>
        ) : (
          detailGroups.map((group) => (
            <div key={group.title} className="space-y-3">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {group.title}
              </h4>
              {group.fields.map((f) => (
                <div key={f.key} className="group relative">
                  <label className="text-[13px] text-muted-foreground block mb-1">{f.label}</label>
                  <RecordFieldEditor
                    field={f}
                    record={record}
                    ownerName={ownerName}
                    ownerOptions={ownerOptions}
                    onUpdate={onUpdate}
                    keepDraftOnError={keepDraftOnError}
                    language={language}
                    dir={dir}
                  />
                </div>
              ))}
            </div>
          ))
        )}
      </CollapsibleSection>
    ) })
  }

  if (isVisible("overview") && segments) {
    blocks.push({ id: "overview", node: (
      <RecordOverviewCard segments={segments} stats={stats} language={language} dir={dir} />
    ) })
  }

  if (detailCards) blocks.sort((a, b) => orderOf(a.id) - orderOf(b.id))

  return (
    <CrmDetailRightRail tabs={tabs} active={active} onActiveChange={setTab}>
      {active === "details" && (
        <div className="contents" {...guard}>
          {layoutNotice}
          {blocks.map((block) => (
            <React.Fragment key={block.id}>{block.node}</React.Fragment>
          ))}
        </div>
      )}
      {active === "related" && (
        <div className="contents" {...guard}>
          {layoutNotice}
          {children}
        </div>
      )}
    </CrmDetailRightRail>
  )
}
