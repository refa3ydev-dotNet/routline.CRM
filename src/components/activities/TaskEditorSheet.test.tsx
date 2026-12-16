// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mockCreateTask = vi.fn()
const mockListProfiles = vi.fn()
const mockToastSuccess = vi.fn()
const mockToastError = vi.fn()

vi.mock('@/services/tasks', () => ({
  tasksService: {
    create: (...args: unknown[]) => mockCreateTask(...args),
  },
}))

vi.mock('@/services/auth', () => ({
  authService: {
    listProfiles: (...args: unknown[]) => mockListProfiles(...args),
  },
}))

vi.mock('@/components/settings/SettingsLanguageProvider', () => ({
  useSettingsLanguage: () => ({ language: 'en', dir: 'ltr' }),
}))

vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
  },
}))

vi.mock('@/components/editor/tiptap-editor', () => ({
  sanitizeRichText: (html: string) => html,
}))

vi.mock('@/components/crm/ConfiguredLayoutCommonFields', () => ({
  formatRequiredLayoutFieldError: () => 'Required',
  useConfiguredLayoutState: (_objectType: string, initial: Record<string, unknown>) => {
    const [values, setValues] = React.useState<Record<string, unknown>>(initial)
    const [submitError, setSubmitError] = React.useState<unknown>(null)
    return {
      layout: {
        loading: false,
        loadError: null,
        layoutChanged: false,
        version: 'layout-v1',
        formFields: [
          {
            id: 'title',
            payload_key: 'title',
            storage_kind: 'system',
            label: 'Title',
            field_type: 'single_line_text',
            required: true,
          },
        ],
        retry: vi.fn(),
        applyLatestLayout: vi.fn(),
      },
      values,
      setFieldValue: (fieldId: string, value: unknown) =>
        setValues((prev) => ({ ...prev, [fieldId]: value })),
      fieldErrors: {},
      submitError,
      setSubmitError,
      resetFormState: () => setValues(initial),
      validateFields: () => Boolean(String(values.title ?? '').trim()),
    }
  },
}))

vi.mock('@/components/crm/ConfiguredTaskFields', () => ({
  ConfiguredTaskFields: ({
    values,
    onChange,
  }: {
    values: Record<string, unknown>
    onChange: (field: string, value: unknown) => void
  }) => (
    <input
      data-testid="task-title-input"
      value={String(values.title ?? '')}
      onChange={(e) => onChange('title', e.target.value)}
    />
  ),
}))

vi.mock('@/components/crm/CreateFormLayoutBanner', () => ({
  CreateFormLayoutGate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  CreateFormLayoutAlerts: () => null,
}))

import { TaskEditorSheet } from './TaskEditorSheet'

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

describe('TaskEditorSheet', () => {
  let host: HTMLDivElement
  let root: Root

  beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    mockCreateTask.mockReset()
    mockListProfiles.mockReset()
    mockToastSuccess.mockReset()
    mockToastError.mockReset()
    mockListProfiles.mockResolvedValue({ data: [] })
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    host.remove()
  })

  it('creates one task per selected company in multi-entity mode and reports per-company results', async () => {
    mockCreateTask
      .mockResolvedValueOnce({ data: { id: 't-1' }, error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'Forbidden', status: 403, code: 'permission_denied' } })
      .mockResolvedValueOnce({ data: { id: 't-3' }, error: null })

    const onSaved = vi.fn()
    const onClose = vi.fn()
    const onBulkSaved = vi.fn()

    await act(async () => {
      root.render(
        <TaskEditorSheet
          open
          onClose={onClose}
          onSaved={onSaved}
          onBulkSaved={onBulkSaved}
          entityType="company"
          entityId="c-1"
          entityIds={['c-1', 'c-2', 'c-3']}
          workspaceId="ws-1"
        />
      )
    })

    expect(document.body.textContent).toContain('Associated with 3 records')

    const input = document.body.querySelector('[data-testid="task-title-input"]') as HTMLInputElement
    await act(async () => {
      setInputValue(input, 'Quarterly check-in')
    })

    const submit = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Create'
    ) as HTMLButtonElement
    await act(async () => {
      submit.click()
    })

    expect(mockCreateTask).toHaveBeenCalledTimes(3)
    expect(mockCreateTask).toHaveBeenNthCalledWith(1, expect.objectContaining({ title: 'Quarterly check-in', company_id: 'c-1' }))
    expect(mockCreateTask).toHaveBeenNthCalledWith(2, expect.objectContaining({ title: 'Quarterly check-in', company_id: 'c-2' }))
    expect(mockCreateTask).toHaveBeenNthCalledWith(3, expect.objectContaining({ title: 'Quarterly check-in', company_id: 'c-3' }))

    expect(onBulkSaved).toHaveBeenCalledWith({
      succeededIds: ['c-1', 'c-3'],
      failedIds: ['c-2'],
    })
    expect(onSaved).not.toHaveBeenCalled()
    expect(mockToastError).toHaveBeenCalledWith('Created 2 tasks, failed 1')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('keeps single-entity behavior unchanged when entityIds is omitted', async () => {
    mockCreateTask.mockResolvedValueOnce({ data: { id: 't-1' }, error: null })

    const onSaved = vi.fn()
    const onClose = vi.fn()

    await act(async () => {
      root.render(
        <TaskEditorSheet
          open
          onClose={onClose}
          onSaved={onSaved}
          entityType="company"
          entityId="c-solo"
          workspaceId="ws-1"
        />
      )
    })

    expect(document.body.textContent).toContain('Associated with 1 record')

    const input = document.body.querySelector('[data-testid="task-title-input"]') as HTMLInputElement
    await act(async () => {
      setInputValue(input, 'Single follow-up')
    })

    const submit = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Create'
    ) as HTMLButtonElement
    await act(async () => {
      submit.click()
    })

    expect(mockCreateTask).toHaveBeenCalledTimes(1)
    expect(mockCreateTask).toHaveBeenCalledWith(expect.objectContaining({ title: 'Single follow-up', company_id: 'c-solo' }))
    expect(mockToastSuccess).toHaveBeenCalledWith('Task created')
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
