// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SuperAdminLayout } from './SuperAdminLayout'

const mockReplace = vi.fn()
const mockRouter = { replace: mockReplace, push: vi.fn() }
let mockAuthState = {
  user: { id: 'admin-1', email: 'admin@routine.local', name: 'Platform Admin' } as {
    id: string
    email: string
    name: string
  } | null,
  loading: false,
  workspaces: [],
  signOut: vi.fn(),
}
let mockLanguage = 'en'
const mockGetPlatformAccess = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
  usePathname: () => '/super-admin/tenants',
}))

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => mockAuthState,
}))

vi.mock('@/components/settings/SettingsLanguageProvider', () => ({
  useSettingsLanguage: () => ({
    language: mockLanguage,
    status: 'ready',
    applyLanguage: vi.fn(),
  }),
}))

vi.mock('@/services/super-admin/_client', () => ({
  getPlatformAccess: (...args: unknown[]) => mockGetPlatformAccess(...args),
}))

vi.mock('./SuperAdminMasthead', () => ({
  SuperAdminMasthead: () => <div data-testid="sa-masthead" />,
}))

vi.mock('./SuperAdminSidebar', () => ({
  SuperAdminSidebar: () => <div data-testid="sa-sidebar" />,
}))

async function flush() {
  for (let i = 0; i < 4; i++) {
    await act(async () => {
      await Promise.resolve()
    })
  }
}

describe('SuperAdminLayout', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    ;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
    vi.clearAllMocks()
    mockLanguage = 'en'
    mockAuthState = {
      user: { id: 'admin-1', email: 'admin@routine.local', name: 'Platform Admin' },
      loading: false,
      workspaces: [],
      signOut: vi.fn(),
    }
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

  it('renders children in RTL when authorized and Arabic is selected', async () => {
    mockLanguage = 'ar'
    mockGetPlatformAccess.mockResolvedValue({
      user_id: 'admin-1',
      email: 'admin@routine.local',
      full_name: 'Platform Admin',
      is_platform_admin: true,
    })

    await act(async () => {
      root.render(
        <SuperAdminLayout>
          <div data-testid="sa-content">Portal Content</div>
        </SuperAdminLayout>
      )
    })
    await flush()

    expect(container.querySelector('[data-testid="sa-content"]')).not.toBeNull()
    const shell = container.querySelector('[dir="rtl"]')
    expect(shell).not.toBeNull()
    expect(shell?.getAttribute('lang')).toBe('ar')
  })

  it('renders MFA required guard when backend returns 403 admin_mfa_required', async () => {
    mockGetPlatformAccess.mockRejectedValue({
      status: 403,
      code: 'admin_mfa_required',
      message: 'MFA required',
    })

    await act(async () => {
      root.render(
        <SuperAdminLayout>
          <div data-testid="sa-content">Hidden</div>
        </SuperAdminLayout>
      )
    })
    await flush()

    expect(container.textContent).toContain('Multi-factor authentication required')
    expect(container.querySelector('[data-testid="sa-content"]')).toBeNull()
  })

  it('renders IP blocked guard when backend returns 403 ip_not_allowed', async () => {
    mockGetPlatformAccess.mockRejectedValue({
      status: 403,
      code: 'ip_not_allowed',
      message: 'IP blocked',
    })

    await act(async () => {
      root.render(
        <SuperAdminLayout>
          <div data-testid="sa-content">Hidden</div>
        </SuperAdminLayout>
      )
    })
    await flush()

    expect(container.textContent).toContain('Access restricted by IP allowlist')
    expect(container.querySelector('[data-testid="sa-content"]')).toBeNull()
  })

  it('redirects unauthenticated users to /login', async () => {
    mockAuthState = {
      user: null,
      loading: false,
      workspaces: [],
      signOut: vi.fn(),
    }

    await act(async () => {
      root.render(
        <SuperAdminLayout>
          <div data-testid="sa-content">Hidden</div>
        </SuperAdminLayout>
      )
    })
    await flush()

    expect(mockReplace).toHaveBeenCalledWith('/login')
  })
})
