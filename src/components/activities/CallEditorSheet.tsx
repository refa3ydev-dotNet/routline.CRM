"use client"

import * as React from "react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import DateTimePicker from "@/components/shared/date-time-picker"
import { ar as arabicLocale } from "date-fns/locale"
import { toast } from "sonner"
import { activitiesService } from "@/services/activities"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import {
  CALL_DIRECTION_OPTIONS,
  CALL_OUTCOME_OPTIONS,
  formatLocalCallDateTime,
  pickerCallDateTimeToIso,
} from "@/lib/field-configs/calls"
import { displayDir, displayText } from "@/lib/application-i18n"
import { normalizePhoneDigits, toLatinDigits } from "@/lib/locale-number"
import { serviceErrorText } from "@/lib/service-error"
import type { CallDirection } from "@/lib/types/crm"
import type { ActivityEditorProps } from "./types"
import { Phone } from "lucide-react"

const CALL_DURATION_REGEX = /^(\d+|\d{1,3}:[0-5]\d(:[0-5]\d)?)$/
const PHONE_REGEX = /^[+\d\s().-]{3,60}$/

interface CallFieldErrors {
  callDate?: string
  duration?: string
  phoneNumber?: string
}

export function CallEditorSheet({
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
  const text = React.useCallback(
    (value: string, params?: Record<string, string | number>) =>
      displayText({ language }, value, params),
    [language]
  )

  const [title, setTitle] = React.useState("")
  const [direction, setDirection] = React.useState<CallDirection>("outbound")
  const [outcome, setOutcome] = React.useState("connected")
  const [duration, setDuration] = React.useState("")
  const [phoneNumber, setPhoneNumber] = React.useState("")
  const [callDate, setCallDate] = React.useState(() => formatLocalCallDateTime())
  const [notes, setNotes] = React.useState("")
  const [fieldErrors, setFieldErrors] = React.useState<CallFieldErrors>({})
  const [saving, setSaving] = React.useState(false)

  const validate = (): { ok: boolean; isoDate?: string; normalizedDuration?: string; normalizedPhone?: string } => {
    const nextErrors: CallFieldErrors = {}
    const isoDate = pickerCallDateTimeToIso(callDate)
    if (!callDate.trim() || !isoDate || Number.isNaN(Date.parse(isoDate))) {
      nextErrors.callDate = text("Enter a valid call date & time")
    }
    const normalizedDuration = toLatinDigits(duration.trim())
    if (normalizedDuration && !CALL_DURATION_REGEX.test(normalizedDuration)) {
      nextErrors.duration = text("Enter duration as MM:SS or seconds (e.g. 05:30)")
    }
    const normalizedPhone = normalizePhoneDigits(phoneNumber.trim())
    if (normalizedPhone && !PHONE_REGEX.test(normalizedPhone)) {
      nextErrors.phoneNumber = text("Enter a valid phone number")
    }

    setFieldErrors(nextErrors)
    return { ok: Object.keys(nextErrors).length === 0, isoDate, normalizedDuration, normalizedPhone }
  }

  const handleSave = async () => {
    const { ok, isoDate, normalizedDuration, normalizedPhone } = validate()
    if (!ok) return

    setSaving(true)
    try {
      const outcomeLabel =
        CALL_OUTCOME_OPTIONS.find((opt) => opt.value === outcome)?.label ?? outcome
      const trimmedTitle = title.trim()
      const { error } = await activitiesService.create({
        workspace_id: workspaceId ?? undefined,
        type: "call",
        title: trimmedTitle || `${text("Call")}: ${text(outcomeLabel)}`,
        description: notes.trim() || undefined,
        contact_id: entityType === "contact" ? entityId : undefined,
        company_id: entityType === "company" ? entityId : undefined,
        deal_id: entityType === "deal" ? entityId : undefined,
        ticket_id: entityType === "ticket" ? entityId : undefined,
        call_direction: direction,
        call_outcome: outcome,
        call_duration: normalizedDuration || undefined,
        phone_number: normalizedPhone || undefined,
        due_date: isoDate,
        completed: true,
      })
      if (error) {
        toast.error(serviceErrorText(language, error, text("Failed to log call")))
        return
      }
      toast.success(text("Call logged"))
      setTitle("")
      setDirection("outbound")
      setOutcome("connected")
      setDuration("")
      setPhoneNumber("")
      setCallDate(formatLocalCallDateTime())
      setNotes("")
      setFieldErrors({})
      onSaved()
      onClose()
    } catch {
      toast.error(text("Failed to log call"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) { setFieldErrors({}); onClose() } }}>
      <SheetContent
        side="bottom"
        dir={dir}
        lang={language}
        closeLabel={text("Close")}
        className="h-[480px] flex flex-col p-0 overflow-hidden"
      >
        <SheetHeader className="px-6 py-3 border-b border-border bg-primary/5 flex-row items-center justify-between space-y-0">
          <SheetTitle className="text-sm font-semibold flex items-center gap-2">
            <Phone className="h-4 w-4 text-primary" />
            {text("Log a call")}
          </SheetTitle>
        </SheetHeader>

        <div className="flex-1 p-6 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <Label className="text-xs">{text("Call direction")}</Label>
              <Select dir={dir} value={direction} onValueChange={(v) => setDirection(v as CallDirection)}>
                <SelectTrigger dir={dir} className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent dir={dir} lang={language}>
                  {CALL_DIRECTION_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {text(opt.label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs">{text("Call outcome")}</Label>
              <Select dir={dir} value={outcome} onValueChange={setOutcome}>
                <SelectTrigger dir={dir} className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent dir={dir} lang={language}>
                  {CALL_OUTCOME_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {text(opt.label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs">{text("Call date & time")}</Label>
              <div className="mt-1">
                <DateTimePicker
                  dir={dir}
                  locale={language === "ar" ? arabicLocale : undefined}
                  dateLabel={text("Call date & time")}
                  timeLabel={text("Time")}
                  value={callDate}
                  onChange={(val) => {
                    setCallDate(val)
                    if (fieldErrors.callDate) setFieldErrors((prev) => ({ ...prev, callDate: undefined }))
                  }}
                  placeholder={text("Select date & time")}
                />
              </div>
              {fieldErrors.callDate && (
                <p role="alert" className="text-xs text-destructive mt-1">{fieldErrors.callDate}</p>
              )}
            </div>

            <div>
              <Label htmlFor="call-editor-duration" className="text-xs">{text("Call duration")}</Label>
              <Input
                id="call-editor-duration"
                dir="ltr"
                aria-invalid={Boolean(fieldErrors.duration) || undefined}
                value={duration}
                onChange={(e) => {
                  setDuration(e.target.value)
                  if (fieldErrors.duration) setFieldErrors((prev) => ({ ...prev, duration: undefined }))
                }}
                placeholder={text("e.g. 05:30")}
                className="mt-1"
              />
              {fieldErrors.duration && (
                <p role="alert" className="text-xs text-destructive mt-1">{fieldErrors.duration}</p>
              )}
            </div>

            <div>
              <Label htmlFor="call-editor-phone" className="text-xs">{text("Phone number")}</Label>
              <Input
                id="call-editor-phone"
                dir="ltr"
                maxLength={60}
                aria-invalid={Boolean(fieldErrors.phoneNumber) || undefined}
                value={phoneNumber}
                onChange={(e) => {
                  setPhoneNumber(e.target.value)
                  if (fieldErrors.phoneNumber) setFieldErrors((prev) => ({ ...prev, phoneNumber: undefined }))
                }}
                placeholder="+20 100 000 0000"
                className="mt-1"
              />
              {fieldErrors.phoneNumber && (
                <p role="alert" className="text-xs text-destructive mt-1">{fieldErrors.phoneNumber}</p>
              )}
            </div>
          </div>

          <div>
            <Label htmlFor="call-editor-title" className="text-xs">{text("Call title")}</Label>
            <Input
              id="call-editor-title"
              maxLength={250}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={text("Optional — derived automatically if left blank")}
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="call-editor-notes" className="text-xs">{text("Call notes")}</Label>
            <Textarea
              id="call-editor-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={text("Call notes...")}
              rows={3}
              className="mt-1"
            />
          </div>
        </div>

        <div className="px-6 py-3 border-t border-border flex items-center justify-end gap-2 bg-background">
          <Button variant="outline" size="sm" onClick={() => { setFieldErrors({}); onClose() }}>
            {text("Cancel")}
          </Button>
          <Button size="sm" onClick={handleSave} disabled={saving} className="bg-primary text-primary-foreground">
            {saving ? text("Saving...") : text("Log a call")}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
