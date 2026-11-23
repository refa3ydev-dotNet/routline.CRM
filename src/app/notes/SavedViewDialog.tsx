'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { displayDir, displayText } from '@/lib/application-i18n'
import type { SavedViewOptions } from '@/services/saved-views'

export type NoteSavedViewDialogMode =
  | { type: 'create'; title: string }
  | { type: 'rename'; id: string; title: string }
  | { type: 'duplicate'; title: string; visibility: 'private' | 'workspace' }
  | { type: 'visibility'; id: string; title: string; visibility: 'private' | 'workspace' }
  | null

function SavedViewDialogForm({
  dialog,
  sharing,
  busy,
  onClose,
  onSubmit,
  language,
}: {
  dialog: Exclude<NoteSavedViewDialogMode, null>
  sharing: SavedViewOptions | null
  busy: boolean
  onClose: () => void
  onSubmit: (title: string, visibility: 'private' | 'workspace') => Promise<void>
  language: string
}) {
  const [title, setTitle] = React.useState(dialog.title)
  const [visibility, setVisibility] = React.useState<'private' | 'workspace'>(
    dialog.type === 'duplicate' || dialog.type === 'visibility' ? dialog.visibility : 'private'
  )
  const [validationError, setValidationError] = React.useState('')
  const t = (key: string) => displayText({ language }, key)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (dialog.type !== 'visibility' && !title.trim()) {
      setValidationError(t('Enter a view name'))
      return
    }
    await onSubmit(title.trim(), visibility)
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {dialog.type === 'create'
            ? t('Create saved view')
            : dialog.type === 'rename'
              ? t('Rename saved view')
              : dialog.type === 'duplicate'
                ? t('Duplicate saved view')
                : t('View visibility')}
        </DialogTitle>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        {dialog.type !== 'visibility' && (
          <div className="space-y-2">
            <Label htmlFor="note-saved-view-name">{t('View name')}</Label>
            <Input
              id="note-saved-view-name"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                setValidationError('')
              }}
              maxLength={80}
              autoFocus
            />
            {validationError && <p className="text-xs text-destructive">{validationError}</p>}
          </div>
        )}
        {(dialog.type === 'create' ||
          dialog.type === 'duplicate' ||
          dialog.type === 'visibility') && (
          <div className="space-y-2">
            <Label>{t('Visibility')}</Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={visibility === 'private' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setVisibility('private')}
              >
                {t('Private')}
              </Button>
              <Button
                type="button"
                variant={visibility === 'workspace' ? 'default' : 'outline'}
                size="sm"
                disabled={!sharing?.can_share}
                onClick={() => setVisibility('workspace')}
              >
                {t('Everyone in workspace')}
              </Button>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" disabled={busy}>
            {dialog.type === 'rename'
              ? t('Rename')
              : dialog.type === 'create'
                ? t('Create view')
                : t('Save')}
          </Button>
        </DialogFooter>
      </form>
    </>
  )
}

export function SavedViewDialog({
  dialog,
  sharing,
  busy,
  onClose,
  onSubmit,
  language,
  dir,
}: {
  dialog: NoteSavedViewDialogMode
  sharing: SavedViewOptions | null
  busy: boolean
  onClose: () => void
  onSubmit: (title: string, visibility: 'private' | 'workspace') => Promise<void>
  language: string
  dir?: 'ltr' | 'rtl'
}) {
  const resolvedDir = displayDir({ language, dir })
  const formKey = dialog
    ? `${dialog.type}-${'id' in dialog ? dialog.id : ''}-${dialog.title}`
    : 'closed'

  return (
    <Dialog open={!!dialog} onOpenChange={(open) => !open && onClose()}>
      <DialogContent dir={resolvedDir} lang={language} className="sm:max-w-[420px]">
        {dialog && (
          <SavedViewDialogForm
            key={formKey}
            dialog={dialog}
            sharing={sharing}
            busy={busy}
            onClose={onClose}
            onSubmit={onSubmit}
            language={language}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
