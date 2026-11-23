import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DealsBoardView } from './DealsBoardView'
import { BulkActionToolbar } from '@/components/crm/BulkActionToolbar'
import { BulkEditSheet } from '@/components/crm/BulkEditSheet'
import type { Deal } from '@/lib/types/crm'

let root: Root
let host: HTMLDivElement
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

it('renders Arabic board totals using deal currency and keeps record text', async () => {
  const loadMore = vi.fn()
  await act(async () => root.render(<DealsBoardView language="ar" filteredData={[
    { id: 'deal', title: 'Custom Title', stage_id: 'stage', amount: 1200, currency: 'EUR' } as Deal,
  ]} boardColumns={[
    { id: 'stage', label: 'Custom Stage', color: '#123456', count: 1001, nextPage: 2 },
  ]} setSelectedDeal={vi.fn()} onLoadMore={loadMore} />))
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 30)) })
  expect(host.querySelector('[dir="rtl"]')).not.toBeNull()
  expect(host.textContent).toContain('Custom Title')
  expect(host.textContent).toContain('Custom Stage')
  expect(host.textContent).toContain('€')
  expect(host.textContent).not.toContain('$')
  const more = [...host.querySelectorAll('button')].find(button => button.textContent?.includes('عرض 1,000'))!
  await act(async () => more.click())
  expect(loadMore).toHaveBeenCalledWith('stage')
})

it('keeps the Arabic bulk actions and edit sheet in RTL with stable field ids', async () => {
  const update = vi.fn().mockResolvedValue({ success: 2, failed: 0 })
  await act(async () => root.render(<div dir="rtl">
    <BulkActionToolbar language="ar" dir="rtl" count={2} entityName="deal" onDelete={async () => {}} onClear={vi.fn()} onEdit={vi.fn()} />
    <BulkEditSheet language="ar" count={2} entityName="deal" open onClose={vi.fn()} onSaved={vi.fn()}
      fields={[{ id: 'amount', label: 'المبلغ', type: 'number' }]} onBulkUpdate={update} />
  </div>))
  expect(host.textContent).toContain('تم تحديد 2')
  expect(document.querySelector('[role="dialog"]')?.getAttribute('dir')).toBe('rtl')
  expect(document.body.textContent).toContain('تعديل السجلات المحددة (2)')
  await act(async () => {
    const input = document.querySelector('input')!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '2500')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const save = [...document.querySelectorAll('button')].find(button => button.textContent?.trim() === 'حفظ التغييرات')!
  await act(async () => save.click())
  expect(update).toHaveBeenCalledWith({ amount: 2500 })
})
