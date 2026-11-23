"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Hash,
  RotateCcw,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  useRecordFields,
  type RecordField,
  type RecordFieldSection,
} from "@/hooks/use-record-fields"
import type { RecordObjectType } from "@/lib/field-configs"
import { DOCUMENT_BUILT_IN_GROUP_LABELS, localizeDocumentField } from "@/lib/field-configs/documents"
import { TICKET_BUILT_IN_GROUP_LABELS, localizeTicketField } from "@/lib/field-configs/tickets"
import { displayDir, displayText, type CrmDisplayProps, type TranslationParams } from "@/lib/application-i18n"

type TextFn = (value: string, params?: TranslationParams) => string

const SECTIONS: { id: RecordFieldSection; label: string }[] = [
  { id: "summary", label: "Summary" },
  { id: "details", label: "Details" },
  { id: "hidden", label: "Hidden" },
]

function SectionPicker({
  value,
  onChange,
  text,
}: {
  value: RecordFieldSection
  onChange: (next: RecordFieldSection) => void
  text: TextFn
}) {
  return (
    <div className="flex items-center rounded border border-border overflow-hidden shrink-0">
      {SECTIONS.map((section) => (
        <button
          key={section.id}
          type="button"
          onClick={() => onChange(section.id)}
          className={cn(
            "px-2 py-1 text-[12px] font-semibold border-e border-border last:border-e-0 transition-colors",
            value === section.id
              ? "bg-primary text-primary-foreground"
              : "bg-background text-muted-foreground hover:bg-accent"
          )}
        >
          {text(section.label)}
        </button>
      ))}
    </div>
  )
}

function FieldRow({
  field,
  current,
  index,
  count,
  onSectionChange,
  onMove,
  text,
}: {
  field: RecordField
  current: RecordFieldSection
  index: number
  count: number
  onSectionChange: (next: RecordFieldSection) => void
  onMove: (direction: -1 | 1) => void
  text: TextFn
}) {
  const Icon = field.icon

  return (
    <div className="flex items-center gap-3 px-3 py-2 border-b border-border last:border-b-0">
      <span
        className="w-7 h-7 shrink-0 rounded bg-muted text-muted-foreground flex items-center justify-center"
        title={field.label}
      >
        {Icon ? <Icon className="w-4 h-4" /> : <Hash className="w-4 h-4" />}
      </span>

      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-semibold text-foreground truncate">{field.label}</div>
        <div className="text-[11px] text-muted-foreground truncate">{field.group}</div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => onMove(-1)}
          title={text("Move up")}
          className="w-7 h-7 rounded border border-input flex items-center justify-center text-muted-foreground hover:bg-accent disabled:opacity-35 disabled:hover:bg-transparent"
        >
          <ChevronUp className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={index === count - 1}
          onClick={() => onMove(1)}
          title={text("Move down")}
          className="w-7 h-7 rounded border border-input flex items-center justify-center text-muted-foreground hover:bg-accent disabled:opacity-35 disabled:hover:bg-transparent"
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>

      <SectionPicker value={current} onChange={onSectionChange} text={text} />
    </div>
  )
}

function GroupCard({
  title,
  meta,
  children,
}: {
  title: string
  meta?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="bg-background border border-border rounded-md shadow-sm overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border">
        <span className="font-bold text-[15px] text-foreground">{title}</span>
        {meta ? <span className="text-[13px] text-muted-foreground">{meta}</span> : null}
      </div>
      {children}
    </section>
  )
}

interface RecordFieldsSettingsProps extends CrmDisplayProps {
  objectType: RecordObjectType
  /** Singular noun used in the copy, e.g. "contact" or "deal". */
  noun: string
}

/**
 * Chooses which properties land in a record page's Summary and Details
 * sections, and in what order. The list itself comes from Settings > Properties
 * merged with the built-in fields for the object.
 *
 * One component backs every `/{object}/settings/record-fields` route so the
 * contact and deal settings screens cannot drift apart.
 */
