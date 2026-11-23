'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Building2,
  Calendar,
  Clock,
  ExternalLink,
  History,
  Link2,
  Loader2,
  Phone,
  PhoneIncoming,
  PhoneOutgoing,
  Save,
  Ticket,
  Trash2,
  TrendingUp,
  User,
} from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { FormField } from '@/components/shared/FormField'
import DateTimePicker from '@/components/shared/date-time-picker'
import { PropertyHistoryPanel } from '@/components/crm/PropertyHistoryPanel'
import { DeleteConfirmDialog } from '@/components/crm/detail/DeleteConfirmDialog'
import { CrmDateCell } from '@/components/crm/CrmDateCell'

import { callsService } from '@/services/calls'
import { authService } from '@/services/auth'
import { contactsService } from '@/services/contacts'
import { companiesService } from '@/services/companies'
import { dealsService } from '@/services/deals'
import { ticketsService } from '@/services/tickets'
import { useAuth } from '@/hooks/use-auth'
import { usePermissions } from '@/hooks/use-permissions'
import { useRealtimeRecords } from '@/hooks/use-realtime-records'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { isMockMode } from '@/lib/api-mode'
import {
  CALL_DIRECTION_OPTIONS,
  CALL_OUTCOME_OPTIONS,
  formatLocalCallDateTime,
  pickerCallDateTimeToIso,
} from '@/lib/field-configs/calls'
import { displayText } from '@/lib/application-i18n'
import { serviceErrorText } from '@/lib/service-error'
import type { CallRecord, Profile } from '@/lib/types/crm'

interface LinkedOption {
  id: string
  label: string
}

function toPickerDateTime(iso?: string | null): string {
  if (!iso) return ''
  return formatLocalCallDateTime(iso)
}

function normalizeDirectionValue(value?: string | null): 'inbound' | 'outbound' {
  const lower = (value ?? '').trim().toLowerCase()
  return lower === 'inbound' || lower === 'incoming' || lower === 'in' ? 'inbound' : 'outbound'
}

function normalizeOutcomeValue(value?: string | null): string {
  if (!value) return 'none'
  const lower = value.trim().toLowerCase().replace(/[\s-]+/g, '_')
  if (lower === 'left_voicemail') return 'voicemail'
  return lower || 'none'
}

