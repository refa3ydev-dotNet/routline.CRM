import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  language: 'ar' as 'en' | 'ar',
  create: vi.fn(),
  listProfiles: vi.fn(),
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ workspaceId: 'ws-1', user: { id: 'u-1', profileId: 'm-1' }, loading: false }),
}))

vi.mock('@/services/personal-profile', () => ({
  personalProfileService: { get: vi.fn(async () => ({ language: state.language })) },
}))

vi.mock('@/services/auth', () => ({
  authService: { listProfiles: state.listProfiles },
}))

vi.mock('@/services/contacts', () => ({
  contactsService: { getAll: vi.fn(async () => ({ data: [] })) },
}))

vi.mock('@/services/companies', () => ({
  companiesService: { getAll: vi.fn(async () => ({ data: [] })) },
}))

vi.mock('@/services/deals', () => ({
  dealsService: { getAll: vi.fn(async () => ({ data: [] })) },
}))

vi.mock('@/services/notes', () => ({
  notesService: { create: state.create },
}))

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

vi.mock('@/components/editor/tiptap-editor', () => ({
  sanitizeRichText: (html: string) => html,
  TiptapEditor: ({
    content,
    onChange,
    placeholder,
  }: {
    content: string
    onChange: (value: string) => void
    placeholder?: string
  }) => (
    <textarea
      data-testid="note-editor"
      value={content}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}))

vi.mock('next/dynamic', () => ({
  default: () => {
    const MockDynamicEditor = ({
      content,
      onChange,
      placeholder,
    }: {
      content: string
      onChange: (value: string) => void
      placeholder?: string
    }) => (
      <textarea
        data-testid="note-editor"
        value={content}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    )
    return MockDynamicEditor
  },
}))

import { SettingsLanguageProvider } from '@/components/settings/SettingsLanguageProvider'
import { CreateNoteSheet } from './create-note-sheet'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

beforeEach(() => {
  state.create.mockResolvedValue({ data: { id: 'note-1', version: 'v-1' }, error: null })
  state.listProfiles.mockResolvedValue({
    data: [{ id: 'm-1', first_name: 'Nadia', last_name: 'Hassan' }],
    error: null,
  })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  vi.clearAllMocks()
})

describe('CreateNoteSheet localization', () => {
  it('renders Arabic RTL labels and submits note creation cleanly', async () => {
    state.language = 'ar'
    const onSuccess = vi.fn()
    const onOpenChange = vi.fn()
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    dispose = async () => {
      await act(async () => root.unmount())
      host.remove()
    }

    await act(async () => {
      root.render(
        <SettingsLanguageProvider scoped={false}>
          <CreateNoteSheet open={true} onOpenChange={onOpenChange} onSuccess={onSuccess} />
        </SettingsLanguageProvider>
      )
    })
    await act(async () => {})

    const dialog = document.body.querySelector('[role="dialog"]')
    expect(dialog?.getAttribute('dir')).toBe('rtl')
    expect(dialog?.getAttribute('lang')).toBe('ar')
    expect(dialog?.textContent).toContain('إنشاء ملاحظة')
    expect(dialog?.textContent).toContain('عنوان الملاحظة')
    expect(dialog?.textContent).toContain('محتوى الملاحظة')
    expect(dialog?.textContent).toContain('المسؤول')

    const titleInput = document.body.querySelector('input[name="title"]') as HTMLInputElement
    const editorInput = document.body.querySelector('[data-testid="note-editor"]') as HTMLTextAreaElement
    expect(titleInput).not.toBeNull()
    expect(editorInput).not.toBeNull()

    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
        titleInput,
        'ملاحظة متابعة'
      )
      titleInput.dispatchEvent(new Event('input', { bubbles: true }))
      titleInput.dispatchEvent(new Event('change', { bubbles: true }))

      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(
        editorInput,
        '<p>ملخص الاجتماع</p>'
      )
      editorInput.dispatchEvent(new Event('input', { bubbles: true }))
      editorInput.dispatchEvent(new Event('change', { bubbles: true }))
    })

    const submitBtn = document.body.querySelector('button[type="submit"]') as HTMLButtonElement
    await act(async () => {
      submitBtn.click()
    })
    await act(async () => {})

    expect(state.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'ملاحظة متابعة',
        content: '<p>ملخص الاجتماع</p>',
        owner_id: 'm-1',
        contact_id: null,
        company_id: null,
        deal_id: null,
      })
    )
    expect(onSuccess).toHaveBeenCalled()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
