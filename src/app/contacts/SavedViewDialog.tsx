'use client'

import * as React from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { applicationText } from '@/lib/application-i18n'
import type { SavedView, SavedViewOptions, SavedViewVisibility } from '@/services/saved-views'

export function SavedViewDialog({
  view,
  options,
  language,
  dir,
  busy,
  onClose,
  onSave,
}: {
  /** Only the view's metadata is edited here, so any resource's view fits. */
  view?: SavedView<unknown>
  options: SavedViewOptions | null
  language: string
  dir: 'ltr' | 'rtl'
  busy: boolean
  onClose: () => void
  onSave: (metadata: { name: string; visibility: SavedViewVisibility; team_id: string | null }) => Promise<boolean>
}) {
  const text = (value: string) => applicationText(language, value)
  const [name, setName] = React.useState(view?.name ?? '')
  const [visibility, setVisibility] = React.useState<SavedViewVisibility>(view?.visibility ?? 'private')
  const [teamId, setTeamId] = React.useState(view?.team_id ?? '')
  const eligible = options?.teams.filter((team) => (view ? true : team.can_create)) ?? []

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy || !name.trim() || (visibility === 'team' && !teamId)) return
    if (await onSave({ name: name.trim(), visibility, team_id: visibility === 'team' ? teamId : null })) {
      onClose()
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose() }}>
      <DialogContent dir={dir} className="sm:max-w-md text-start">
        <DialogHeader>
          <DialogTitle>{text(view ? 'Manage saved view' : 'New View')}</DialogTitle>
          <DialogDescription>
            {text('Saved views contain settings, not access to additional contacts.')}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-foreground">{text('View name')}</span>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={100}
              placeholder={text('Enter view name')}
              required
              autoFocus
            />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-foreground">{text('Visibility')}</span>
            <select
              className="w-full h-9 rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground shadow-xs focus:outline-none focus:ring-2 focus:ring-ring"
              value={visibility}
              onChange={(event) => setVisibility(event.target.value as SavedViewVisibility)}
            >
              <option value="private">{text('Private view')}</option>
              {(options?.can_share || view?.visibility === 'team') && (
                <option value="team" disabled={!eligible.length && view?.visibility !== 'team'}>
                  {text('Team view')}
                </option>
              )}
              {(options?.can_share || view?.visibility === 'workspace') && (
                <option value="workspace">{text('Workspace view')}</option>
              )}
            </select>
          </label>
          {visibility === 'team' && (
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-foreground">{text('Team')}</span>
              <select
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground shadow-xs focus:outline-none focus:ring-2 focus:ring-ring"
                value={teamId}
                onChange={(event) => setTeamId(event.target.value)}
                required
              >
                <option value="">{text('Select team')}</option>
                {view?.team_id && !eligible.some((team) => team.id === view.team_id) && (
                  <option value={view.team_id}>{text('Current team')}</option>
                )}
                {eligible.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
              {text('Cancel')}
            </Button>
            <Button type="submit" disabled={busy || !name.trim() || (visibility === 'team' && !teamId)}>
              {text(busy ? 'Saving...' : 'Save')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
