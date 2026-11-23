import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { RecordPageLayoutSnapshot } from "@/services/record-page-layouts"

const state = vi.hoisted(() => ({
  workspaceId: "ws-1" as string | null,
  get: vi.fn(),
  save: vi.fn(),
  realtimeOnChange: null as null | (() => void),
  realtimeEnabled: false,
}))

vi.mock("@/hooks/use-realtime-records", () => ({
  useRealtimeRecords: (opts: { enabled: boolean; onChange: () => void; resources: string[] }) => {
    state.realtimeEnabled = opts.enabled
    state.realtimeOnChange = opts.onChange
  },
}))

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: state.workspaceId }),
}))

vi.mock("@/services/record-page-layouts", () => ({
  recordPageLayoutsService: { get: state.get, save: state.save },
  isRecordPageLayoutAuthFailure: (err: { status?: number; code?: string } | null | undefined) =>
    err?.status === 401 || err?.status === 403,
}))

import { useRecordPageLayout } from "./use-record-page-layout"

function snapshot(version: string | null = "ver-1"): RecordPageLayoutSnapshot {
  return {
    object_type: "contact",
    layout: {
      regions: [
        { id: "details", cards: [{ id: "about", enabled: true }, { id: "keyinfo", enabled: true }] },
        { id: "related", cards: [{ id: "notes", enabled: true }, { id: "deals", enabled: false }] },
      ],
    },
    default_layout: {
      regions: [
        { id: "details", cards: [{ id: "about", enabled: true }, { id: "keyinfo", enabled: true }] },
        { id: "related", cards: [{ id: "notes", enabled: true }, { id: "deals", enabled: true }] },
      ],
    },
    catalog: [
      { id: "about", label: "About", type: "property", region: "details", locked: true, supported: true, default_enabled: true },
      { id: "keyinfo", label: "Key information", type: "property", region: "details", locked: false, supported: true, default_enabled: true },
      { id: "notes", label: "Notes", type: "activity", region: "related", locked: false, supported: true, default_enabled: true },
      { id: "deals", label: "Deals", type: "association", region: "related", locked: false, supported: true, default_enabled: true },
    ],
    version,
    source: version ? "custom" : "default",
    can_manage: true,
    authorization_revision: 7,
  }
}

let hookRef: ReturnType<typeof useRecordPageLayout> | null = null
function Harness({ tick = 0 }: { tick?: number }) {
  const layout = useRecordPageLayout("contact")
  React.useEffect(() => { hookRef = layout })
  return <span data-tick={tick} />
}

let root: Root
let host: HTMLDivElement

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement("div")
  document.body.append(host)
  root = createRoot(host)
  hookRef = null
  state.workspaceId = "ws-1"
  state.realtimeOnChange = null
  state.realtimeEnabled = false
  vi.clearAllMocks()
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
})

