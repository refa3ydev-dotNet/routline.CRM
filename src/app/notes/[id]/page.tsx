'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Building2,
  Calendar,
  History,
  Loader2,
  Save,
  StickyNote,
  Trash2,
  TrendingUp,
  User,
} from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { FormField } from '@/components/shared/FormField'
import { TiptapEditorSkeleton } from '@/components/shared/LoadingSkeleton'
import { PropertyHistoryPanel } from '@/components/crm/PropertyHistoryPanel'
import { DeleteConfirmDialog } from '@/components/crm/detail/DeleteConfirmDialog'
import { CrmDateCell } from '@/components/crm/CrmDateCell'
import { sanitizeRichText } from '@/components/editor/tiptap-editor'

import { notesService } from '@/services/notes'
import { authService } from '@/services/auth'
import { contactsService } from '@/services/contacts'
import { companiesService } from '@/services/companies'
import { dealsService } from '@/services/deals'
import { useAuth } from '@/hooks/use-auth'
import { usePermissions } from '@/hooks/use-permissions'
import { useRealtimeRecords } from '@/hooks/use-realtime-records'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { isMockMode } from '@/lib/api-mode'
import { displayText } from '@/lib/application-i18n'
import { serviceErrorText } from '@/lib/service-error'
import type { Note, Profile } from '@/lib/types/crm'

const TiptapEditor = dynamic(
  () => import('@/components/editor/tiptap-editor').then((m) => ({ default: m.TiptapEditor })),
  { ssr: false, loading: () => <TiptapEditorSkeleton /> }
)

interface LinkedOption {
  id: string
  label: string
}

