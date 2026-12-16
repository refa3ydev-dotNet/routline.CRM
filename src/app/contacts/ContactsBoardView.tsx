"use client"

import * as React from "react"
import Link from "next/link"
import { Building2, CalendarDays, Mail, User2 } from "lucide-react"
import { CrmBoardView, BoardColumn, type CardAction } from "@/components/crm/CrmBoardView"
import { CrmDateCell } from "@/components/crm/CrmDateCell"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { Contact } from "@/lib/types/crm"
import { LEAD_STATUS_OPTIONS } from "@/lib/crm-constants"
import { displayText, formatCount, type CrmDisplayProps } from "@/lib/application-i18n"

interface ContactsBoardViewProps extends CrmDisplayProps {
  data: Contact[]
  boardColumns: BoardColumn[]
  setPreviewContact: (contact: Contact | null) => void
  onCardAction?: (contact: Contact, action: CardAction) => void
  onDragEnd?: (result: { active: string; over: string | null; overColumn?: string }) => void
  /** Loads the next page of one column (`stageId`) while the server reports unloaded contacts. */
  onLoadMore?: (stageId: string) => void
}

function OwnerInitials({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)

  return (
    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-[9px] font-semibold text-muted-foreground">
      {initials || "?"}
    </span>
  )
}

function ContactBoardCard({ contact, language }: { contact: Contact } & CrmDisplayProps) {
  const text = (value: string) => displayText({ language }, value)
  const fullName = `${contact.first_name || ""} ${contact.last_name || ""}`.trim() || text("Untitled contact")
  const ownerName = contact.owner
    ? `${contact.owner.first_name || ""} ${contact.owner.last_name || ""}`.trim()
    : ""
  const jobTitle = (contact.job_title ?? "").trim()
  const leadOption = contact.lead_status
    ? LEAD_STATUS_OPTIONS.find((opt) => opt.value.toLowerCase() === contact.lead_status?.toLowerCase())
    : undefined

  return (
    <div className="space-y-2.5">
      <div className="me-6 space-y-0.5">
        <Link
          href={`/contacts/${contact.id}`}
          onClick={(e) => e.stopPropagation()}
          dir="auto"
          className="block truncate text-[13.5px] font-semibold leading-snug text-foreground transition-colors hover:text-primary"
        >
          {fullName}
        </Link>
        {jobTitle && (
          <p dir="auto" className="truncate text-[11px] font-medium text-muted-foreground">
            {jobTitle}
          </p>
        )}
      </div>

      <div className="space-y-1.5 text-[11.5px] text-muted-foreground">
        <div className="flex items-center gap-1.5 min-w-0">
          <Mail className="h-3.5 w-3.5 shrink-0 opacity-60" />
          {contact.email ? (
            <bdi dir="ltr" className="truncate font-medium text-foreground/85" title={contact.email}>
              {contact.email}
            </bdi>
          ) : (
            <span className="italic opacity-65">{text("No email")}</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 min-w-0">
          <Building2 className="h-3.5 w-3.5 shrink-0 opacity-60" />
          {contact.company?.name ? (
            <span dir="auto" className="truncate font-medium text-foreground/85" title={contact.company.name}>
              {contact.company.name}
            </span>
          ) : (
            <span className="italic opacity-65">{text("No company")}</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 min-w-0">
          <User2 className="h-3.5 w-3.5 shrink-0 opacity-60" />
          {ownerName ? (
            <span className="flex items-center gap-1.5 min-w-0">
              <OwnerInitials name={ownerName} />
              <span dir="auto" className="truncate font-medium text-foreground/85">{ownerName}</span>
            </span>
          ) : (
            <span className="italic opacity-65">{text("Unassigned")}</span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-1.5 min-w-0">
          <CalendarDays className="h-3 w-3 shrink-0 opacity-60" />
          <CrmDateCell date={contact.created_at} language={language} className="inline-block truncate" />
        </div>
        {contact.lead_status && (
          <StatusBadge
            statusType="lead_status"
            statusValue={contact.lead_status}
            label={leadOption?.label || contact.lead_status}
          />
        )}
      </div>
    </div>
  )
}

export function ContactsBoardView({
  data,
  boardColumns,
  setPreviewContact,
  onCardAction,
  onDragEnd,
  onLoadMore,
  language,
  dir,
}: ContactsBoardViewProps) {
  const text = (value: string, params?: Parameters<typeof displayText>[2]) =>
    displayText({ language }, value, params)

  return (
    <div className="bg-card rounded-xl border border-border/60 overflow-hidden flex-1 flex flex-col min-h-0">
      <CrmBoardView<Contact>
        data={data}
        columns={boardColumns}
        groupField="lifecycle_stage"
        onItemClick={setPreviewContact}
        onCardAction={onCardAction}
        onDragEnd={onDragEnd}
        language={language}
        dir={dir}
        renderCard={(contact) => <ContactBoardCard contact={contact} language={language} />}
        renderFooter={(items, column) => {
          const total = column.count ?? items.length
          const remaining = total - items.length
          return (
            <>
              <div className="flex items-center justify-between px-1 py-1 text-[12px]">
                <span className="font-medium text-muted-foreground">{text("contacts")}</span>
                <span className="font-bold text-foreground tabular-nums">
                  {formatCount(language ?? "en", total)}
                </span>
              </div>
              {column.nextPage != null && remaining > 0 && onLoadMore && (
                <button
                  type="button"
                  onClick={() => onLoadMore(column.id)}
                  className="mt-1 w-full rounded-md border border-border/60 py-1 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
                >
                  {text("Show {count} more", { count: formatCount(language ?? "en", remaining) })}
                </button>
              )}
            </>
          )
        }}
      />
    </div>
  )
}