describe("useRecordPageLayout", () => {
  it("loads a draft, tracks order and enabled changes, and resets to the server default without losing the version", async () => {
    state.get.mockResolvedValue({ data: snapshot(), error: null })
    await act(async () => { root.render(<Harness />) })
    await act(async () => {})

    expect(hookRef?.version).toBe("ver-1")
    expect(hookRef?.hasChanges).toBe(false)
    expect(hookRef?.draft[1].cards[1]).toEqual({ id: "deals", enabled: false })

    await act(async () => {
      hookRef?.setDraft((prev) => prev.map((region) => region.id !== "related" ? region : {
        ...region,
        cards: [region.cards[1], region.cards[0]],
      }))
    })
    expect(hookRef?.hasChanges).toBe(true)

    // Reset restores default_layout, which differs from the saved layout: the draft is dirty and
    // needs an explicit Save. It never claims the default was saved.
    await act(async () => { hookRef?.reset() })
    expect(hookRef?.hasChanges).toBe(true)
    expect(hookRef?.version).toBe("ver-1")
    expect(hookRef?.draft[1].cards[0].id).toBe("notes")
    expect(hookRef?.draft[1].cards[1].enabled).toBe(true)
  })

  it("sends the read version and adopts the returned version; a 409 keeps the draft and flags conflict", async () => {
    const initial = snapshot()
    const saved = snapshot("ver-2")
    state.get.mockResolvedValue({ data: initial, error: null })
    state.save.mockResolvedValueOnce({ data: saved, error: null })
    await act(async () => { root.render(<Harness />) })
    await act(async () => {})

    await act(async () => {
      hookRef?.setDraft((prev) => prev.map((region) => region.id !== "related" ? region : {
        ...region,
        cards: region.cards.map((card) => card.id === "deals" ? { ...card, enabled: true } : card),
      }))
    })
    await act(async () => { await hookRef?.save() })

    expect(state.save).toHaveBeenCalledWith({
      object_type: "contact",
      layout: { regions: initial.default_layout.regions },
      version: "ver-1",
    })
    expect(hookRef?.version).toBe("ver-2")
    expect(hookRef?.hasChanges).toBe(false)

    await act(async () => {
      hookRef?.setDraft((prev) => prev.map((region) => region.id !== "related" ? region : {
        ...region,
        cards: region.cards.map((card) => card.id === "notes" ? { ...card, enabled: false } : card),
      }))
    })
    state.save.mockResolvedValueOnce({
      data: null,
      error: { message: "changed", status: 409, code: "record_page_layout_conflict" },
    })
    await act(async () => { await hookRef?.save() })
    expect(hookRef?.conflict).toBe(true)
    expect(hookRef?.draft[1].cards[0].enabled).toBe(false)
    expect(hookRef?.version).toBe("ver-2")
  })

  it("clears protected state on 403 and refuses to save until a newer authorized read succeeds", async () => {
    state.get.mockResolvedValueOnce({ data: snapshot(), error: null })
    await act(async () => { root.render(<Harness />) })
    await act(async () => {})
    expect(hookRef?.canManage).toBe(true)

    state.save.mockResolvedValueOnce({
      data: null,
      error: { message: "forbidden", status: 403, code: "permission_denied" },
    })
    await act(async () => { await hookRef?.save() })
    expect(hookRef?.blocked).toBe(true)
    expect(hookRef?.snapshot).toBeNull()
    expect(hookRef?.canManage).toBe(false)

    const saveCalls = state.save.mock.calls.length
    await act(async () => { await hookRef?.save() })
    expect(state.save.mock.calls.length).toBe(saveCalls)
  })

  it("reloads on a clean realtime invalidation but keeps a dirty draft and surfaces the conflict", async () => {
    state.get.mockResolvedValue({ data: snapshot(), error: null })
    await act(async () => { root.render(<Harness />) })
    await act(async () => {})
    expect(state.realtimeEnabled).toBe(true)

    // Clean view: one extra GET, no draft loss.
    const before = state.get.mock.calls.length
    await act(async () => { state.realtimeOnChange?.() })
    await act(async () => {})
    expect(state.get.mock.calls.length).toBe(before + 1)
    expect(hookRef?.staleFromRealtime).toBe(false)

    // Dirty view: keep edits, flag the conflict, do not silently overwrite.
    await act(async () => {
      hookRef?.setDraft((prev) => prev.map((region) => region.id !== "related" ? region : {
        ...region,
        cards: region.cards.map((card) => card.id === "deals" ? { ...card, enabled: true } : card),
      }))
    })
    const beforeDirty = state.get.mock.calls.length
    await act(async () => { state.realtimeOnChange?.() })
    expect(state.get.mock.calls.length).toBe(beforeDirty)
    expect(hookRef?.staleFromRealtime).toBe(true)
    expect(hookRef?.draft[1].cards[1].enabled).toBe(true)

    await act(async () => { hookRef?.applyLatestLayout() })
    await act(async () => {})
    expect(hookRef?.staleFromRealtime).toBe(false)
  })

  it("defers an incoming layout while a record field is being edited, then applies it on blur", async () => {
    state.get.mockResolvedValueOnce({ data: snapshot(), error: null })
    const incoming = snapshot("ver-2")
    incoming.layout.regions[1].cards[0] = { id: "notes", enabled: false }
    state.get.mockResolvedValueOnce({ data: incoming, error: null })

    await act(async () => { root.render(<Harness />) })
    await act(async () => {})
    expect(hookRef?.draft[1].cards[0].enabled).toBe(true)
    expect(hookRef?.status).toBe("loaded")

    // A field inside the Notes card holds unsaved input.
    await act(async () => { hookRef?.setRecordDraftDirty("notes-field", true) })
    await act(async () => { state.realtimeOnChange?.() })
    await act(async () => {})

    // The layout was fetched but not applied: the card and its value stay mounted, the version stays
    // the one the draft was validated against, and the user is notified.
    expect(hookRef?.version).toBe("ver-1")
    expect(hookRef?.draft[1].cards[0].enabled).toBe(true)
    expect(hookRef?.pendingLayoutUpdate).toBe(true)
    expect(hookRef?.canManage).toBe(true)
    expect(typeof hookRef?.save).toBe("function")

    // Editing ends: the deferred layout is applied without another GET.
    const reads = state.get.mock.calls.length
    await act(async () => { hookRef?.setRecordDraftDirty("notes-field", false) })
    await act(async () => {})
    expect(state.get.mock.calls.length).toBe(reads)
    expect(hookRef?.version).toBe("ver-2")
    expect(hookRef?.draft[1].cards[0].enabled).toBe(false)
    expect(hookRef?.pendingLayoutUpdate).toBe(false)
  })

  it("keeps a layout draft edited during an in-flight GET and never pairs it with the new version", async () => {
    state.get.mockResolvedValueOnce({ data: snapshot(), error: null })
    let resolveGet: ((value: { data: RecordPageLayoutSnapshot; error: null }) => void) | null = null
    state.get.mockImplementationOnce(() => new Promise((resolve) => { resolveGet = resolve }))

    await act(async () => { root.render(<Harness />) })
    await act(async () => {})
    await act(async () => { hookRef?.retry() })
    await act(async () => {
      hookRef?.setDraft((prev) => prev.map((region) => region.id !== "related" ? region : {
        ...region,
        cards: region.cards.map((card) => card.id === "deals" ? { ...card, enabled: true } : card),
      }))
    })
    const newer = snapshot("ver-2")
    await act(async () => { resolveGet?.({ data: newer, error: null }) })
    await act(async () => {})

    expect(hookRef?.conflict).toBe(true)
    expect(hookRef?.version).toBe("ver-1")
    expect(hookRef?.draft[1].cards[1].enabled).toBe(true)

    state.save.mockResolvedValueOnce({ data: snapshot("ver-9"), error: null })
    await act(async () => { await hookRef?.save() })
    expect(state.save).toHaveBeenCalledWith(expect.objectContaining({ version: "ver-1" }))
  })

  it("keeps a layout hidden after 403 and does not let a later 500 or stale response lift the block", async () => {
    state.get.mockResolvedValueOnce({ data: snapshot(), error: null })
    state.get.mockResolvedValueOnce({ data: null, error: { message: "forbidden", status: 403, code: "permission_denied" } })
    state.get.mockResolvedValueOnce({ data: null, error: { message: "server", status: 500, code: "server_error" } })
    state.get.mockResolvedValueOnce({ data: snapshot("ver-3"), error: null })

    await act(async () => { root.render(<Harness />) })
    await act(async () => {})
    expect(hookRef?.status).toBe("loaded")
    expect(hookRef?.draft[1].cards[1].enabled).toBe(false)

    await act(async () => { hookRef?.retry() })
    await act(async () => {})
    expect(hookRef?.status).toBe("blocked")
    expect(hookRef?.snapshot).toBeNull()
    expect(hookRef?.draft).toEqual([])

    await act(async () => { hookRef?.retry() })
    await act(async () => {})
    expect(hookRef?.blocked).toBe(true)
    expect(hookRef?.status).toBe("blocked")
    expect(hookRef?.snapshot).toBeNull()

    await act(async () => { hookRef?.retry() })
    await act(async () => {})
    expect(hookRef?.status).toBe("loaded")
    expect(hookRef?.version).toBe("ver-3")
    expect(hookRef?.blocked).toBe(false)
  })

  it("ignores a late response from a previous workspace", async () => {
    let resolveOld: ((value: { data: RecordPageLayoutSnapshot; error: null }) => void) | null = null
    state.get.mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve }))
    state.get.mockResolvedValueOnce({ data: snapshot("ver-from-ws-2"), error: null })

    await act(async () => { root.render(<Harness />) })
    await act(async () => {
      state.workspaceId = "ws-2"
      root.render(<Harness tick={1} />)
    })
    await act(async () => {})
    expect(hookRef?.version).toBe("ver-from-ws-2")

    await act(async () => { resolveOld?.({ data: snapshot("ver-from-ws-1"), error: null }) })
    await act(async () => {})
    expect(hookRef?.version).toBe("ver-from-ws-2")
  })
})