export default function NoteDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const noteId = params?.id ?? ''
  const { workspaceId, loading: authLoading } = useAuth()
  const { canEdit, canDelete } = usePermissions()
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback(
    (key: string, p?: Record<string, string | number>) => displayText({ language }, key, p),
    [language]
  )

  const [note, setNote] = React.useState<Note | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [notFound, setNotFound] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [historyOpen, setHistoryOpen] = React.useState(false)
  const [staleConflict, setStaleConflict] = React.useState(false)

  const [title, setTitle] = React.useState('')
  const [content, setContent] = React.useState('')
  const [ownerId, setOwnerId] = React.useState('unassigned')
  const [contactId, setContactId] = React.useState('none')
  const [companyId, setCompanyId] = React.useState('none')
  const [dealId, setDealId] = React.useState('none')

  const [owners, setOwners] = React.useState<Profile[]>([])
  const [contacts, setContacts] = React.useState<LinkedOption[]>([])
  const [companies, setCompanies] = React.useState<LinkedOption[]>([])
  const [deals, setDeals] = React.useState<LinkedOption[]>([])

  const syncFormFromNote = React.useCallback((n: Note) => {
    setNote(n)
    setTitle(n.title ?? '')
    setContent(n.content ?? '')
    setOwnerId(n.owner_id || 'unassigned')
    setContactId(n.contact_id || 'none')
    setCompanyId(n.company_id || 'none')
    setDealId(n.deal_id || 'none')
    setStaleConflict(false)
  }, [])

  const isDirty = React.useMemo(() => {
    if (!note) return false
    return (
      title !== (note.title ?? '') ||
      content !== (note.content ?? '') ||
      ownerId !== (note.owner_id || 'unassigned') ||
      contactId !== (note.contact_id || 'none') ||
      companyId !== (note.company_id || 'none') ||
      dealId !== (note.deal_id || 'none')
    )
  }, [note, title, content, ownerId, contactId, companyId, dealId])

  const loadNote = React.useCallback(
    async (signal?: AbortSignal) => {
      if (!noteId || !workspaceId) return
      setLoading(true)
      try {
        const res = await notesService.getById(noteId, workspaceId, signal)
        if (signal?.aborted) return
        if (res.error || !res.data) {
          setNotFound(true)
          setNote(null)
          return
        }
        setNotFound(false)
        syncFormFromNote(res.data)
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [noteId, workspaceId, syncFormFromNote]
  )

  React.useEffect(() => {
    if (authLoading || !workspaceId || !noteId) return
    const controller = new AbortController()
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) void loadNote(controller.signal)
    })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [authLoading, workspaceId, noteId, loadNote])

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
    return () => {
      active = false
    }
  }, [workspaceId])

  useRealtimeRecords({
    workspaceId,
    resources: ['notes'],
    enabled: !isMockMode && Boolean(workspaceId),
    onChange: () => {
      if (isDirty) {
        setStaleConflict(true)
      } else {
        void loadNote()
      }
    },
  })

  const handleSave = async () => {
    if (!note) return
    const html = sanitizeRichText(content)
    const hasText = html.replace(/<[^>]*>/g, '').trim() !== '' || html.includes('<img')
    if (!hasText) {
      toast.error(text('Note content is required'))
      return
    }

    setSaving(true)
    try {
      const res = await notesService.update(
        note.id,
        {
          title: title.trim(),
          content: html,
          owner_id: ownerId === 'unassigned' ? null : ownerId,
          contact_id: contactId === 'none' ? null : contactId,
          company_id: companyId === 'none' ? null : companyId,
          deal_id: dealId === 'none' ? null : dealId,
        },
        undefined,
        note.version
      )

      if (res.error || !res.data) {
        if (res.error?.status === 412 || res.error?.status === 409) {
          setStaleConflict(true)
        }
        toast.error(serviceErrorText(language, res.error, text('Failed to update note')))
        return
      }

      syncFormFromNote(res.data)
      toast.success(text('Note updated'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!note) return
    const res = await notesService.delete(note.id, undefined, note.version)
    if (res.error) {
      toast.error(serviceErrorText(language, res.error, text('Failed to delete note')))
      return
    }
    toast.success(text('Deleted successfully'))
    router.push('/notes')
  }

  if (loading) {
    return (
      <div dir={dir} lang={language} className="p-6 max-w-6xl mx-auto space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-[420px] lg:col-span-2 rounded-xl" />
          <Skeleton className="h-[360px] rounded-xl" />
        </div>
      </div>
    )
  }

  if (notFound || !note) {
    return (
      <div dir={dir} lang={language} className="flex flex-col items-center justify-center min-h-[420px] p-8 text-center">
        <StickyNote className="h-10 w-10 text-muted-foreground mb-3" />
        <h2 className="text-lg font-semibold text-foreground mb-1">{text('Note not found')}</h2>
        <p className="text-sm text-muted-foreground mb-4">
          {text('The note you are looking for does not exist or has been deleted.')}
        </p>
        <Link href="/notes">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 me-1.5 rtl:rotate-180" />
            {text('Back to notes')}
          </Button>
        </Link>
      </div>
    )
  }

  return (
    <div dir={dir} lang={language} className="flex flex-col h-full bg-background overflow-auto">
      <div className="border-b border-border px-6 py-4 flex flex-wrap items-center justify-between gap-3 bg-background sticky top-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <Link href="/notes">
            <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              {text('Back to notes')}
            </Button>
          </Link>
          <span className="text-border">/</span>
          <div className="flex items-center gap-2 min-w-0">
            <StickyNote className="h-4 w-4 text-primary shrink-0" />
            <h1 dir="auto" className="text-base font-bold text-foreground truncate">
              {note.title || text('Untitled note')}
            </h1>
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
          <span>{text('This note was updated elsewhere. Reload to get the latest version.')}</span>
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => void loadNote()}>
            {text('Reload')}
          </Button>
        </div>
      )}

      <div className="p-6 max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5 bg-card border border-border rounded-xl p-6 shadow-sm">
          <FormField label={text('Note title')}>
            <Input
              value={title}
              disabled={!canEdit}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={text('Optional — derived from content if left blank')}
              maxLength={250}
              className="h-10 font-medium"
            />
          </FormField>

          <FormField label={text('Note content')} required>
            <div className="rounded-lg border border-border bg-background overflow-hidden">
              <TiptapEditor
                content={content}
                editable={canEdit}
                onChange={setContent}
                placeholder={text('Write your note...')}
                toolbarVariant="note"
                minHeight="280px"
              />
            </div>
          </FormField>
        </div>

        <div className="space-y-5">
          <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-semibold text-foreground">{text('Note Details')}</h2>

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
                  <User className="h-3.5 w-3.5" />
                  {text('Author')}
                </span>
                <span className="font-medium text-foreground">
                  {note.author
                    ? `${note.author.first_name || ''} ${note.author.last_name || ''}`.trim()
                    : text('System')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  {text('Create date')}
                </span>
                <CrmDateCell date={note.created_at} language={language} showTime />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  {text('Last modified date')}
                </span>
                <CrmDateCell date={note.updated_at} language={language} showTime />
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
              {note.contact?.id && (
                <Link
                  href={`/contacts/${note.contact.id}`}
                  className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <User className="h-3 w-3" />
                  {note.contact.name}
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
              {note.company?.id && (
                <Link
                  href={`/companies/${note.company.id}`}
                  className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <Building2 className="h-3 w-3" />
                  {note.company.name}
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
              {note.deal?.id && (
                <Link
                  href={`/deals/${note.deal.id}`}
                  className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <TrendingUp className="h-3 w-3" />
                  {note.deal.name}
                </Link>
              )}
            </FormField>
          </div>
        </div>
      </div>

      <DeleteConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        entityLabel="note"
        entityDisplayName={note.title || text('Untitled note')}
        onConfirm={() => void handleDelete()}
        language={language}
        dir={dir}
      />

      {historyOpen && (
        <PropertyHistoryPanel
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          entityType="note"
          entityId={note.id}
          entityTitle={note.title || text('Untitled note')}
          language={language}
          dir={dir}
        />
      )}
    </div>
  )
}
