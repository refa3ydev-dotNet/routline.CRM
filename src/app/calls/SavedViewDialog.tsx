'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { displayDir, displayText } from '@/lib/application-i18n'
import type { SavedViewOptions, SavedViewVisibility } from '@/services/saved-views'

export type CallSavedViewDialogMode =
  | { type: 'create'; title: string }
  | { type: 'rename'; id: string; title: string }
  | { type: 'duplicate'; title: string; visibility: SavedViewVisibility; team_id?: string | null }
  | { type: 'visibility'; id: string; title: string; visibility: SavedViewVisibility; team_id?: string | null }
  | null

function SavedViewDialogForm({
  dialog,
  sharing,
  busy,
  onClose,
  onSubmit,
  language,
}: {
  dialog: Exclude<CallSavedViewDialogMode, null>
  sharing: SavedViewOptions | null
  busy: boolean
  onClose: () => void
  onSubmit: (title: string, visibility: SavedViewVisibility, teamId: string | null) => Promise<void>
  language: string
}) {
  const [title, setTitle] = React.useState(dialog.title)
  const [visibility, setVisibility] = React.useState<SavedViewVisibility>(
    dialog.type === 'duplicate' || dialog.type === 'visibility' ? dialog.visibility : 'private'
  )
  const [teamId, setTeamId] = React.useState<string>(
    (dialog.type === 'duplicate' || dialog.type === 'visibility') ? dialog.team_id ?? '' : ''
  )
  const [validationError, setValidationError] = React.useState('')
  const t = (key: string) => displayText({ language }, key)
  const eligibleTeams = sharing?.teams.filter((team) => team.can_create || team.id === teamId) ?? []

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (dialog.type !== 'visibility' && !title.trim()) {
      setValidationError(t('Enter a view name'))
      return
    }
    if (visibility === 'team' && !teamId) {
      return
    }
    await onSubmit(title.trim(), visibility, visibility === 'team' ? teamId : null)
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
        <DialogDescription>
          {t('Saved views contain settings, not access to additional calls.')}
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        {dialog.type !== 'visibility' && (
          <div className="space-y-2">
            <Label htmlFor="call-saved-view-name">{t('View name')}</Label>
            <Input
              id="call-saved-view-name"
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
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <Button
                type="button"
                variant={visibility === 'private' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setVisibility('private')}
              >
                {t('Private')}
              </Button>
              {(sharing?.can_share || visibility === 'team') && (
                <Button
                  type="button"
                  variant={visibility === 'team' ? 'default' : 'outline'}
                  size="sm"
                  disabled={!eligibleTeams.length && visibility !== 'team'}
                  onClick={() => setVisibility('team')}
                >
                  {t('Team view')}
                </Button>
              )}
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
            {visibility === 'team' && (
              <div className="pt-1 space-y-1">
                <Label htmlFor="call-saved-view-team">{t('Team')}</Label>
                <select
                  id="call-saved-view-team"
                  className="w-full rounded-md border border-border bg-background p-2 text-sm"
                  value={teamId}
                  onChange={(e) => setTeamId(e.target.value)}
                  required
                >
                  <option value="">{t('Select team')}</option>
                  {eligibleTeams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button
            type="submit"
            disabled={busy || (visibility === 'team' && !teamId)}
          >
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
  dialog: CallSavedViewDialogMode
  sharing: SavedViewOptions | null
  busy: boolean
  onClose: () => void
  onSubmit: (title: string, visibility: SavedViewVisibility, teamId: string | null) => Promise<void>
  language: string
  dir?: 'ltr' | 'rtl'
}) {
  const resolvedDir = displayDir({ language, dir })
  const formKey = dialog
    ? `${dialog.type}-${'id' in dialog ? dialog.id : ''}-${dialog.title}`
    : 'closed'

  return (
    <Dialog open={!!dialog} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent dir={resolvedDir} lang={language} className="sm:max-w-[440px] text-start">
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
