"use client"

import * as React from "react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { FormField } from "@/components/shared/FormField"
import { toast } from "sonner"
import { activitiesService } from "@/services/activities"
import type { ActivityEditorProps } from "./types"
import { sanitizeRichText } from "@/components/editor/tiptap-editor"
import dynamic from "next/dynamic"
import { TiptapEditorSkeleton } from "@/components/shared/LoadingSkeleton"

const TiptapEditor = dynamic(
  () => import("@/components/editor/tiptap-editor").then(m => ({ default: m.TiptapEditor })),
  { ssr: false, loading: () => <TiptapEditorSkeleton /> }
)

export function EmailEditorSheet({ open, onClose, onSaved, entityType, entityId, workspaceId }: ActivityEditorProps) {
  const [subject, setSubject] = React.useState("")
  const [body, setBody] = React.useState("")
  const [saving, setSaving] = React.useState(false)

  const handleSave = async () => {
    if (!subject.trim()) return
    setSaving(true)
    try {
      const { error } = await activitiesService.create({
        workspace_id: workspaceId,
        type: "email",
        title: subject,
        description: body ? sanitizeRichText(body) : undefined,
        contact_id: entityType === "contact" ? entityId : undefined,
        company_id: entityType === "company" ? entityId : undefined,
        deal_id: entityType === "deal" ? entityId : undefined,
        ticket_id: entityType === "ticket" ? entityId : undefined,
        completed: true,
      })
      if (error) throw error
      toast.success("Email logged")
      onSaved()
      onClose()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to log email")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={(v) => {
      if (v) { setSubject(""); setBody("") } else { onClose() }
    }}>
      <SheetContent side="bottom" className="h-[440px]">
        <SheetHeader>
          <SheetTitle>Log an email</SheetTitle>
        </SheetHeader>
        <div className="space-y-4 mt-4">
          <FormField label="Subject *" required>
            <Input placeholder="Email subject" value={subject} onChange={(e) => setSubject(e.target.value)} autoFocus />
          </FormField>
          <FormField label="Body">
            <TiptapEditor
              content={body}
              onChange={setBody}
              placeholder="Email body..."
              minHeight="150px"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={handleSave} disabled={!subject.trim() || saving}>
              {saving ? "Saving..." : "Log email"}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
