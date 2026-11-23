import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  language: 'ar' as 'en' | 'ar',
  create: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ workspaceId: 'ws-1', loading: false, user: { id: 'u-1', profileId: 'm-1' } }),
}))

vi.mock('@/services/personal-profile', () => ({
  personalProfileService: {
    get: vi.fn(async () => ({ language: state.language })),
  },
}))

vi.mock('@/services/auth', () => ({
  authService: { listProfiles: vi.fn(async () => ({ data: [{ id: 'm-1', first_name: 'أحمد', last_name: 'سالم' }], error: null })) },
}))

vi.mock('@/services/contacts', () => ({
  contactsService: { getAll: vi.fn(async () => ({ data: [], error: null })) },
}))

vi.mock('@/services/companies', () => ({
  companiesService: { getAll: vi.fn(async () => ({ data: [], error: null })) },
}))

vi.mock('@/services/deals', () => ({
  dealsService: { getAll: vi.fn(async () => ({ data: [], error: null })) },
}))

vi.mock('@/services/tickets', () => ({
  ticketsService: { getAll: vi.fn(async () => ({ data: [], error: null })) },
}))

vi.mock('@/services/calls', () => ({
  callsService: {
    create: state.create,
  },
}))

vi.mock('sonner', () => ({
  toast: { success: state.toastSuccess, error: state.toastError, info: vi.fn() },
}))

import { SettingsLanguageProvider } from '@/components/settings/SettingsLanguageProvider'
import { CreateCallSheet } from './create-call-sheet'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

beforeEach(() => {
  localStorage.clear()
  state.language = 'ar'
  state.create.mockResolvedValue({
    data: null,
    error: { code: 'invalid_call_reference', status: 400, message: 'Invalid call reference' },
  })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  vi.clearAllMocks()
})

async function renderSheet(language: 'en' | 'ar') {
  state.language = language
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
        <CreateCallSheet open={true} onOpenChange={vi.fn()} onSuccess={vi.fn()} />
      </SettingsLanguageProvider>
    )
  })
  await act(async () => {})
  return document.body.querySelector('[role="dialog"]') as HTMLElement | null
}

describe('CreateCallSheet localization', () => {
  it('renders Arabic RTL fields, keeps LTR technical inputs, and translates backend errors', async () => {
    const dialog = await renderSheet('ar')
    expect(dialog).not.toBeNull()
    expect(dialog?.getAttribute('dir')).toBe('rtl')
    expect(dialog?.getAttribute('lang')).toBe('ar')

    const text = dialog?.textContent || ''
    expect(text).toContain('تسجيل مكالمة')
    expect(text).toContain('عنوان المكالمة')
    expect(text).toContain('الاتجاه')
    expect(text).toContain('النتيجة')
    expect(text).toContain('المدة (بالثواني)')
    expect(text).toContain('رقم الهاتف')
    expect(text).toContain('رابط التسجيل')
    expect(text).toContain('ملاحظات المكالمة')
    expect(text).toContain('حفظ وتسجيل أخرى')
    expect(text).toContain('سجل مكالمة')

    expect(dialog?.querySelector('input[name="phone_number"]')?.getAttribute('dir')).toBe('ltr')
    expect(dialog?.querySelector('input[name="recording_url"]')?.getAttribute('dir')).toBe('ltr')
    expect(dialog?.querySelector('input[name="duration_seconds"]')?.getAttribute('dir')).toBe('ltr')

    const form = dialog?.querySelector('form')
    expect(form).not.toBeNull()
    await act(async () => {
      form?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })
    await act(async () => {})

    expect(state.create).toHaveBeenCalledTimes(1)
    expect(state.create).toHaveBeenCalledWith(
      expect.objectContaining({
        call_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/),
      })
    )
    expect(state.toastError).toHaveBeenCalledWith(
      'السجل المرتبط بالمكالمة غير موجود أو لا يمكنك الوصول إليه.'
    )
  })
})
