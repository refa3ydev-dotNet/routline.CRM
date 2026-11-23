"use client"

import * as React from "react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { FormField } from "@/components/shared/FormField"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "sonner"
import { activitiesService } from "@/services/activities"
import type { ActivityEditorProps } from "./types"
import DateTimePicker from "@/components/shared/date-time-picker"

export function MeetingEditorSheet({ open, onClose, onSaved, entityType, entityId, workspaceId }: ActivityEditorProps) {
  const [title, setTitle] = React.useState("")
  const [startDateTime, setStartDateTime] = React.useState("")
  const [endDateTime, setEndDateTime] = React.useState("")
  const [location, setLocation] = React.useState("")
  const [notes, setNotes] = React.useState("")
  const [saving, setSaving] = React.useState(false)

  const handleSave = async () => {
    if (!title.trim()) return
    setSaving(true)
    try {
      const startParts = startDateTime.split(" ")
      const startDate = startParts[0]
      const startTime = startParts.slice(1).join(" ")
      
      const endParts = endDateTime.split(" ")
      const endTime = endParts.slice(1).join(" ")

      const meetingDetails = [
        startTime && `Start: ${startTime}`,
        endTime && `End: ${endTime}`,
        location && `Location: ${location}`
      ].filter(Boolean).join(' | ')

      const fullDescription = [notes, meetingDetails].filter(Boolean).join('\n\n')

      const { error } = await activitiesService.create({
        workspace_id: workspaceId,
        type: "meeting",
        title,
        description: fullDescription || undefined,
        contact_id: entityType === "contact" ? entityId : undefined,
        company_id: entityType === "company" ? entityId : undefined,
        deal_id: entityType === "deal" ? entityId : undefined,
        ticket_id: entityType === "ticket" ? entityId : undefined,
        due_date: startDate || undefined,
        completed: false,
      })
      if (error) throw error
      toast.success("Meeting logged")
      onSaved()
      onClose()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to log meeting")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={(v) => {
      if (v) { setTitle(""); setStartDateTime(""); setEndDateTime(""); setLocation(""); setNotes("") } else { onClose() }
    }}>
      <SheetContent side="bottom" className="h-[480px]">
        <SheetHeader>
          <SheetTitle>Log a meeting</SheetTitle>
        </SheetHeader>
        <div className="space-y-4 mt-4">
          <Input placeholder="Meeting title *" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Start time">
              <DateTimePicker value={startDateTime} onChange={setStartDateTime} />
            </FormField>
            <FormField label="End time">
              <DateTimePicker value={endDateTime} onChange={setEndDateTime} />
            </FormField>
          </div>
          <Input placeholder="Location (optional)" value={location} onChange={(e) => setLocation(e.target.value)} />
          <Textarea placeholder="Notes..." value={notes} onChange={(e) => setNotes(e.target.value)} className="resize-none" rows={4} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={handleSave} disabled={!title.trim() || saving}>
              {saving ? "Saving..." : "Log meeting"}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
