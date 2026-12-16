// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LoginForm } from './login-form'

const mockReplace = vi.fn()
const mockLogin = vi.fn()
const mockRefreshAccount = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace, push: vi.fn() }),
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({
    login: (...args: unknown[]) => mockLogin(...args),
    refreshAccount: (...args: unknown[]) => mockRefreshAccount(...args),
  }),
}))

vi.mock('@/lib/api-mode', () => ({
  isMockMode: false,
}))

vi.mock('@/lib/api', () => ({
  api: { post: vi.fn() },
}))

vi.mock('@/services/account-factors', () => ({
  accountFactorsService: { login: vi.fn() },
}))

vi.mock('@/services/auth', () => ({
  authService: { getUser: vi.fn() },
}))

describe('LoginForm', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    ;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
    vi.clearAllMocks()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
  })

  it('rejects empty submission with field validation errors', async () => {
    await act(async () => {
      root.render(<LoginForm />)
    })

    const form = container.querySelector('form')!
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(mockLogin).not.toHaveBeenCalled()
    expect(container.textContent).toContain('Email is required.')
    expect(container.textContent).toContain('Password is required.')
  })

  it('submits DOM-populated input values even when React onChange has not run (autofill)', async () => {
    mockLogin.mockResolvedValue({ success: true, isPlatformAdmin: true })

    await act(async () => {
      root.render(<LoginForm />)
    })

    const emailInput = container.querySelector<HTMLInputElement>('#email')!
    const passwordInput = container.querySelector<HTMLInputElement>('#password')!
    // Simulate browser autofill updating DOM values without dispatching React onChange
    emailInput.value = 'sa-admin@example.test'
    passwordInput.value = 'SuperAdminPass123!@#'

    const form = container.querySelector('form')!
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(mockLogin).toHaveBeenCalledWith('sa-admin@example.test', 'SuperAdminPass123!@#', false)
    expect(mockReplace).toHaveBeenCalledWith('/super-admin/tenants')
  })
})
