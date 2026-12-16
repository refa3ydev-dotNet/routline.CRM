// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import RegisterPage from './page'

const mockReplace = vi.fn()
const mockLogin = vi.fn()
const mockPost = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}))

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ login: mockLogin }),
}))

vi.mock('@/lib/api', () => ({
  api: {
    post: (...args: unknown[]) => mockPost(...args),
  },
}))

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

describe('RegisterPage', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    mockReplace.mockReset()
    mockLogin.mockReset()
    mockPost.mockReset()
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
  })

  it('blocks registration until the Terms & Conditions checkbox is checked', async () => {
    await act(async () => {
      root.render(<RegisterPage />)
    })

    await act(async () => {
      setInputValue(container.querySelector('#first_name') as HTMLInputElement, 'Omar')
      setInputValue(container.querySelector('#workspace_name') as HTMLInputElement, 'Rootline Demo')
      setInputValue(container.querySelector('#email') as HTMLInputElement, 'omar@example.com')
      setInputValue(container.querySelector('#password') as HTMLInputElement, 'StrongPass!1234')
    })

    const form = container.querySelector('form') as HTMLFormElement
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(mockPost).not.toHaveBeenCalled()
    expect(container.textContent).toContain('You must agree to the Terms and Conditions to create an account.')
    const checkbox = container.querySelector('#accepted_terms')
    expect(checkbox?.getAttribute('aria-invalid')).toBe('true')
  })

  it('submits accepted_terms and terms_version when all fields are valid and terms are checked', async () => {
    mockPost.mockResolvedValue({ data: {} })
    mockLogin.mockResolvedValue({ success: true })

    await act(async () => {
      root.render(<RegisterPage />)
    })

    await act(async () => {
      setInputValue(container.querySelector('#first_name') as HTMLInputElement, 'Omar')
      setInputValue(container.querySelector('#last_name') as HTMLInputElement, 'Refaey')
      setInputValue(container.querySelector('#workspace_name') as HTMLInputElement, 'Rootline Demo')
      setInputValue(container.querySelector('#email') as HTMLInputElement, 'omar@example.com')
      setInputValue(container.querySelector('#password') as HTMLInputElement, 'StrongPass!1234')
    })

    const checkbox = container.querySelector('#accepted_terms') as HTMLButtonElement
    await act(async () => {
      checkbox.click()
    })

    const form = container.querySelector('form') as HTMLFormElement
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(mockPost).toHaveBeenCalledWith('/auth/register', {
      first_name: 'Omar',
      last_name: 'Refaey',
      workspace_name: 'Rootline Demo',
      email: 'omar@example.com',
      password: 'StrongPass!1234',
      accepted_terms: true,
      terms_version: '2026-10-01',
    })
    expect(mockLogin).toHaveBeenCalledWith('omar@example.com', 'StrongPass!1234')
    expect(mockReplace).toHaveBeenCalledWith('/contacts')
  })
})
