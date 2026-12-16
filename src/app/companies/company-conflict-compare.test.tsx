import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

/**
 * C3 conflict comparison: a refused company save opens a dialog with the unsaved value beside the
 * value stored now and who changed it. Only the service is stubbed; nothing is written from here.
 */
const state = vi.hoisted(() => ({ getById: vi.fn(), history: vi.fn(), update: vi.fn() }))
vi.mock("@/services/companies", () => ({
  companiesService: { getById: state.getById, history: state.history, update: state.update },
}))

import {
  CompanyConflictCompareHost,
  canCompareCompany,
  companyCompareTarget,
  openCompanyCompare,
} from "./company-conflict-compare"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined
afterEach(async () => {
  await dispose?.()
  dispose = undefined
  state.getById.mockReset(); state.history.mockReset(); state.update.mockReset()
})

async function mount(language: "en" | "ar" = "en") {
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => { root.render(<CompanyConflictCompareHost language={language} dir={language === "ar" ? "rtl" : "ltr"} />) })
}

const entry = (id: string, key: string, label: string, to: string, by: string) => ({
  id, property_key: key, property_label: label, changed_to: to, changed_to_display: to,
  changed_at: "2026-12-16T06:00:00Z", changed_by: by,
})

describe("company conflict comparison", () => {
  it("shows the unsaved value beside the saved one and who saved it, and Reload hands back to the editor", async () => {
    expect(canCompareCompany()).toBe(false)
    await mount()
    expect(canCompareCompany()).toBe(true)
    state.getById.mockResolvedValue({ data: { id: "c1", industry: "Retail", custom_fields: {} }, error: null })
    state.history.mockResolvedValue({ data: { entries: [
      entry("save-2", "phone", "Phone", "+20 1", "Mona"),
      entry("save-2", "size", "Size", "50", "Mona"),
      entry("save-1", "industry", "Industry", "Retail", "Karim"),
    ] }, error: null })
    const onReload = vi.fn()
    await act(async () => {
      openCompanyCompare({ companyId: "c1", workspaceId: "ws-1", field: "industry", label: "Industry", draft: "Energy", onReload })
    })
    const compare = document.querySelector('[data-testid="company-conflict-compare"]')!
    expect(compare.textContent).toContain("Energy")
    expect(compare.textContent).toContain("Retail")
    expect(compare.textContent).toContain("Changed by Karim")
    // The newer save did not touch this field: the dialog says which fields it did change.
    expect(document.querySelector('[data-testid="company-conflict-newest"]')!.textContent).toContain("Phone, Size")
    expect(state.history).toHaveBeenCalledWith("c1", expect.objectContaining({ limit: 20 }))

    const reload = [...document.querySelectorAll("button")].find(button => button.textContent === "Reload")!
    await act(async () => { reload.click() })
    expect(onReload).toHaveBeenCalledTimes(1)
    expect(document.querySelector('[data-testid="company-conflict-compare"]')).toBeNull()
    expect(state.update).not.toHaveBeenCalled()
  })

  it("reads a custom field inside custom_fields, in Arabic", async () => {
    await mount("ar")
    state.getById.mockResolvedValue({ data: { id: "c1", custom_fields: { tier: "Gold" } }, error: null })
    state.history.mockResolvedValue({ data: { entries: [
      entry("save-3", "custom_fields", "Custom fields", JSON.stringify({ tier: "Gold" }), "Mona"),
    ] }, error: null })
    await act(async () => {
      openCompanyCompare({ companyId: "c1", workspaceId: "ws-1", field: "tier", label: "Tier", draft: "Silver", onReload: () => {} })
    })
    const compare = document.querySelector('[data-testid="company-conflict-compare"]')!
    expect(compare.textContent).toContain("Silver")
    expect(compare.textContent).toContain("Gold")
    expect(compare.textContent).toContain("غيّرها Mona")
    expect(document.body.textContent).toContain("مقارنة بالقيمة المحفوظة")
    expect(document.querySelector('[data-testid="company-conflict-newest"]')).toBeNull()
  })

  it("names the one custom field a whole custom_fields patch changed", () => {
    expect(companyCompareTarget({ custom_fields: { tier: "Silver", region: "North" } }, { custom_fields: { tier: "Gold", region: "North" } }))
      .toEqual({ field: "tier", draft: "Silver" })
    expect(companyCompareTarget({ industry: "Energy" })).toEqual({ field: "industry", draft: "Energy" })
    expect(companyCompareTarget({})).toBeNull()
  })
})
