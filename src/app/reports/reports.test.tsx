import React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const mockState = vi.hoisted(() => ({
  language: 'en' as 'en' | 'ar',
  workspaceId: 'ws-1',
  push: vi.fn(),
  getFilterFields: vi.fn(),
  getSection: vi.fn(),
  exportCsv: vi.fn(),
  onRealtimeStatus: null as null | ((status: string) => void),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockState.push, replace: vi.fn() }),
  usePathname: () => '/reports',
}))

vi.mock('@/components/settings/SettingsLanguageProvider', () => ({
  useSettingsLanguage: () => ({
    language: mockState.language,
    dir: mockState.language === 'ar' ? 'rtl' : 'ltr',
    setLanguage: vi.fn(),
  }),
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({
    loading: false,
    workspaceId: mockState.workspaceId,
    user: { id: 'u-1', first_name: 'Test', last_name: 'Owner', language: mockState.language },
  }),
}))

vi.mock('@/hooks/use-realtime-records', () => ({
  useRealtimeRecords: (opts: { onStatus?: (s: string) => void }) => {
    mockState.onRealtimeStatus = opts.onStatus ?? null
  },
}))

vi.mock('@/lib/api-mode', () => ({ isMockMode: false }))

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="recharts-mock">{children}</div>
  ),
  BarChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  LineChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  PieChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Bar: () => null,
  Line: () => null,
  Pie: () => null,
  Cell: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
}))

vi.mock('@/services/reports', async (orig) => {
  const actual = await orig<typeof import('@/services/reports')>()
  return {
    ...actual,
    reportsService: {
      getFilterFields: mockState.getFilterFields,
      getSection: mockState.getSection,
      exportCsv: mockState.exportCsv,
    },
  }
})

import { ReportsPageShell } from '@/components/reports/ReportsPageShell'
import { ExecutiveSummarySection } from './sections/executive-summary-section'
import { SalesSection } from './sections/sales-section'
import { CallsLogSection } from './sections/calls-log-section'

const baseMetadata = {
  time_zone: 'UTC',
  authorization_revision: 1,
  presets: ['this_month', 'last_month', 'custom'],
  group_by_options: ['auto', 'day', 'week', 'month'],
  allowed_sections: ['executive', 'sales', 'customers', 'orders-products', 'support', 'productivity', 'calls-log'],
  subscribed_resources: ['reports', 'deals', 'calls'],
  owners: [{ id: 'm-1', name: 'Owner One', team_id: null }],
  teams: [],
  pipelines: [],
  stages: [],
  products: [],
  currencies: ['USD', 'EUR'],
  contact_sources: ['web'],
  ticket_categories: ['billing'],
  order_statuses: ['confirmed', 'fulfilled'],
  ticket_statuses: ['open', 'resolved'],
  ticket_priorities: ['high'],
  task_statuses: ['open', 'completed'],
  task_priorities: ['medium'],
  call_directions: ['inbound', 'outbound'],
  call_outcomes: ['connected', 'no_answer'],
}

function makeMeta(section: string, page?: number) {
  return {
    section,
    preset: 'this_month',
    from_date: '2026-11-01',
    to_date: '2026-11-30',
    previous_from_date: '2026-10-01',
    previous_to_date: '2026-10-31',
    group_by: 'day',
    time_zone: 'UTC',
    authorization_revision: 1,
    applied_filters: {
      owner_ids: [],
      team_ids: [],
      pipeline_id: null,
      stage_ids: [],
      currencies: [],
      sources: [],
      order_statuses: [],
      product_ids: [],
      ticket_statuses: [],
      ticket_priorities: [],
      ticket_categories: [],
      task_statuses: [],
      task_priorities: [],
      call_directions: [],
      call_outcomes: [],
      search: null,
    },
    ...(page !== undefined ? { page, limit: 25, total: 30, total_pages: 2 } : {}),
  }
}

async function flush() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
}

