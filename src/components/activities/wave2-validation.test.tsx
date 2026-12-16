// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mockCreateActivity = vi.fn()
const mockCreateNote = vi.fn()

vi.mock('@/services/activities', () => ({
  activitiesService: {
    create: (...args: unknown[]) => mockCreateActivity(...args),
  },
}))

vi.mock('@/services/notes', () => ({
  notesService: {
    create: (...args: unknown[]) => mockCreateNote(...args),
  },
}))

vi.mock('@/components/settings/SettingsLanguageProvider', () => ({
  useSettingsLanguage: () => ({ language: 'en', dir: 'ltr' }),
}))

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

vi.mock('@/components/editor/tiptap-editor', () => ({
  sanitizeRichText: (html: string) => html,
  TiptapEditor: ({ content, onChange }: { content: string; onChange: (v: string) => void }) => (
    <textarea
      data-testid="mock-tiptap"
      value={content}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}))

vi.mock('next/dynamic', () => ({
  default: () => {
    const MockDynamicEditor = ({ content, onChange }: { content: string; onChange: (v: string) => void }) => (
      <textarea
        data-testid="mock-tiptap"
        value={content}
        onChange={(e) => onChange(e.target.value)}
      />
    )
    return MockDynamicEditor
  },
}))

import { NoteEditorSheet } from './NoteEditorSheet'
import { CallEditorSheet } from './CallEditorSheet'

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

describe('Wave 2 activity editor validation', () => {
  let host: HTMLDivElement
  let root: Root

  beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    mockCreateActivity.mockReset()
    mockCreateNote.mockReset()
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    host.remove()
  })

  it('NoteEditorSheet shows inline error and aria-invalid when submitted empty', async () => {
    await act(async () => {
      root.render(
        <NoteEditorSheet
          open
          onClose={vi.fn()}
          onSaved={vi.fn()}
          entityType="contact"
          entityId="c-1"
          workspaceId="ws-1"
          language="en"
          dir="ltr"
        />
      )
    })

    const submitBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Create note'
    ) as HTMLButtonElement
    expect(submitBtn).toBeTruthy()
    expect(submitBtn.disabled).toBe(false)

    await act(async () => {
      submitBtn.click()
    })

    expect(mockCreateNote).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain('Note content is required')
    expect(document.body.querySelector('[aria-invalid="true"]')).not.toBeNull()
  })

  it('CallEditorSheet validates duration and phone format before calling API', async () => {
    await act(async () => {
      root.render(
        <CallEditorSheet
          open
          onClose={vi.fn()}
          onSaved={vi.fn()}
          entityType="contact"
          entityId="c-1"
          workspaceId="ws-1"
          language="en"
          dir="ltr"
        />
      )
    })

    const durationInput = document.body.querySelector('#call-editor-duration') as HTMLInputElement
    const phoneInput = document.body.querySelector('#call-editor-phone') as HTMLInputElement
    await act(async () => {
      setInputValue(durationInput, 'abc')
      setInputValue(phoneInput, '!!!')
    })

    const submitBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Log a call'
    ) as HTMLButtonElement
    expect(submitBtn).toBeTruthy()

    await act(async () => {
      submitBtn.click()
    })

    expect(mockCreateActivity).not.toHaveBeenCalled()
    expect(durationInput.getAttribute('aria-invalid')).toBe('true')
    expect(phoneInput.getAttribute('aria-invalid')).toBe('true')
    expect(document.body.textContent).toContain('Enter duration as MM:SS or seconds')
    expect(document.body.textContent).toContain('Enter a valid phone number')
  })
})
