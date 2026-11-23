import { beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }))

vi.mock("@/lib/api", () => ({ api: { get: state.get, put: state.put } }))

import { recordPageLayoutsService, isRecordPageLayoutAuthFailure } from "./record-page-layouts"

const envelope = {
  object_type: "contact",
  layout: { regions: [{ id: "related", cards: [{ id: "deals", enabled: false }] }] },
  default_layout: { regions: [{ id: "related", cards: [{ id: "deals", enabled: true }] }] },
  catalog: [{ id: "deals", label: "Deals", type: "association", region: "related", locked: false, supported: true, default_enabled: true }],
  version: null,
  source: "default",
  can_manage: false,
  authorization_revision: 4,
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe("recordPageLayoutsService", () => {
  it("unwraps one envelope and normalizes both layouts", async () => {
    state.get.mockResolvedValue({ data: { data: envelope }, error: null, status: 200 })
    const result = await recordPageLayoutsService.get("contact", { signal: new AbortController().signal })

    expect(result.error).toBeNull()
    expect(result.data?.object_type).toBe("contact")
    expect(result.data?.layout.regions[0].cards[0]).toEqual({ id: "deals", enabled: false })
    expect(result.data?.default_layout.regions[0].cards[0].enabled).toBe(true)
    expect(state.get).toHaveBeenCalledWith(
      "/settings/record-page-layouts",
      { object_type: "contact" },
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    )
  })

  it("carries status and code from a failed read", async () => {
    state.get.mockResolvedValue({ data: null, error: "Forbidden", status: 403, code: "permission_denied" })
    const result = await recordPageLayoutsService.get("contact")
    expect(result.data).toBeNull()
    expect(result.error).toEqual({ message: "Forbidden", status: 403, code: "permission_denied" })
    expect(isRecordPageLayoutAuthFailure(result.error)).toBe(true)
  })

  it("always sends the version member, including an explicit null on the first save", async () => {
    state.put.mockResolvedValue({ data: { data: envelope }, error: null, status: 200 })
    const layout = envelope.layout
    await recordPageLayoutsService.save({ object_type: "contact", layout, version: null })
    expect(state.put).toHaveBeenCalledWith("/settings/record-page-layouts", {
      object_type: "contact",
      layout,
      version: null,
    })

    await recordPageLayoutsService.save({ object_type: "contact", layout, version: "ver-9" })
    expect(state.put.mock.calls[1][1].version).toBe("ver-9")
  })

  it("returns a service error when the save fails", async () => {
    state.put.mockResolvedValue({
      data: null,
      error: "changed",
      status: 409,
      code: "record_page_layout_conflict",
    })
    const result = await recordPageLayoutsService.save({ object_type: "contact", layout: envelope.layout, version: "stale" })
    expect(result.data).toBeNull()
    expect(result.error?.code).toBe("record_page_layout_conflict")
    expect(result.error?.status).toBe(409)
  })
})
