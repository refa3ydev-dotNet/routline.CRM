'use client'

import { useAuth } from '@/hooks/use-auth'
import { useState } from 'react'
import { api } from '@/lib/api'
import { isMockMode } from '@/lib/api-mode'
import { toast } from 'sonner'

export function WorkspaceSwitcher() {
  const { activeWorkspace, workspaces, setActiveWorkspace } = useAuth()
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  if (!activeWorkspace) return null

  if (!isMockMode) return <div className="flex items-center gap-2 text-sm">
    <select aria-label="Workspace" value={activeWorkspace.id} disabled={busy}
      className="rounded-md border bg-background px-2 py-1"
      onChange={async event => {
        const workspace = workspaces?.find(w => w.id === event.target.value)
        if (!workspace) return
        setBusy(true)
        try { await setActiveWorkspace(workspace) }
        catch { toast.error('Could not switch workspace.') }
        finally { setBusy(false) }
      }}>
      {workspaces?.map(w => <option value={w.id} key={w.id}>{w.name}</option>)}
    </select>
    {creating ? <form className="flex gap-1" onSubmit={async event => {
      event.preventDefault(); setBusy(true)
      try {
        const { data, error } = await api.post<{ data: { id: string; name: string } }>('/workspaces', { name })
        if (error || !data) throw new Error(error || 'Workspace creation failed.')
        await setActiveWorkspace(data.data)
        setCreating(false); setName('')
      } catch (failure) { toast.error(failure instanceof Error ? failure.message : 'Workspace creation failed.') }
      finally { setBusy(false) }
    }}>
      <input aria-label="New workspace name" placeholder="Workspace name" value={name} maxLength={200} required
        onChange={event => setName(event.target.value)} className="w-32 rounded border bg-background px-2 py-1" />
      <button disabled={busy} type="submit">Create</button>
      <button type="button" onClick={() => setCreating(false)}>Cancel</button>
    </form> : <button type="button" onClick={() => setCreating(true)} aria-label="Create workspace">+</button>}
  </div>

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-muted text-sm font-medium">
      {activeWorkspace.name}
    </div>
  )
}
