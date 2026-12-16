'use client'

import * as React from 'react'
import { Loader2, Phone } from 'lucide-react'
import { toast } from 'sonner'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FormField } from '@/components/shared/FormField'
import DateTimePicker from '@/components/shared/date-time-picker'
import { callsService } from '@/services/calls'
import { authService } from '@/services/auth'
import { contactsService } from '@/services/contacts'
import { companiesService } from '@/services/companies'
import { dealsService } from '@/services/deals'
import { ticketsService } from '@/services/tickets'
import { useAuth } from '@/hooks/use-auth'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import {
  CALL_DIRECTION_OPTIONS,
  CALL_OUTCOME_OPTIONS,
  formatLocalCallDateTime,
  pickerCallDateTimeToIso,
} from '@/lib/field-configs/calls'
import { displayText } from '@/lib/application-i18n'
import { serviceErrorText } from '@/lib/service-error'
import type { Profile } from '@/lib/types/crm'

interface CreateCallSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
  ownerId?: string | null
  defaultContactId?: string | null
  defaultCompanyId?: string | null
  defaultDealId?: string | null
  defaultTicketId?: string | null
}

interface LinkedOption {
  id: string
  label: string
}

const PHONE_REGEX = /^[+\d\s().-]{3,60}$/

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

interface CallFormErrors {
  call_at?: string
  duration_seconds?: string
  phone_number?: string
  recording_url?: string
}

