import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ create: vi.fn(), get: vi.fn() }))
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ workspaceId: 'workspace', user: { id: 'user', profileId: 'member' } }) }))
vi.mock('@/lib/api-mode', () => ({ isMockMode: false }))
vi.mock('@/lib/api', () => ({ api: { get: state.get } }))
vi.mock('@/services/deals', () => ({ dealsService: { create: state.create } }))
vi.mock('@/hooks/use-realtime-records', () => ({ useRealtimeRecords: () => {} }))
vi.mock('@/services/form-layouts', async () => {
  const { makeFormLayoutSnapshot } = await import('@/test/form-layout-test-fixtures')
  return {
    formLayoutsService: {
      get: async () => ({ data: makeFormLayoutSnapshot('deal'), error: null }),
    },
    isFormLayoutAuthFailure: () => false,
  }
})
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import { CreateDealSheet } from './create-deal-sheet'
import { toast } from 'sonner'

let root: Root
let host: HTMLDivElement
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  HTMLElement.prototype.scrollIntoView = vi.fn()
  HTMLElement.prototype.hasPointerCapture = () => false
  HTMLElement.prototype.setPointerCapture = vi.fn()
  HTMLElement.prototype.releasePointerCapture = vi.fn()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  vi.clearAllMocks()
  state.create.mockResolvedValue({ data: { id: 'deal' }, error: null })
  state.get.mockImplementation(async (path: string) => ({ data:
    path === '/pipelines' ? { pipelines: [{ id: 'pipeline', name: 'Custom Pipeline', is_default: true }] } :
    path === '/pipeline-stages' ? { stages: [
      { id: 'stage', code: 'new', name: 'New', probability: 17, stage_order: 1 },
      { id: 'custom', code: 'qualified', name: 'Custom Stage', probability: 30, stage_order: 2 },
    ] } : path === '/workspace/members' ? { members: [{ id: 'member', first_name: 'Omar', last_name: 'Ali' }] } : { data: [] }, error: null,
  }))
})
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

async function render(language?: string) {
  await act(async () => root.render(<CreateDealSheet open onOpenChange={vi.fn()} language={language} />))
  await act(async () => {})
}
async function click(element: Element | null) {
  if (!element) throw new Error('Missing control')
  await act(async () => (element as HTMLElement).click())
}
async function submit() {
  await act(async () => { document.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
}
async function pickSelect(id: string, label: string) {
  await act(async () => {
    const event = new Event('pointerdown', { bubbles: true, cancelable: true })
    Object.assign(event, { button: 0, ctrlKey: false, pointerType: 'mouse' })
    document.getElementById(id)!.dispatchEvent(event)
  })
  expect(document.querySelector('[data-slot="select-content"]')?.getAttribute('dir')).toBe('rtl')
  await click([...document.querySelectorAll('[role="option"]')].find(node => node.textContent?.trim() === label) ?? null)
}
async function enterDeal() {
  await act(async () => {
    const input = document.getElementById('title')!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'صفقة Custom Title')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await click(document.getElementById('stage_id'))
  expect(document.querySelector('[data-slot="popover-content"]')?.getAttribute('dir')).toBe('rtl')
  const options = [...document.querySelectorAll('[cmdk-item]')]
  expect(options.map(node => node.textContent)).toEqual(['جديدة', 'Custom Stage'])
  await click(options[0])
}

describe('deal creation localization', () => {
  it('keeps English and LTR without display props', async () => {
    await render()
    expect(document.querySelector('[role="dialog"]')?.getAttribute('dir')).toBe('ltr')
    expect(document.body.textContent).toContain('Create Deal')
    expect(document.body.textContent).toContain('Custom Pipeline')
    await submit()
    expect(document.body.textContent).toContain('Deal name is required')
    expect(document.body.textContent).toContain('Stage is required')
    expect(state.create).not.toHaveBeenCalled()
  })

  it('translates validation and portals while preserving names and request values', async () => {
    await render('ar')
    expect(document.querySelector('[role="dialog"]')?.getAttribute('dir')).toBe('rtl')
    await submit()
    expect(document.body.textContent).toContain('اسم الصفقة مطلوب')
    expect(document.body.textContent).toContain('المرحلة مطلوبة')
    expect(document.body.textContent).toContain('Custom Pipeline')
    expect(document.body.textContent).toContain('Omar Ali')
    await enterDeal()
    await pickSelect('deal_type', 'أعمال جديدة')
    await pickSelect('priority', '🔴 عالية')
    await submit()
    expect(state.create).toHaveBeenCalledWith(expect.objectContaining({
      title: 'صفقة Custom Title', pipeline_id: 'pipeline', stage_id: 'stage', stage: 'new',
      probability: 17, owner_id: 'member', deal_type: 'New Business', priority: 'High',
    }))
    expect(toast.success).toHaveBeenCalledWith('تم إنشاء الصفقة بنجاح')
  })

  it('uses the problem code for Arabic errors instead of server prose', async () => {
    state.create.mockResolvedValue({ data: null, error: { message: 'Internal server detail', code: 'forbidden', status: 403 } })
    await render('ar')
    await enterDeal()
    await submit()
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('صلاحية'))
    expect(toast.error).not.toHaveBeenCalledWith(expect.stringContaining('Internal server detail'))
    expect(toast.success).not.toHaveBeenCalled()
  })
})
