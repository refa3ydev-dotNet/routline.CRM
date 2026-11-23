'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { Loader2, FileText } from 'lucide-react'
import { toast } from 'sonner'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FormField } from '@/components/shared/FormField'
import { TiptapEditorSkeleton } from '@/components/shared/LoadingSkeleton'
import { sanitizeRichText } from '@/components/editor/tiptap-editor'
import { notesService } from '@/services/notes'
import { authService } from '@/services/auth'
import { contactsService } from '@/services/contacts'
import { companiesService } from '@/services/companies'
import { dealsService } from '@/services/deals'
import { useAuth } from '@/hooks/use-auth'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { displayText } from '@/lib/application-i18n'
import { serviceErrorText } from '@/lib/service-error'
import { cn } from '@/lib/utils'
import type { Profile } from '@/lib/types/crm'

const TiptapEditor = dynamic(
  () => import('@/components/editor/tiptap-editor').then((m) => ({ default: m.TiptapEditor })),
  { ssr: false, loading: () => <TiptapEditorSkeleton /> }
)

interface CreateNoteSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
  ownerId?: string | null
  defaultContactId?: string | null
  defaultCompanyId?: string | null
  defaultDealId?: string | null
}

interface LinkedOption {
  id: string
  label: string
}

export function CreateNoteSheet({
  open,
  onOpenChange,
  onSuccess,
  ownerId: defaultOwnerId,
  defaultContactId,
  defaultCompanyId,
  defaultDealId,
}: CreateNoteSheetProps) {
  const { workspaceId, user } = useAuth()
  const { language, dir } = useSettingsLanguage()
  const text = (key: string, params?: Record<string, string | number>) =>
    displayText({ language }, key, params)

  const [title, setTitle] = React.useState('')
  const [content, setContent] = React.useState('')
  const [ownerId, setOwnerId] = React.useState(defaultOwnerId || user?.profileId || 'unassigned')
  const [contactId, setContactId] = React.useState(defaultContactId || 'none')
  const [companyId, setCompanyId] = React.useState(defaultCompanyId || 'none')
  const [dealId, setDealId] = React.useState(defaultDealId || 'none')
  const [owners, setOwners] = React.useState<Profile[]>([])
  const [contacts, setContacts] = React.useState<LinkedOption[]>([])
  const [companies, setCompanies] = React.useState<LinkedOption[]>([])
  const [deals, setDeals] = React.useState<LinkedOption[]>([])
  const [isSaving, setIsSaving] = React.useState(false)
  const [contentError, setContentError] = React.useState('')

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

    return () => {
      active = false
    }
  }, [open, workspaceId])

  const resetForm = React.useCallback(() => {
    setTitle('')
    setContent('')
    setContentError('')
    setOwnerId(defaultOwnerId || user?.profileId || 'unassigned')
    setContactId(defaultContactId || 'none')
    setCompanyId(defaultCompanyId || 'none')
    setDealId(defaultDealId || 'none')
  }, [defaultOwnerId, user?.profileId, defaultContactId, defaultCompanyId, defaultDealId])

  const submitNote = async (addAnother = false) => {
    const html = sanitizeRichText(content)
    const hasPlainText = html.replace(/<[^>]*>/g, '').trim() !== ''
    const hasImage = html.includes('<img')
    if (!hasPlainText && !hasImage) {
      const msg = text('Note content is required')
      setContentError(msg)
      toast.error(msg)
      return
    }

    setContentError('')
    setIsSaving(true)
    try {
      const res = await notesService.create({
        title: title.trim() || undefined,
        content: html,
        owner_id: ownerId && ownerId !== 'unassigned' ? ownerId : null,
        contact_id: contactId !== 'none' ? contactId : null,
        company_id: companyId !== 'none' ? companyId : null,
        deal_id: dealId !== 'none' ? dealId : null,
      })

      if (res.error) {
        toast.error(serviceErrorText(language, res.error, text('Failed to create note')))
        return
      }

      toast.success(text('Note created'))
      resetForm()
      onSuccess()
      if (!addAnother) {
        onOpenChange(false)
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : text('Failed to create note'))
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
          <SheetDescription className="sr-only">{text('Create note')}</SheetDescription>
          <SheetTitle className="text-xl font-bold text-foreground flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            {text('Create note')}
          </SheetTitle>
        </SheetHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            void submitNote(false)
          }}
          className="flex-1 flex flex-col min-h-0 overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5 crm-scrollbar">
            <FormField label={text('Note title')}>
              <Input
                name="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={text('Optional — derived from content if left blank')}
                maxLength={250}
                className="h-10"
              />
            </FormField>

            <FormField label={text('Note content')} required error={contentError}>
              <div
                className={cn(
                  'rounded-lg border bg-background overflow-hidden',
                  contentError ? 'border-destructive' : 'border-border'
                )}
              >
                <TiptapEditor
                  content={content}
                  onChange={(val) => {
                    setContent(val)
                    if (contentError) setContentError('')
                  }}
                  placeholder={text('Write your note...')}
                  toolbarVariant="note"
                  minHeight="160px"
                />
              </div>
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                  {text('Creating...')}
                </>
              ) : (
                text('Create note')
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => void submitNote(true)}
              className="h-9 text-[13px] font-semibold border-border text-foreground hover:bg-muted/50"
            >
              {text('Create and add another')}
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