export function CreateCallSheet({
  open,
  onOpenChange,
  onSuccess,
  ownerId: defaultOwnerId,
  defaultContactId,
  defaultCompanyId,
  defaultDealId,
  defaultTicketId,
}: CreateCallSheetProps) {
  const { workspaceId, user } = useAuth()
  const { language, dir } = useSettingsLanguage()
  const text = (key: string, params?: Record<string, string | number>) =>
    displayText({ language }, key, params)

  const [title, setTitle] = React.useState('')
  const [direction, setDirection] = React.useState<string>('outbound')
  const [outcome, setOutcome] = React.useState<string>('connected')
  const [callAt, setCallAt] = React.useState<string>(() => formatLocalCallDateTime())
  const [durationSeconds, setDurationSeconds] = React.useState('')
  const [phoneNumber, setPhoneNumber] = React.useState('')
  const [recordingUrl, setRecordingUrl] = React.useState('')
  const [description, setDescription] = React.useState('')

  const [ownerId, setOwnerId] = React.useState(defaultOwnerId || user?.profileId || 'unassigned')
  const [contactId, setContactId] = React.useState(defaultContactId || 'none')
  const [companyId, setCompanyId] = React.useState(defaultCompanyId || 'none')
  const [dealId, setDealId] = React.useState(defaultDealId || 'none')
  const [ticketId, setTicketId] = React.useState(defaultTicketId || 'none')

  const [owners, setOwners] = React.useState<Profile[]>([])
  const [contacts, setContacts] = React.useState<LinkedOption[]>([])
  const [companies, setCompanies] = React.useState<LinkedOption[]>([])
  const [deals, setDeals] = React.useState<LinkedOption[]>([])
  const [tickets, setTickets] = React.useState<LinkedOption[]>([])
  const [fieldErrors, setFieldErrors] = React.useState<CallFormErrors>({})
  const [isSaving, setIsSaving] = React.useState(false)

  React.useEffect(() => {
    if (!open || !workspaceId) return
    let active = true

    authService
      .listProfiles(workspaceId)
      .then(({ data }) => {
        if (active && data) setOwners(data)
      })
      .catch(() => {})

    contactsService
      .getAll({ workspace_id: workspaceId, limit: 50 })
      .then(({ data }) => {
        if (active && data) {
          setContacts(
            data.map((c) => ({
              id: c.id,
              label: `${c.first_name || ''} ${c.last_name || ''}`.trim() || c.email || c.id,
            }))
          )
        }
      })
      .catch(() => {})

    companiesService
      .getAll({ workspace_id: workspaceId, limit: 50 })
      .then(({ data }) => {
        if (active && data) {
          setCompanies(data.map((c) => ({ id: c.id, label: c.name || c.id })))
        }
      })
      .catch(() => {})

    dealsService
      .getAll({}, { limit: 50 })
      .then(({ data }) => {
        if (active && data) {
          setDeals(data.map((d) => ({ id: d.id, label: d.title || d.id })))
        }
      })
      .catch(() => {})

    ticketsService
      .getAll({}, { limit: 50 })
      .then(({ data }) => {
        if (active && data) {
          setTickets(data.map((t) => ({ id: t.id, label: t.subject || t.id })))
        }
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [open, workspaceId])

  const resetForm = React.useCallback(() => {
    setTitle('')
    setDirection('outbound')
    setOutcome('connected')
    setCallAt(formatLocalCallDateTime())
    setDurationSeconds('')
    setPhoneNumber('')
    setRecordingUrl('')
    setDescription('')
    setOwnerId(defaultOwnerId || user?.profileId || 'unassigned')
    setContactId(defaultContactId || 'none')
    setCompanyId(defaultCompanyId || 'none')
    setDealId(defaultDealId || 'none')
    setTicketId(defaultTicketId || 'none')
    setFieldErrors({})
  }, [defaultOwnerId, user?.profileId, defaultContactId, defaultCompanyId, defaultDealId, defaultTicketId])

  const submitCall = async (addAnother = false) => {
    const nextErrors: CallFormErrors = {}
    const isoCallAt = pickerCallDateTimeToIso(callAt)
    if (!callAt.trim() || !isoCallAt || Number.isNaN(Date.parse(isoCallAt))) {
      nextErrors.call_at = text('Enter a valid call date & time')
    }

    const trimmedDuration = durationSeconds.trim()
    let parsedDuration: number | undefined
    if (trimmedDuration !== '') {
      const num = Number(trimmedDuration)
      if (!Number.isFinite(num) || num < 0 || num > 86400) {
        nextErrors.duration_seconds = text('Duration must be between 0 and 86,400 seconds')
      } else {
        parsedDuration = num
      }
    }

    const trimmedPhone = phoneNumber.trim()
    if (trimmedPhone && !PHONE_REGEX.test(trimmedPhone)) {
      nextErrors.phone_number = text('Enter a valid phone number')
    }

    const trimmedRecordingUrl = recordingUrl.trim()
    if (trimmedRecordingUrl && !isValidHttpUrl(trimmedRecordingUrl)) {
      nextErrors.recording_url = text('Enter a valid recording URL (http:// or https://)')
    }

    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setIsSaving(true)
    try {
      const res = await callsService.create({
        title: title.trim() || undefined,
        call_direction: direction,
        call_outcome: outcome || null,
        call_at: isoCallAt,
        duration_seconds: parsedDuration,
        phone_number: trimmedPhone || null,
        recording_url: trimmedRecordingUrl || null,
        description: description.trim() || null,
        owner_id: ownerId && ownerId !== 'unassigned' ? ownerId : null,
        contact_id: contactId !== 'none' ? contactId : null,
        company_id: companyId !== 'none' ? companyId : null,
        deal_id: dealId !== 'none' ? dealId : null,
        ticket_id: ticketId !== 'none' ? ticketId : null,
      })

      if (res.error) {
        toast.error(serviceErrorText(language, res.error, text('Failed to log call')))
        return
      }

      toast.success(text('Call logged'))
      resetForm()
      onSuccess()
      if (!addAnother) {
        onOpenChange(false)
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : text('Failed to log call'))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={dir === 'rtl' ? 'left' : 'right'}
        dir={dir}
        lang={language}
        closeLabel={text('Close')}
        className="sm:max-w-[580px] p-0 border-s border-border flex flex-col text-start"
      >
        <SheetHeader className="shrink-0 p-6 border-b border-border bg-muted/50">
          <SheetDescription className="sr-only">{text('Log a call')}</SheetDescription>
          <SheetTitle className="text-xl font-bold text-foreground flex items-center gap-2">
            <Phone className="h-5 w-5 text-primary" />
            {text('Log a call')}
          </SheetTitle>
        </SheetHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            void submitCall(false)
          }}
          noValidate
          className="flex-1 flex flex-col min-h-0 overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5 crm-scrollbar">
            <FormField label={text('Call title')}>
              <Input
                name="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={text('Optional — derived automatically if left blank')}
                maxLength={250}
                className="h-10"
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label={text('Direction')}>
                <Select dir={dir} value={direction} onValueChange={setDirection}>
                  <SelectTrigger className="h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent dir={dir} position="popper" sideOffset={4}>
                    {CALL_DIRECTION_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {language === 'ar' ? opt.labelAr : opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label={text('Outcome')}>
                <Select dir={dir} value={outcome} onValueChange={setOutcome}>
                  <SelectTrigger className="h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent dir={dir} position="popper" sideOffset={4}>
                    {CALL_OUTCOME_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {language === 'ar' ? opt.labelAr : opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label={text('Call date & time')} error={fieldErrors.call_at}>
                <DateTimePicker
                  dir={dir}
                  value={callAt}
                  onChange={(val) => {
                    setCallAt(val)
                    if (fieldErrors.call_at) setFieldErrors((prev) => ({ ...prev, call_at: undefined }))
                  }}
                  dateLabel={text('Call date & time')}
                  timeLabel={text('Activity date')}
                />
              </FormField>

              <FormField label={text('Duration (seconds)')} error={fieldErrors.duration_seconds}>
                <Input
                  name="duration_seconds"
                  type="number"
                  min={0}
                  max={86400}
                  dir="ltr"
                  aria-invalid={Boolean(fieldErrors.duration_seconds) || undefined}
                  placeholder="120"
                  value={durationSeconds}
                  onChange={(e) => {
                    setDurationSeconds(e.target.value)
                    if (fieldErrors.duration_seconds) {
                      setFieldErrors((prev) => ({ ...prev, duration_seconds: undefined }))
                    }
                  }}
                  className="h-10 text-start"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label={text('Phone number')} error={fieldErrors.phone_number}>
                <Input
                  name="phone_number"
                  type="tel"
                  dir="ltr"
                  aria-invalid={Boolean(fieldErrors.phone_number) || undefined}
                  placeholder="+1 555 0100"
                  value={phoneNumber}
                  onChange={(e) => {
                    setPhoneNumber(e.target.value)
                    if (fieldErrors.phone_number) {
                      setFieldErrors((prev) => ({ ...prev, phone_number: undefined }))
                    }
                  }}
                  maxLength={60}
                  className="h-10 text-start"
                />
              </FormField>

              <FormField label={text('Recording URL')} error={fieldErrors.recording_url}>
                <Input
                  name="recording_url"
                  type="url"
                  dir="ltr"
                  aria-invalid={Boolean(fieldErrors.recording_url) || undefined}
                  placeholder="https://..."
                  value={recordingUrl}
                  onChange={(e) => {
                    setRecordingUrl(e.target.value)
                    if (fieldErrors.recording_url) {
                      setFieldErrors((prev) => ({ ...prev, recording_url: undefined }))
                    }
                  }}
                  className="h-10 text-start"
                />
              </FormField>
            </div>

            <FormField label={text('Call notes')}>
              <Textarea
                name="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={text('Call notes...')}
                rows={4}
                className="resize-none"
              />
            </FormField>

            <FormField label={text('Owner')}>
              <Select dir={dir} value={ownerId} onValueChange={setOwnerId}>
                <SelectTrigger className="h-10">
                  <SelectValue placeholder={text('Select owner')} />
                </SelectTrigger>
                <SelectContent dir={dir} position="popper" sideOffset={4}>
                  <SelectItem value="unassigned">{text('Unassigned')}</SelectItem>
                  {owners.map((owner) => {
                    const label =
                      `${owner.first_name || ''} ${owner.last_name || ''}`.trim() || owner.id
                    return (
                      <SelectItem key={owner.id} value={owner.id}>
                        {label}
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label={text('Contact')}>
                <Select dir={dir} value={contactId} onValueChange={setContactId}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder={text('None')} />
                  </SelectTrigger>
                  <SelectContent dir={dir} position="popper" sideOffset={4}>
                    <SelectItem value="none">{text('None')}</SelectItem>
                    {contacts.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label={text('Company')}>
                <Select dir={dir} value={companyId} onValueChange={setCompanyId}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder={text('None')} />
                  </SelectTrigger>
                  <SelectContent dir={dir} position="popper" sideOffset={4}>
                    <SelectItem value="none">{text('None')}</SelectItem>
                    {companies.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label={text('Deal')}>
                <Select dir={dir} value={dealId} onValueChange={setDealId}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder={text('None')} />
                  </SelectTrigger>
                  <SelectContent dir={dir} position="popper" sideOffset={4}>
                    <SelectItem value="none">{text('None')}</SelectItem>
                    {deals.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label={text('Ticket')}>
                <Select dir={dir} value={ticketId} onValueChange={setTicketId}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder={text('No ticket')} />
                  </SelectTrigger>
                  <SelectContent dir={dir} position="popper" sideOffset={4}>
                    <SelectItem value="none">{text('No ticket')}</SelectItem>
                    {tickets.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            </div>
          </div>

          <div className="shrink-0 px-6 py-4 border-t border-border bg-background flex items-center gap-2 justify-end">
            <Button
              type="submit"
              disabled={isSaving}
              className="h-9 text-[13px] font-semibold bg-primary text-primary-foreground hover:bg-primary/90 border-0 shadow-sm disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin me-1.5" />
                  {text('Logging call...')}
                </>
              ) : (
                text('Log call')
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => void submitCall(true)}
              className="h-9 text-[13px] font-semibold border-border text-foreground hover:bg-muted/50"
            >
              {text('Save & log another')}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-9 text-[13px] font-semibold border-border text-foreground hover:bg-muted/50"
            >
              {text('Cancel')}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
