import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  getById: vi.fn(),
  update: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'call-1' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ workspaceId: 'ws-1', loading: false, user: { id: 'u-1', profileId: 'm-1' } }),
}))

vi.mock('@/hooks/use-permissions', () => ({
  usePermissions: () => ({ canEdit: true, canCreate: true, canDelete: true }),
}))

vi.mock('@/hooks/use-realtime-records', () => ({
  useRealtimeRecords: () => {},
}))

vi.mock('@/services/personal-profile', () => ({
  personalProfileService: {
    get: vi.fn(async () => ({ language: 'en' })),
  },
}))

vi.mock('@/services/auth', () => ({
  authService: {
    listProfiles: vi.fn(async () => ({
      data: [{ id: 'm-1', first_name: 'Ahmed', last_name: 'Salem' }],
      error: null,
    })),
  },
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
    getById: state.getById,
    update: state.update,
    delete: vi.fn(),
  },
}))

vi.mock('sonner', () => ({
  toast: { success: state.toastSuccess, error: state.toastError, info: vi.fn() },
}))

vi.mock('@/components/crm/PropertyHistoryPanel', () => ({ PropertyHistoryPanel: () => null }))

import { SettingsLanguageProvider } from '@/components/settings/SettingsLanguageProvider'
import CallDetailPage from './page'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

const redactedCall = {
  id: 'call-1',
  workspace_id: 'ws-1',
  type: 'call' as const,
  title: 'Original Call',
  description: 'Call notes',
  transcript: '',
  call_direction: 'outbound' as const,
  call_outcome: 'connected' as const,
  duration_seconds: 120,
  call_duration: '02:00',
  phone_number: '+201001234567',
  recording_url: null,
  call_recording_url: null,
  call_at: '2026-11-12T10:17:00.000Z',
  completed: true,
  owner_id: 'm-1',
  owner: { id: 'm-1', first_name: 'Ahmed', last_name: 'Salem' },
  contact_id: null,
  contact: null,
  company_id: null,
  company: null,
  deal_id: null,
  deal: null,
  ticket_id: null,
  ticket: null,
  created_at: '2026-11-12T10:17:00.000Z',
  updated_at: '2026-11-12T10:17:00.000Z',
  version: 'v-1',
}

beforeEach(() => {
  localStorage.clear()
  state.getById.mockResolvedValue({ data: redactedCall, error: null })
  state.update.mockResolvedValue({
    data: { ...redactedCall, title: 'Updated Call Title', version: 'v-2' },
    error: null,
  })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
  vi.clearAllMocks()
})

describe('CallDetailPage partial link preservation', () => {
  it('omits unchanged redacted link fields when saving only a title edit', async () => {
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
          <CallDetailPage />
        </SettingsLanguageProvider>
      )
    })
    await act(async () => {})

    const titleInput = host.querySelector('input') as HTMLInputElement | null
    expect(titleInput).not.toBeNull()

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(titleInput, 'Updated Call Title')
      titleInput?.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => {})

    const saveBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Save changes')
    ) as HTMLButtonElement | undefined
    expect(saveBtn).toBeDefined()
    expect(saveBtn?.disabled).toBe(false)

    await act(async () => {
      saveBtn?.click()
    })
    await act(async () => {})

    expect(state.update).toHaveBeenCalledTimes(1)
    const payload = state.update.mock.calls[0][1] as Record<string, unknown>
    expect(payload.title).toBe('Updated Call Title')
    expect('contact_id' in payload).toBe(false)
    expect('company_id' in payload).toBe(false)
    expect('deal_id' in payload).toBe(false)
    expect('ticket_id' in payload).toBe(false)
  })
})