describe('Reports UI flows', () => {
  let container: HTMLDivElement
  let root: ReturnType<typeof createRoot>

  beforeEach(() => {
    mockState.language = 'en'
    mockState.workspaceId = 'ws-1'
    mockState.push.mockReset()
    mockState.getFilterFields.mockReset().mockResolvedValue({ data: baseMetadata, error: null })
    mockState.getSection.mockReset()
    mockState.exportCsv.mockReset()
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

  it('mounts direct Sales section immediately without falling back to Executive and keeps currencies separated', async () => {
    mockState.getSection.mockResolvedValue({
      data: {
        meta: makeMeta('sales'),
        kpis: [
          {
            metric_code: 'won_deals_revenue',
            status: 'available',
            reason: null,
            unit: 'currency',
            currency: null,
            value: null,
            previous_value: null,
            change_percent: null,
            trend_direction: 'neutral',
            missing_count: 0,
            excluded_count: 0,
            currency_values: [
              { currency: 'USD', value: 1200, previous_value: 1000, change_percent: 20, trend_direction: 'up', current_count: 2, previous_count: 1 },
              { currency: 'EUR', value: 500, previous_value: 0, change_percent: null, trend_direction: 'up', current_count: 1, previous_count: 0 },
            ],
          },
        ],
        pipeline_overview: [],
        win_loss: [],
        sales_by_rep: [],
        revenue_forecast: [],
        sales_trends: [],
      },
      error: null,
    })

    await act(async () => {
      root.render(
        <ReportsPageShell section="sales">
          <SalesSection />
        </ReportsPageShell>
      )
    })
    await flush()

    expect(mockState.getSection).toHaveBeenCalledWith('sales', expect.anything(), expect.any(AbortSignal))
    expect(container.textContent).toContain('Sales Reports')
    expect(container.textContent).toContain('USD')
    expect(container.textContent).toContain('EUR')
    expect(container.textContent).toContain('1,200')
    expect(container.textContent).toContain('500')
  })

  it('clears prior metrics on 403 and ignores stale 200 responses arriving out of order', async () => {
    let resolveSlowFirst: ((v: unknown) => void) | null = null
    let callNum = 0
    mockState.getSection.mockImplementation(() => {
      callNum++
      if (callNum === 1) {
        return Promise.resolve({
          data: {
            meta: makeMeta('executive'),
            kpis: [
              {
                metric_code: 'new_deals',
                status: 'available',
                reason: null,
                unit: 'count',
                currency: null,
                value: 42,
                previous_value: 20,
                change_percent: 110,
                trend_direction: 'up',
                missing_count: 0,
                excluded_count: 0,
              },
            ],
            performance_trend: [],
            period_comparison: [],
          },
          error: null,
        })
      }
      if (callNum === 2) {
        return new Promise((resolve) => {
          resolveSlowFirst = resolve
        })
      }
      return Promise.resolve({
        data: null,
        error: { status: 403, code: 'permission_denied', message: 'Forbidden' },
      })
    })

    await act(async () => {
      root.render(
        <ReportsPageShell section="executive">
          <ExecutiveSummarySection />
        </ReportsPageShell>
      )
    })
    await flush()
    expect(container.textContent).toContain('42')

    // Trigger realtime revocation (call #2 pending, then trigger again -> call #3 403 immediately)
    await act(async () => {
      mockState.onRealtimeStatus?.('revoked')
    })
    await act(async () => {
      mockState.onRealtimeStatus?.('revoked')
    })
    await flush()

    expect(container.textContent).not.toContain('42')
    expect(container.textContent).toContain('No permission to view reports')

    // Now resolve slow stale response with 200 -> must NOT overwrite 403 cleared state!
    await act(async () => {
      resolveSlowFirst?.({
        data: {
          meta: makeMeta('executive'),
          kpis: [
            {
              metric_code: 'new_deals',
              status: 'available',
              reason: null,
              unit: 'count',
              currency: null,
              value: 999,
              previous_value: 0,
              change_percent: null,
              trend_direction: 'up',
              missing_count: 0,
              excluded_count: 0,
            },
          ],
          performance_trend: [],
          period_comparison: [],
        },
        error: null,
      })
      await new Promise((r) => setTimeout(r, 0))
    })

    expect(container.textContent).not.toContain('999')
    expect(container.textContent).toContain('No permission to view reports')
  })

  it('resets calls-log pagination to page 1 when filters or search change and renders Arabic RTL safely', async () => {
    mockState.language = 'ar'
    mockState.getSection.mockResolvedValue({
      data: {
        meta: makeMeta('calls-log', 1),
        kpis: [
          {
            metric_code: 'total_calls',
            status: 'available',
            reason: null,
            unit: 'count',
            currency: null,
            value: 30,
            previous_value: 15,
            change_percent: 100,
            trend_direction: 'up',
            missing_count: 0,
            excluded_count: 0,
          },
        ],
        calls_over_time: [],
        by_direction: [],
        by_outcome: [],
        rows: [
          {
            id: 'c-1',
            title: 'مكالمة متابعة',
            lead_name: null,
            phone_number: '+201000000',
            owner_member_id: 'm-1',
            owner_name: 'Owner One',
            call_direction: 'outbound',
            call_outcome: 'connected',
            duration_seconds: 125,
            call_at: '2026-11-14T10:00:00Z',
          },
        ],
      },
      error: null,
    })

    await act(async () => {
      root.render(
        <ReportsPageShell section="calls-log">
          <CallsLogSection />
        </ReportsPageShell>
      )
    })
    await flush()

    const shellRoot = container.firstElementChild as HTMLElement
    expect(shellRoot.getAttribute('dir')).toBe('rtl')
    expect(shellRoot.getAttribute('lang')).toBe('ar')
    expect(container.textContent).toContain('تقارير سجل المكالمات')
    expect(container.textContent).toContain('تصدير التقرير')
    // Ensure sidebar uses RTL-safe border-e and text-start
    const aside = container.querySelector('aside')
    expect(aside?.className).toContain('border-e')
    expect(aside?.className).not.toContain('border-r')

    // Go to page 2
    const nextBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('التالي')
    )
    expect(nextBtn).toBeDefined()
    await act(async () => {
      nextBtn?.click()
    })
    await flush()
    expect(mockState.getSection).toHaveBeenLastCalledWith(
      'calls-log',
      expect.objectContaining({ page: 2 }),
      expect.any(AbortSignal)
    )

    // Enter search text and press Enter -> resets page back to 1
    const input = container.querySelector('input') as HTMLInputElement
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!
      setter.call(input, 'VIP')
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    await flush()
    expect(mockState.getSection).toHaveBeenLastCalledWith(
      'calls-log',
      expect.objectContaining({ page: 1 }),
      expect.any(AbortSignal)
    )
  })
})
