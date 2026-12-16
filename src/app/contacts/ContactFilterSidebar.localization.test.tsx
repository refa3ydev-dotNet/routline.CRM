import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import type { ContactFilterMetadata } from "@/services/contacts"
import type { ServiceError } from "@/lib/types/crm"
import { ContactFilterSidebar } from "./ContactFilterSidebar"

/**
 * L5 acceptance for the contacts filter catalog: an unavailable row used to print the group's English
 * sentence inside an Arabic sheet. The row now translates the catalog key, so the sheet is rendered
 * with the real catalog and read as a user would see it.
 */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const metadata: ContactFilterMetadata = {
  fields: [
    { key: 'owner_id', label: 'Contact owner', group: 'Contact information', type: 'id', operators: ['in'], available: true, reason: null },
    { key: 'created_at', label: 'Create date', group: 'Contact information', type: 'date', operators: ['relative'], available: true, reason: null },
  ],
  unavailable_groups: [{ key: 'activity', label: 'Contact activity', reason: 'No Activities backend.' }],
  date_presets: ['last_30_days'],
  time_zone: 'Africa/Cairo',
}

let dispose: (() => Promise<void>) | undefined

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", { configurable: true, value: () => ({
    matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {},
  }) })
  Object.defineProperty(window, "ResizeObserver", { configurable: true, value: class {
    observe() {} unobserve() {} disconnect() {}
  } })
})

afterEach(async () => {
  await dispose?.()
  dispose = undefined
})

async function renderSidebar(
  language: 'en' | 'ar',
  options: { metadata?: ContactFilterMetadata | null; error?: ServiceError | null } = {}
) {
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => root.render(
    <ContactFilterSidebar
      open
      onOpenChange={() => {}}
      metadata={options.metadata === undefined ? metadata : options.metadata}
      error={options.error ?? null}
      onRetry={() => {}}
      value={null}
      onApply={() => {}}
      onClearAll={() => {}}
      quickFilterCount={0}
      language={language}
      dir={language === 'ar' ? 'rtl' : 'ltr'}
    />
  ))
  return container
}

describe("contacts filter catalog localization", () => {
  it("explains an unavailable field in Arabic instead of printing the group's English sentence", async () => {
    await renderSidebar('ar')

    const text = document.body.textContent ?? ''
    expect(text).toContain('غير متاح')
    expect(text).toContain('الاجتماعات والحجوزات والتسلسلات وتتبع البريد الإلكتروني غير مخزنة بعد.')
    expect(text).not.toContain('No Activities backend.')
  })

  it("keeps the group's own sentence on the English sheet", async () => {
    await renderSidebar('en')

    const text = document.body.textContent ?? ''
    expect(text).toContain('No Activities backend.')
    expect(text).not.toMatch(/[\u0600-\u06FF]/)
  })

  it("words a failed catalog load in Arabic instead of printing the server's sentence", async () => {
    await renderSidebar('ar', {
      metadata: null,
      error: { message: 'Filter metadata rejected by the server', status: 400, code: 'invalid_filter' },
    })

    const text = document.body.textContent ?? ''
    expect(text).toContain('أحد شروط الفلتر غير مدعوم في هذا العرض.')
    expect(text).not.toContain('Filter metadata rejected by the server')
    // The sheet stays open on failure with a way out, exactly as before the wording changed.
    expect([...document.querySelectorAll('button')].some(button => button.textContent?.trim() === 'إعادة المحاولة')).toBe(true)
  })

  it("says a neutral Arabic sentence when the failed load carries no status or code", async () => {
    await renderSidebar('ar', { metadata: null, error: { message: 'Filter metadata could not be loaded.' } })

    const text = document.body.textContent ?? ''
    expect(text).toContain('تعذّر إكمال الطلب. تحقّق من الاتصال ثم أعد المحاولة.')
    expect(text).not.toContain('Filter metadata could not be loaded.')
  })

  it("keeps the server's sentence on the English sheet", async () => {
    await renderSidebar('en', {
      metadata: null,
      error: { message: 'Filter metadata rejected by the server', status: 400, code: 'invalid_filter' },
    })

    expect(document.body.textContent).toContain('Filter metadata rejected by the server')
  })
})