export function RecordFieldsSettings({ objectType, noun, language, dir }: RecordFieldsSettingsProps) {
  // Only the contacts and companies screens pass a language, so every other module that mounts this
  // editor keeps exactly the English copy it had before.
  const text = (value: string, params?: TranslationParams) => displayText({ language }, value, params)
  const router = useRouter()
  const { fields, summaryFields, detailGroups, layout, ready, setSection, move, reset } =
    useRecordFields(objectType)

  const detailFields = React.useMemo(
    () => detailGroups.flatMap((group) => group.fields),
    [detailGroups]
  )
  const hiddenFields = React.useMemo(
    () =>
      layout.hidden
        .map((key) => fields.find((field) => field.key === key))
        .filter((field): field is RecordField => Boolean(field)),
    [layout.hidden, fields]
  )

  const renderRows = (list: RecordField[], current: RecordFieldSection) =>
    list.map((rawField, index) => {
      const field =
        objectType === "document"
          ? localizeDocumentField(rawField, language)
          : objectType === "ticket"
            ? localizeTicketField(rawField, language)
            : rawField
      return (
        <FieldRow
          key={field.key}
          field={field}
          current={current}
          index={index}
          count={list.length}
          onSectionChange={(next) => setSection(field.key, next)}
          onMove={(direction) => move(field.key, direction)}
          text={text}
        />
      )
    })

  return (
    <div dir={displayDir({ language, dir })} className="min-h-screen bg-muted/40">
      <div className="mx-auto max-w-3xl px-6 py-8">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground hover:text-foreground mb-4"
        >
          <ChevronLeft className="w-4 h-4 rtl:rotate-180" /> {text("Back")}
        </button>

        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h1 className="text-xl font-bold text-foreground">{text("Record fields")}</h1>
            <p className="text-[13px] text-muted-foreground mt-1">
              {text(
                "Pick what shows in the {noun} record's Summary and Details sections, and drag the order with the arrows. Properties are read from",
                { noun: text(noun) }
              )}{" "}
              <span className="font-semibold text-foreground">
                {text("Settings")} &gt; {text("Properties")}
              </span>
              .
            </p>
          </div>
          <Button variant="outline" size="sm" className="h-8 shrink-0" onClick={reset}>
            <RotateCcw className="w-3.5 h-3.5" /> {text("Reset")}
          </Button>
        </div>

        {!ready ? (
          <div className="bg-background border border-border rounded-md p-8 text-center text-[13px] text-muted-foreground">
            {text("Loading properties…")}
          </div>
        ) : (
          <div className="space-y-5">
            <GroupCard title={text("Summary")} meta={`(${summaryFields.length})`}>
              {summaryFields.length === 0 ? (
                <p className="px-4 py-6 text-[13px] text-muted-foreground">
                  {text(
                    "Nothing pinned. Switch a property below to Summary to show it at the top of the record."
                  )}
                </p>
              ) : (
                renderRows(summaryFields, "summary")
              )}
            </GroupCard>

            <GroupCard title={text("Details")} meta={`(${detailFields.length})`}>
              {detailGroups.length === 0 ? (
                <p className="px-4 py-6 text-[13px] text-muted-foreground">
                  {text("All properties are hidden.")}
                </p>
              ) : (
                detailGroups.map((group) => (
                  <div key={group.title}>
                    <div className="px-4 py-2 bg-muted/60 border-y border-border text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      {objectType === "document" && DOCUMENT_BUILT_IN_GROUP_LABELS[group.title]
                        ? text(DOCUMENT_BUILT_IN_GROUP_LABELS[group.title])
                        : objectType === "ticket" && TICKET_BUILT_IN_GROUP_LABELS[group.title]
                          ? text(TICKET_BUILT_IN_GROUP_LABELS[group.title])
                          : group.title}
                    </div>
                    {renderRows(group.fields, "details")}
                  </div>
                ))
              )}
            </GroupCard>

            <GroupCard title={text("Hidden")} meta={`(${hiddenFields.length})`}>
              {hiddenFields.length === 0 ? (
                <p className="px-4 py-6 text-[13px] text-muted-foreground">
                  {text("Nothing hidden.")}
                </p>
              ) : (
                renderRows(hiddenFields, "hidden")
              )}
            </GroupCard>
          </div>
        )}
      </div>
    </div>
  )
}
