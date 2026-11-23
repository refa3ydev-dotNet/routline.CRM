"use client"

import * as React from "react"
import { CrmBoardView, BoardColumn } from "@/components/crm/CrmBoardView"
import { CrmDateCell } from "@/components/crm/CrmDateCell"
import { Contact } from "@/lib/types/crm"
import { displayText, type CrmDisplayProps } from "@/lib/application-i18n"

interface ContactsBoardViewProps extends CrmDisplayProps {
  data: Contact[]
  boardColumns: BoardColumn[]
  setPreviewContact: (contact: Contact | null) => void
  onDragEnd?: (result: { active: string; over: string | null; overColumn?: string }) => void
}

function ContactBoardCard({ contact, language }: { contact: Contact } & CrmDisplayProps) {
  const text = (value: string) => displayText({ language }, value)
  return (
    <>
      <div className="flex justify-between items-start mb-2 me-6">
        <h4 className="text-[14px] font-bold text-primary hover:underline leading-tight truncate">
          {contact.first_name} {contact.last_name}
        </h4>
      </div>

      <div className="space-y-1.5 text-[12px] text-muted-foreground font-medium">
        <div className="flex items-center gap-1.5">
          {text('Email:')} {contact.email || text('No email')}
        </div>
        <div className="flex items-center gap-1.5">
          {text('Company:')} {contact.company?.name || text('No company')}
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">{text('Owner:')}</span>
          <span className="truncate">{contact.owner ? `${contact.owner.first_name} ${contact.owner.last_name || ''}`.trim() : text('Unassigned')}</span>
        </div>
        <div className="flex items-center gap-1.5 border-t border-border pt-1.5 mt-1.5">
          <span className="text-muted-foreground">{text('Created:')}</span>
          <CrmDateCell date={contact.created_at} language={language} className="inline-block" />
        </div>
      </div>
    </>
  )
}

export function ContactsBoardView({
  data,
  boardColumns,
  setPreviewContact,
  onDragEnd,
  language,
  dir,
}: ContactsBoardViewProps) {
  return (
    <div className="bg-card rounded-xl border border-border/60 overflow-hidden flex-1 flex flex-col min-h-0">
      <CrmBoardView<Contact>
        data={data}
        columns={boardColumns}
        groupField="lifecycle_stage"
        onItemClick={setPreviewContact as any}
        onDragEnd={onDragEnd}
        language={language}
        dir={dir}
        renderCard={(contact) => <ContactBoardCard contact={contact} language={language} />}
      />
    </div>
  )
}
