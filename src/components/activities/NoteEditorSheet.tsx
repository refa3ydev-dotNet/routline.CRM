"use client"

import * as React from "react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import { activitiesService } from "@/services/activities"
import { notesService } from "@/services/notes"
import type { ActivityEditorProps } from "./types"
import { sanitizeRichText } from "@/components/editor/tiptap-editor"
import dynamic from "next/dynamic"
import { TiptapEditorSkeleton } from "@/components/shared/LoadingSkeleton"
import { resolveSmartDate } from "@/components/shared/smart-date"
import { displayDir, displayText } from "@/lib/application-i18n"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { fromThrown, serviceErrorText } from "@/lib/service-error"
import { cn } from "@/lib/utils"

const TiptapEditor = dynamic(
  () => import("@/components/editor/tiptap-editor").then(m => ({ default: m.TiptapEditor })),
  { ssr: false, loading: () => <TiptapEditorSkeleton /> }
)
import { FileText, ChevronDown } from "lucide-react"

function RecordChip({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-muted text-xs font-medium text-foreground border border-border">
      {label}
    </span>
  )
}

function entityLabel(entityType: ActivityEditorProps["entityType"]): string {
  switch (entityType) {
    case "contact": return "Contact"
    case "company": return "Company"
    case "deal": return "Deal"
    case "ticket": return "Ticket"
    case "document": return "Document"
    case "order": return "Order"
  }
}

export function NoteEditorSheet({
  open,
  onClose,
  onSaved,
  entityType,
  entityId,
  workspaceId,
  language: propLanguage,
  dir: propDir,
}: ActivityEditorProps) {
  const settings = useSettingsLanguage()
  const language = propLanguage ?? settings.language
  const dir = propDir ?? displayDir({ language })
  const text = (value: string, params?: Record<string, string | number>) =>
    displayText({ language }, value, params)

  const [content, setContent] = React.useState("")
  const [contentError, setContentError] = React.useState("")
  const [saving, setSaving] = React.useState(false)
  const [createTodo, setCreateTodo] = React.useState(false)
  const [todoType, setTodoType] = React.useState("todo")

  const handleSave = async () => {
    const html = sanitizeRichText(content)
    const hasPlainText = html.replace(/<[^>]*>/g, "").trim() !== ""
    const hasImage = html.includes("<img")
    if (!hasPlainText && !hasImage) {
      setContentError(text("Note content is required"))
      return
    }
    setContentError("")
    setSaving(true)
    try {
      const useNotesApi = entityType === "contact" || entityType === "company" || entityType === "deal"
      const { error } = useNotesApi
        ? await notesService.create({
            content: html,
            contact_id: entityType === "contact" ? entityId : undefined,
            company_id: entityType === "company" ? entityId : undefined,
            deal_id: entityType === "deal" ? entityId : undefined,
          })
        : await activitiesService.create({
            workspace_id: workspaceId,
            type: "note",
            title: "Note",
            description: html,
            ticket_id: entityType === "ticket" ? entityId : undefined,
          })
      if (error) throw error
      if (createTodo) {
        const { error: taskError } = await activitiesService.create({
          workspace_id: workspaceId,
          type: "task",
          title: `Follow up: ${html.replace(/<[^>]*>/g, "").trim().slice(0, 80)}`,
          description: html,
          contact_id: entityType === "contact" ? entityId : undefined,
          company_id: entityType === "company" ? entityId : undefined,
          deal_id: entityType === "deal" ? entityId : undefined,
          ticket_id: entityType === "ticket" ? entityId : undefined,
          completed: false,
        })
        if (taskError) throw taskError
      }
      toast.success(text("Note saved"))
      setContent("")
      setContentError("")
      setCreateTodo(false)
      onSaved()
      onClose()
    } catch (err: unknown) {
      toast.error(
        serviceErrorText(language, fromThrown(err, "Failed to save note"))
          ?? text("Failed to save note")
      )
    } finally {
      setSaving(false)
    }
  }

  const now = new Date()
  const locale = language === "ar" ? "ar-EG-u-nu-latn" : "en-GB"
  const dateStr = now.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" })
  const timeStr = now.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit", hour12: true })
  const followUpDate = resolveSmartDate("in_3_days")
  const followUpWeekday = new Date(`${followUpDate}T00:00:00`).toLocaleDateString(locale, { weekday: "long" })

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) { setContentError(""); onClose() } }}>
      <SheetContent
        dir={dir}
        lang={language}
        side={dir === "rtl" ? "left" : "right"}
        closeLabel={text("Close")}
        className="sm:max-w-lg flex flex-col gap-0 p-0"
      >
        <SheetHeader className="shrink-0 border-b border-border pe-12">
          <SheetTitle className="flex items-center gap-2 text-sm font-semibold">
            <FileText className="w-4 h-4 text-muted-foreground" />
            {text("Note")}
          </SheetTitle>
        </SheetHeader>

        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* For section */}
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">{text("For")}</span>
              <RecordChip label={text(entityLabel(entityType))} />
            </div>

            <div className="space-y-1.5">
              <div
                aria-invalid={Boolean(contentError) || undefined}
                className={cn(
                  "rounded-lg border overflow-hidden",
                  contentError ? "border-destructive ring-2 ring-destructive/20" : "border-border"
                )}
              >
                <TiptapEditor
                  content={content}
                  onChange={(val) => {
                    setContent(val)
                    if (contentError) setContentError("")
                  }}
                  placeholder={text("Start typing to leave a note...")}
                  toolbarVariant="note"
                  minHeight="160px"
                />
              </div>
              {contentError && (
                <p role="alert" className="text-xs text-destructive">{contentError}</p>
              )}
            </div>

            {/* Create todo task row */}
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Checkbox
                id="create-todo"
                checked={createTodo}
                onCheckedChange={(v) => setCreateTodo(v === true)}
              />
              <Label htmlFor="create-todo" className="text-muted-foreground cursor-pointer">
                {text("Create a")}
              </Label>
              <Select dir={dir} value={todoType} onValueChange={setTodoType}>
                <SelectTrigger dir={dir} className="h-8 min-w-20 text-xs border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent dir={dir} lang={language}>
                  <SelectItem value="todo">{text("todo")}</SelectItem>
                  <SelectItem value="call">{text("call")}</SelectItem>
                  <SelectItem value="email">{text("email")}</SelectItem>
                </SelectContent>
              </Select>
              <span className="text-muted-foreground">{text("task to follow up")}</span>
              <span className="font-semibold text-foreground">
                {propLanguage || language === "ar"
                  ? text("In 3 business days ({weekday})", { weekday: followUpWeekday })
                  : "In 3 business days (Thursday)"}
              </span>
            </div>

            {/* Associated section */}
            <div className="flex items-center gap-2 text-sm text-muted-foreground pt-3 border-t border-border">
              <span>{text("Associated with 1 record")}</span>
              <span className="text-border">—</span>
              <RecordChip label={text(entityLabel(entityType))} />
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
            </div>
          </div>

          {/* Footer */}
          <div className="shrink-0 px-4 py-3 border-t border-border bg-muted/30 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              {language === "ar" ? `${dateStr} • ${timeStr}` : `${dateStr} at ${timeStr} GMT+2`}
            </span>
            <Button
              onClick={handleSave}
              disabled={saving}
              className="bg-teal-600 hover:bg-teal-700 text-white rounded-lg px-5"
            >
              {saving ? text("Saving...") : text("Create note")}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