export default function CallDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const callId = params?.id ?? ''
  const { workspaceId, loading: authLoading } = useAuth()
  const { canEdit, canDelete } = usePermissions()
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback(
    (key: string, p?: Record<string, string | number>) => displayText({ language }, key, p),
    [language]
  )

  const [call, setCall] = React.useState<CallRecord | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [notFound, setNotFound] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [historyOpen, setHistoryOpen] = React.useState(false)
  const [staleConflict, setStaleConflict] = React.useState(false)

  const [title, setTitle] = React.useState('')
  const [direction, setDirection] = React.useState<'inbound' | 'outbound'>('outbound')
  const [outcome, setOutcome] = React.useState('none')
  const [durationInput, setDurationInput] = React.useState('')
  const [phoneNumber, setPhoneNumber] = React.useState('')
  const [recordingUrl, setRecordingUrl] = React.useState('')
  const [callAtInput, setCallAtInput] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [transcript, setTranscript] = React.useState('')

  const [ownerId, setOwnerId] = React.useState('unassigned')
  const [contactId, setContactId] = React.useState('none')
  const [companyId, setCompanyId] = React.useState('none')
  const [dealId, setDealId] = React.useState('none')
  const [ticketId, setTicketId] = React.useState('none')

  const [owners, setOwners] = React.useState<Profile[]>([])
  const [contacts, setContacts] = React.useState<LinkedOption[]>([])
  const [companies, setCompanies] = React.useState<LinkedOption[]>([])
  const [deals, setDeals] = React.useState<LinkedOption[]>([])
  const [tickets, setTickets] = React.useState<LinkedOption[]>([])

  const syncFormFromCall = React.useCallback((c: CallRecord) => {
    setCall(c)
    setTitle(c.title ?? '')
    setDirection(normalizeDirectionValue(c.call_direction))
    setOutcome(normalizeOutcomeValue(c.call_outcome))
    setDurationInput(
      c.duration_seconds !== null && c.duration_seconds !== undefined
        ? String(c.duration_seconds)
        : (c.call_duration ?? '')
    )
    setPhoneNumber(c.phone_number ?? '')
    setRecordingUrl(c.recording_url ?? c.call_recording_url ?? '')
    setCallAtInput(toPickerDateTime(c.call_at || c.created_at))
    setDescription(c.description ?? '')
    setTranscript(c.transcript ?? '')
    setOwnerId(c.owner_id || 'unassigned')
    setContactId(c.contact_id || 'none')
    setCompanyId(c.company_id || 'none')
    setDealId(c.deal_id || 'none')
    setTicketId(c.ticket_id || 'none')
    setStaleConflict(false)
  }, [])

  const isDirty = React.useMemo(() => {
    if (!call) return false
    const origDuration =
      call.duration_seconds !== null && call.duration_seconds !== undefined
        ? String(call.duration_seconds)
        : (call.call_duration ?? '')
    return (
      title !== (call.title ?? '') ||
      direction !== normalizeDirectionValue(call.call_direction) ||
      outcome !== normalizeOutcomeValue(call.call_outcome) ||
      durationInput !== origDuration ||
      phoneNumber !== (call.phone_number ?? '') ||
      recordingUrl !== (call.recording_url ?? call.call_recording_url ?? '') ||
      callAtInput !== toPickerDateTime(call.call_at || call.created_at) ||
      description !== (call.description ?? '') ||
      transcript !== (call.transcript ?? '') ||
      ownerId !== (call.owner_id || 'unassigned') ||
      contactId !== (call.contact_id || 'none') ||
      companyId !== (call.company_id || 'none') ||
      dealId !== (call.deal_id || 'none') ||
      ticketId !== (call.ticket_id || 'none')
    )
  }, [
    call,
    title,
    direction,
    outcome,
    durationInput,
    phoneNumber,
    recordingUrl,
    callAtInput,
    description,
    transcript,
    ownerId,
    contactId,
    companyId,
    dealId,
    ticketId,
  ])

  const loadCall = React.useCallback(
    async (signal?: AbortSignal) => {
      if (!callId || !workspaceId) return
      setLoading(true)
      try {
        const res = await callsService.getById(callId, workspaceId, signal)
        if (signal?.aborted) return
        if (res.error || !res.data) {
          setNotFound(true)
          setCall(null)
          return
        }
        setNotFound(false)
        syncFormFromCall(res.data)
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [callId, workspaceId, syncFormFromCall]
  )

  React.useEffect(() => {
    if (authLoading || !workspaceId || !callId) return
    const controller = new AbortController()
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) void loadCall(controller.signal)
    })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [authLoading, workspaceId, callId, loadCall])

  React.useEffect(() => {
    if (!workspaceId) return
    let active = true
    authService.listProfiles(workspaceId).then(({ data }) => {
      if (active && data) setOwners(data)
    }).catch(() => {})
    contactsService.getAll({ workspace_id: workspaceId, limit: 50 }).then(({ data }) => {
      if (active && data) {
        setContacts(
          data.map((c) => ({
            id: c.id,
            label: `${c.first_name || ''} ${c.last_name || ''}`.trim() || c.email || c.id,
          }))
        )
      }
    }).catch(() => {})
    companiesService.getAll({ workspace_id: workspaceId, limit: 50 }).then(({ data }) => {
      if (active && data) setCompanies(data.map((c) => ({ id: c.id, label: c.name || c.id })))
    }).catch(() => {})
    dealsService.getAll({}, { limit: 50 }).then(({ data }) => {
      if (active && data) setDeals(data.map((d) => ({ id: d.id, label: d.title || d.id })))
    }).catch(() => {})
    ticketsService.getAll({}, { limit: 50 }).then(({ data }) => {
      if (active && data) setTickets(data.map((t) => ({ id: t.id, label: t.subject || t.id })))
    }).catch(() => {})
    return () => {
      active = false
    }
  }, [workspaceId])

  useRealtimeRecords({
    workspaceId,
    resources: ['calls'],
    enabled: !isMockMode && Boolean(workspaceId),
    onChange: () => {
      if (isDirty) {
        setStaleConflict(true)
      } else {
        void loadCall()
      }
    },
  })

  const handleSave = async () => {
    if (!call) return
    setSaving(true)
    try {
      const trimmedDuration = durationInput.trim()
      const numericDuration = trimmedDuration !== '' ? Number(trimmedDuration) : NaN
      const durationPayload =
        trimmedDuration === ''
          ? { duration_seconds: null, call_duration: null }
          : Number.isInteger(numericDuration)
            ? { duration_seconds: numericDuration }
            : { call_duration: trimmedDuration }

      const nextContactId = contactId === 'none' ? null : contactId
      const nextCompanyId = companyId === 'none' ? null : companyId
      const nextDealId = dealId === 'none' ? null : dealId
      const nextTicketId = ticketId === 'none' ? null : ticketId

      const res = await callsService.update(
        call.id,
        {
          title: title.trim() || undefined,
          call_direction: direction,
          call_outcome: outcome === 'none' ? null : outcome,
          ...durationPayload,
          phone_number: phoneNumber.trim() || null,
          recording_url: recordingUrl.trim() || null,
          call_at:
            callAtInput !== toPickerDateTime(call.call_at || call.created_at)
              ? pickerCallDateTimeToIso(callAtInput)
              : undefined,
          description: description.trim() || null,
          transcript: transcript.trim() || null,
          owner_id: ownerId === 'unassigned' ? null : ownerId,
          ...(nextContactId !== (call.contact_id ?? null) ? { contact_id: nextContactId } : {}),
          ...(nextCompanyId !== (call.company_id ?? null) ? { company_id: nextCompanyId } : {}),
          ...(nextDealId !== (call.deal_id ?? null) ? { deal_id: nextDealId } : {}),
          ...(nextTicketId !== (call.ticket_id ?? null) ? { ticket_id: nextTicketId } : {}),
        },
        workspaceId ?? undefined,
        call.version
      )

      if (res.error || !res.data) {
        if (res.error?.status === 412 || res.error?.status === 409) {
          setStaleConflict(true)
        }
        toast.error(serviceErrorText(language, res.error, text('Failed to update call')))
        return
      }

      syncFormFromCall(res.data)
      toast.success(text('Call updated'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!call) return
    const res = await callsService.delete(call.id, workspaceId ?? undefined, call.version)
    if (res.error) {
      toast.error(serviceErrorText(language, res.error, text('Failed to delete call')))
      return
    }
    toast.success(text('Call deleted'))
    router.push('/calls')
  }

  const safeRecordingUrl = React.useMemo(() => {
    const u = (call?.recording_url ?? call?.call_recording_url ?? '').trim()
    return u.startsWith('http://') || u.startsWith('https://') ? u : null
  }, [call])

  if (loading) {
    return (
      <div dir={dir} lang={language} className="p-6 max-w-6xl mx-auto space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-[460px] lg:col-span-2 rounded-xl" />
          <Skeleton className="h-[380px] rounded-xl" />
        </div>
      </div>
    )
  }

  if (notFound || !call) {
    return (
      <div dir={dir} lang={language} className="flex flex-col items-center justify-center min-h-[420px] p-8 text-center">
        <Phone className="h-10 w-10 text-muted-foreground mb-3" />
        <h2 className="text-lg font-semibold text-foreground mb-1">{text('Call not found')}</h2>
        <p className="text-sm text-muted-foreground mb-4">
          {text('The call you are looking for does not exist or has been deleted.')}
        </p>
        <Link href="/calls">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 me-1.5 rtl:rotate-180" />
            {text('Back to calls')}
          </Button>
        </Link>
      </div>
    )
  }

  const currentDirection = normalizeDirectionValue(direction)

  return (
    <div dir={dir} lang={language} className="flex flex-col h-full bg-background overflow-auto">
      <div className="border-b border-border px-6 py-4 flex flex-wrap items-center justify-between gap-3 bg-background sticky top-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <Link href="/calls">
            <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              {text('Back to calls')}
            </Button>
          </Link>
          <span className="text-border">/</span>
          <div className="flex items-center gap-2 min-w-0">
            {currentDirection === 'inbound' ? (
              <PhoneIncoming className="h-4 w-4 text-status-success shrink-0" />
            ) : (
              <PhoneOutgoing className="h-4 w-4 text-primary shrink-0" />
            )}
            <h1 dir="auto" className="text-base font-bold text-foreground truncate">
              {call.title || text('Call')}
            </h1>
            {call.call_duration && (
              <Badge variant="secondary" className="text-xs shrink-0">
                <Clock className="h-3 w-3 me-1" />
                <bdi dir="ltr">{call.call_duration}</bdi>
              </Badge>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setHistoryOpen(true)}
            className="gap-1.5"
          >
            <History className="h-3.5 w-3.5" />
            {text('Property History')}
          </Button>
          {canEdit && (
            <Button
              size="sm"
              disabled={saving || !isDirty}
              onClick={() => void handleSave()}
              className="gap-1.5"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {text('Save changes')}
            </Button>
          )}
          {canDelete && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteOpen(true)}
              className="gap-1.5 text-destructive hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {text('Delete')}
            </Button>
          )}
        </div>
      </div>

      {staleConflict && (
        <div className="px-6 py-2.5 bg-amber-500/10 border-b border-amber-500/30 flex items-center justify-between gap-3 text-xs text-foreground">
          <span>{text('This call was updated elsewhere. Reload to get the latest version.')}</span>
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => void loadCall()}>
            {text('Reload')}
          </Button>
        </div>
      )}

      <div className="p-6 max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5 bg-card border border-border rounded-xl p-6 shadow-sm">
          <FormField label={text('Call title')}>
            <Input
              value={title}
              disabled={!canEdit}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={250}
              className="h-10 font-medium"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label={text('Direction')}>
              <Select
                dir={dir}
                disabled={!canEdit}
                value={direction}
                onValueChange={(v) => setDirection(v === 'inbound' ? 'inbound' : 'outbound')}
              >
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
              <Select dir={dir} disabled={!canEdit} value={outcome} onValueChange={setOutcome}>
                <SelectTrigger className="h-10">
                  <SelectValue placeholder={text('None')} />
                </SelectTrigger>
                <SelectContent dir={dir} position="popper" sideOffset={4}>
                  <SelectItem value="none">{text('None')}</SelectItem>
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
            <FormField label={text('Call date & time')}>
              {canEdit ? (
                <DateTimePicker
                  dir={dir}
                  value={callAtInput}
                  onChange={setCallAtInput}
                  dateLabel={text('Call date & time')}
                  timeLabel={text('Activity date')}
                />
              ) : (
                <div className="h-10 px-3 flex items-center rounded-md border border-border bg-muted/40">
                  <CrmDateCell date={call.call_at || call.created_at} language={language} showTime />
                </div>
              )}
            </FormField>

            <FormField label={text('Call duration')}>
              <Input
                value={durationInput}
                disabled={!canEdit}
                dir="ltr"
                placeholder="120 / 2m 0s"
                onChange={(e) => setDurationInput(e.target.value)}
                className="h-10 text-start"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label={text('Phone number')}>
              <Input
                value={phoneNumber}
                disabled={!canEdit}
                type="tel"
                dir="ltr"
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="h-10 text-start"
              />
              {call.phone_number && (
                <a
                  href={`tel:${call.phone_number}`}
                  dir="ltr"
                  className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <Phone className="h-3 w-3" />
                  <bdi dir="ltr">{call.phone_number}</bdi>
                </a>
              )}
            </FormField>

            <FormField label={text('Recording URL')}>
              <Input
                value={recordingUrl}
                disabled={!canEdit}
                type="url"
                dir="ltr"
                placeholder="https://..."
                onChange={(e) => setRecordingUrl(e.target.value)}
                className="h-10 text-start"
              />
            </FormField>
          </div>

          {safeRecordingUrl && (
            <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5 text-primary" />
                  {text('Recording')}
                </span>
                <a
                  href={safeRecordingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <span>{text('Open recording in new tab')}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <audio controls src={safeRecordingUrl} className="w-full h-9" />
            </div>
          )}

          <FormField label={text('Call notes')}>
            <Textarea
              value={description}
              disabled={!canEdit}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={text('Call notes...')}
              rows={5}
              className="resize-y"
            />
          </FormField>

          <FormField label={text('Transcript')}>
            <Textarea
              value={transcript}
              disabled={!canEdit}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder={text('Transcript...')}
              rows={6}
              className="resize-y font-mono text-xs"
            />
          </FormField>
        </div>

        <div className="space-y-5">
          <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-semibold text-foreground">{text('Call Details')}</h2>

            <FormField label={text('Owner')}>
              <Select dir={dir} disabled={!canEdit} value={ownerId} onValueChange={setOwnerId}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder={text('Unassigned')} />
                </SelectTrigger>
                <SelectContent dir={dir} position="popper" sideOffset={4}>
                  <SelectItem value="unassigned">{text('Unassigned')}</SelectItem>
                  {owners.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {`${o.first_name || ''} ${o.last_name || ''}`.trim() || o.id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <div className="pt-2 border-t border-border space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  {text('Activity date')}
                </span>
                <CrmDateCell date={call.call_at || call.created_at} language={language} showTime />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  {text('Create date')}
                </span>
                <CrmDateCell date={call.created_at} language={language} showTime />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  {text('Last modified date')}
                </span>
                <CrmDateCell date={call.updated_at} language={language} showTime />
              </div>
            </div>
          </div>

          <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-semibold text-foreground">{text('Linked records')}</h2>

            <FormField label={text('Contact')}>
              <Select dir={dir} disabled={!canEdit} value={contactId} onValueChange={setContactId}>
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
              {call.contact?.id && (
                <Link
                  href={`/contacts/${call.contact.id}`}
                  className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <User className="h-3 w-3" />
                  {call.contact.name}
                </Link>
              )}
            </FormField>

            <FormField label={text('Company')}>
              <Select dir={dir} disabled={!canEdit} value={companyId} onValueChange={setCompanyId}>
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
              {call.company?.id && (
                <Link
                  href={`/companies/${call.company.id}`}
                  className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <Building2 className="h-3 w-3" />
                  {call.company.name}
                </Link>
              )}
            </FormField>

            <FormField label={text('Deal')}>
              <Select dir={dir} disabled={!canEdit} value={dealId} onValueChange={setDealId}>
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
              {call.deal?.id && (
                <Link
                  href={`/deals/${call.deal.id}`}
                  className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <TrendingUp className="h-3 w-3" />
                  {call.deal.name}
                </Link>
              )}
            </FormField>

            <FormField label={text('Ticket')}>
              <Select dir={dir} disabled={!canEdit} value={ticketId} onValueChange={setTicketId}>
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
              {call.ticket?.id && (
                <Link
                  href={`/tickets/${call.ticket.id}`}
                  className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <Ticket className="h-3 w-3" />
                  {call.ticket.name}
                </Link>
              )}
            </FormField>
          </div>
        </div>
      </div>

      <DeleteConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        entityLabel="call"
        entityDisplayName={call.title || text('Call')}
        onConfirm={() => void handleDelete()}
        language={language}
        dir={dir}
      />

      {historyOpen && (
        <PropertyHistoryPanel
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          entityType="call"
          entityId={call.id}
          entityTitle={call.title || text('Call')}
          language={language}
          dir={dir}
        />
      )}
    </div>
  )
}
