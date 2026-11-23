import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ load: vi.fn() }))
vi.mock('@/services/propertyHistory', () => ({ propertyHistoryService: {
  loadByEntity: state.load,
  getFieldConfigForEntity: () => [{ key: 'title', label: 'Deal Name', editable: true }],
} }))
import { PropertyHistoryPanel } from './PropertyHistoryPanel'

let root: Root
let host: HTMLDivElement
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  state.load.mockReset().mockResolvedValue(Array.from({ length: 11 }, (_, index) => ({
    id: String(index), property_key: 'title', property_label: 'Deal Name', changed_to: 'New',
    changed_to_display: 'New', changed_by: 'Omar Ali', source: 'CRM UI', changed_at: '2026-11-05T12:00:00Z',
  })))
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks() })
async function render(language?: string) {
  await act(async () => root.render(<PropertyHistoryPanel entityType="deal" entityId="deal" entityTitle="New" open onOpenChange={vi.fn()} language={language} />))
}

it('keeps the default English panel and record data', async () => {
  await render()
  expect(document.querySelector('[role="dialog"]')?.getAttribute('dir')).toBe('ltr')
  expect(document.body.textContent).toContain('Property History')
  expect(document.body.textContent).toContain('Changes for "New"')
  expect(document.body.textContent).toContain('Nov 5, 2026')
  expect(document.body.textContent).toContain('11 changes')
})

it('localizes history chrome and dates without translating the title, values or author', async () => {
  await render('ar')
  expect(document.querySelector('[role="dialog"]')?.getAttribute('dir')).toBe('rtl')
  expect(document.body.textContent).toContain('تغييرات «New»')
  expect(document.body.textContent).toContain('اسم الصفقة')
  expect(document.body.textContent).toContain('نوفمبر')
  expect(document.body.textContent).toContain('11 تغييرات')
  expect(document.querySelector('tbody')?.textContent).toContain('New')
  expect(document.body.textContent).toContain('Omar Ali')
  expect(document.querySelector('tbody tr td:nth-child(2)')?.textContent?.trim()).toBe('New')
  await act(async () => {
    const input = document.querySelector('input')!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'اسم الصفقة')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  expect(document.querySelectorAll('tbody tr')).toHaveLength(10)
})

it('shows a translated failure and can retry instead of claiming the history is empty', async () => {
  state.load.mockRejectedValueOnce({ message: 'Private server detail', status: 403, code: 'forbidden' })
  await render('ar')
  expect(document.querySelector('[role="alert"]')?.textContent).toContain('صلاحية')
  expect(document.body.textContent).not.toContain('Private server detail')
  expect(document.body.textContent).not.toContain('لا توجد تغييرات مسجّلة')
  await act(async () => (document.querySelector('[role="alert"] button') as HTMLElement).click())
  expect(document.querySelector('tbody')?.textContent).toContain('Omar Ali')
})

it('keeps separate rows for multiple properties in the same server change', async () => {
  const errors = vi.spyOn(console, 'error')
  state.load.mockResolvedValue(['title', 'stage_id'].map(property_key => ({
    id: 'same-change', property_key, property_label: property_key, changed_to_display: 'Stored value',
    changed_by: 'Omar Ali', source: 'CRM API', changed_at: '2026-11-05T12:00:00Z',
  })))
  await render('ar')
  expect(document.querySelectorAll('tbody tr')).toHaveLength(2)
  expect(document.querySelector('tbody')?.textContent).toContain('مرحلة الصفقة')
  expect(document.querySelector('tbody')?.textContent).toContain('واجهة برمجة التطبيقات')
  expect(errors.mock.calls.some(args => String(args[0]).includes('same key'))).toBe(false)
})

it('refreshes open deal history on refreshSignal and closes when the deal is no longer accessible', async () => {
  const onOpenChange = vi.fn()
  await act(async () => root.render(<PropertyHistoryPanel entityType="deal" entityId="deal" entityTitle="New" open onOpenChange={onOpenChange} language="ar" refreshSignal={1} />))
  expect(document.querySelector('tbody')?.textContent).toContain('New')
  state.load.mockResolvedValueOnce([{
    id: '2', property_key: 'title', property_label: 'Deal Name', changed_to: 'Updated Deal',
    changed_to_display: 'Updated Deal', changed_by: 'Omar Ali', source: 'CRM UI', changed_at: '2026-11-06T12:00:00Z',
  }])
  await act(async () => root.render(<PropertyHistoryPanel entityType="deal" entityId="deal" entityTitle="New" open onOpenChange={onOpenChange} language="ar" refreshSignal={2} />))
  expect(document.querySelector('tbody')?.textContent).toContain('Updated Deal')
  state.load.mockRejectedValueOnce({ message: 'Not found', status: 404, code: 'deal_not_found' })
  await act(async () => root.render(<PropertyHistoryPanel entityType="deal" entityId="deal" entityTitle="New" open onOpenChange={onOpenChange} language="ar" refreshSignal={3} />))
  expect(onOpenChange).toHaveBeenCalledWith(false)
})
