import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SavedViewDialog } from './SavedViewDialog'
import { CrmTabs } from '@/components/crm/CrmTabs'
let root: Root
let container: HTMLDivElement
beforeEach(() => { container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container) })
afterEach(() => { act(() => root.unmount()); container.remove() })
it.each(['en', 'ar'])('uses a real %s portal with explicit direction, unchanged names and eligible teams', async language => {
  const save = vi.fn().mockResolvedValue(false), close = vi.fn()
  const dir = language === 'ar' ? 'rtl' : 'ltr'
  await act(async () => { root.render(<SavedViewDialog language={language} dir={dir} busy={false} onClose={close} onSave={save}
    options={{ can_create_private: true, can_share: true, teams: [{ id: 'own', name: 'اسم الفريق', can_create: true }, { id: 'other', name: 'Other team', can_create: false }] }} />) })
  const dialog = document.body.querySelector<HTMLElement>('[role="dialog"]')!
  expect(dialog).not.toBeNull()
  expect(dialog.getAttribute('dir')).toBe(dir)
  expect(container.contains(dialog)).toBe(false)
  const input = dialog.querySelector('input')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Untranslated اسم')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    const visibility = dialog.querySelector('select')!
    visibility.value = 'team'; visibility.dispatchEvent(new Event('change', { bubbles: true }))
  })
  expect(dialog.textContent).toContain('اسم الفريق')
  expect(dialog.textContent).not.toContain('Other team')
  await act(async () => {
    const team = dialog.querySelectorAll('select')[1]
    team.value = 'own'; team.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await act(async () => { dialog.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
  expect(save).toHaveBeenCalledWith({ name: 'Untranslated اسم', visibility: 'team', team_id: 'own' })
  expect(close).not.toHaveBeenCalled()
})
it('does not expose system/read-only mutation menus or fabricated counts', async () => {
  await act(async () => { root.render(<CrmTabs items={[
    { id: 'all', label: 'All deals', closable: false, canRename: false, canReorder: false, showCount: false },
    { id: 'shared', label: 'Read only', closable: false, canRename: false, canReorder: false, showCount: false },
  ]} activeTab="all" onTabChange={vi.fn()} onRenameTab={vi.fn()} onTabClose={vi.fn()} />) })
  expect(container.querySelectorAll('[aria-haspopup="menu"]')).toHaveLength(0)
  expect(container.textContent).not.toContain('0')
})
