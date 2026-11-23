import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { makeFormLayoutSnapshot } from "@/test/form-layout-test-fixtures"
import type { FormLayoutSnapshot } from "@/services/form-layouts"

const state = vi.hoisted(() => ({
  workspaceId: "ws-1" as string | null,
  get: vi.fn(),
  save: vi.fn(),
  realtimeOnChange: null as null | (() => void),
  realtimeEnabled: false,
}))

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: state.workspaceId }),
}))

vi.mock("@/hooks/use-realtime-records", () => ({
  useRealtimeRecords: (opts: { enabled: boolean; onChange: () => void }) => {
    state.realtimeEnabled = opts.enabled
    state.realtimeOnChange = opts.onChange
  },
}))

vi.mock("@/services/form-layouts", () => ({
  formLayoutsService: {
    get: state.get,
    save: state.save,
  },
  isFormLayoutAuthFailure: (err: { status?: number } | null | undefined) =>
    err?.status === 401 || err?.status === 403,
}))

import { useFormLayout } from "./use-form-layout"

let hookRef: ReturnType<typeof useFormLayout> | null = null
function Harness({ preserve }: { preserve?: boolean }) {
  const layout = useFormLayout("contact", undefined, { preserveDraftOnRealtime: preserve })
  React.useEffect(() => {
    hookRef = layout
  })
  return null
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

describe("useFormLayout", () => {
  it("tracks dirty changes by id and required, resets cleanly without losing version, and ignores realtime overwrites while dirty", async () => {
    const snap = makeFormLayoutSnapshot("contact", { version: "ver-1", source: "saved" })
    state.get.mockResolvedValue({ data: snap, error: null })

    await act(async () => {
      root.render(<Harness />)
    })
    await act(async () => {})

    expect(hookRef?.version).toBe("ver-1")
    expect(hookRef?.hasChanges).toBe(false)
    expect(state.realtimeEnabled).toBe(true)

    // Modify draft field required toggle -> hasChanges becomes true
    await act(async () => {
      hookRef?.updateFormField((prev) =>
        prev.map((f) => (f.id === "email" ? { ...f, required: true } : f))
      )
    })
    expect(hookRef?.hasChanges).toBe(true)

    // Realtime signal while dirty must mark staleFromRealtime WITHOUT auto-reloading & wiping edits
    const callsBeforeRealtime = state.get.mock.calls.length
    await act(async () => {
      state.realtimeOnChange?.()
    })
    expect(hookRef?.staleFromRealtime).toBe(true)
    expect(state.get.mock.calls.length).toBe(callsBeforeRealtime)
    expect(hookRef?.formFields.find((f) => f.id === "email")?.required).toBe(true)

    // Reset reverts draft without calling get or save and preserves version
    await act(async () => {
      hookRef?.reset()
    })
    expect(hookRef?.hasChanges).toBe(false)
    expect(hookRef?.version).toBe("ver-1")
    expect(hookRef?.formFields.find((f) => f.id === "email")?.required).toBe(false)
  })

  it("clears snapshot and disables realtime on 403, and aborts stale requests on workspace switch", async () => {
    let resolveSlow: ((v: { data: FormLayoutSnapshot | null; error: null }) => void) | null = null
    state.get.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSlow = resolve
        })
    )

    await act(async () => {
      root.render(<Harness />)
    })

    // Switch workspace before ws-1 resolves -> ws-2 loads cleanly; late ws-1 response is ignored
    const ws2Snap = makeFormLayoutSnapshot("contact", { version: "ws2-ver", source: "saved" })
    state.workspaceId = "ws-2"
    state.get.mockResolvedValueOnce({ data: ws2Snap, error: null })
    await act(async () => {
      root.render(<Harness />)
    })
    await act(async () => {})

    await act(async () => {
      resolveSlow?.({ data: makeFormLayoutSnapshot("contact", { version: "stale-ws1" }), error: null })
    })
    expect(hookRef?.version).toBe("ws2-ver")

    // Now simulate 403 retry -> clears saved snapshot and disables realtime
    state.get.mockResolvedValueOnce({ data: null, error: { message: "Forbidden", status: 403 } })
    await act(async () => {
      hookRef?.retry()
    })
    await act(async () => {})

    expect(hookRef?.loadError?.status).toBe(403)
    expect(hookRef?.formFields).toEqual([])
    expect(state.realtimeEnabled).toBe(false)
  })

  it("marks conflict on 409 and protects open create forms via preserveDraftOnRealtime", async () => {
    const snap = makeFormLayoutSnapshot("contact", { version: "v1", source: "saved" })
    state.get.mockResolvedValue({ data: snap, error: null })
    state.save.mockResolvedValueOnce({
      data: null,
      error: { message: "Conflict", status: 409, code: "form_layout_conflict" },
    })

    await act(async () => {
      root.render(<Harness preserve />)
    })
    await act(async () => {})

    // Even when untouched, preserveDraftOnRealtime prevents silent reload
    const callsBefore = state.get.mock.calls.length
    await act(async () => {
      state.realtimeOnChange?.()
    })
    expect(hookRef?.layoutChanged).toBe(true)
    expect(state.get.mock.calls.length).toBe(callsBefore)

    // Save 409 sets conflict and preserves draft
    await act(async () => {
      hookRef?.updateFormField((prev) =>
        prev.map((f) => (f.id === "email" ? { ...f, required: true } : f))
      )
    })
    let ok = true
    await act(async () => {
      ok = (await hookRef?.save()) ?? true
    })
    expect(ok).toBe(false)
    expect(hookRef?.conflict).toBe(true)
    expect(hookRef?.formFields.find((f) => f.id === "email")?.required).toBe(true)
  })
})
