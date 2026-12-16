import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

/**
 * C5 personal table settings: the hook never writes over settings it could not read, a second tab's
 * newer save is merged with this change instead of being overwritten or failing silently, and quick
 * changes are saved one after another with the version each save returned.
 */
const state = vi.hoisted(() => ({ get: vi.fn(), save: vi.fn() }))
vi.mock("@/lib/api-mode", () => ({ isMockMode: false }))
vi.mock("@/services/table-preferences", () => ({ tablePreferencesService: { get: state.get, save: state.save } }))

import { useTablePreferences } from "./use-table-preferences"
import { thrownServiceError } from "@/lib/service-error"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

type Hook = ReturnType<typeof useTablePreferences>
let dispose: (() => Promise<void>) | undefined
afterEach(async () => {
  await dispose?.(); dispose = undefined
  state.get.mockReset(); state.save.mockReset()
})

async function mount(workspaceId = "ws-1") {
  const box: { current: Hook | null } = { current: null }
  function Probe() { box.current = useTablePreferences("companies", workspaceId); return null }
  const container = document.createElement("div")
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()) }
  await act(async () => { root.render(<Probe />) })
  return box
}

const stored = (settings: Record<string, unknown>, version: string | null) =>
  ({ object_type: "companies", settings, version, updated_at: null })

describe("useTablePreferences", () => {
  it("does not save defaults over settings it could not read", async () => {
    state.get.mockRejectedValue(thrownServiceError("down", 503))
    const hook = await mount()
    expect(hook.current!.ready).toBe(true)
    expect(hook.current!.loadError?.status).toBe(503)
    let saved = true
    await act(async () => { saved = await hook.current!.save({ pagination: 50 }) })
    expect(saved).toBe(false)
    expect(state.save).not.toHaveBeenCalled()
  })

  it("creates the row on the first save, then carries the returned version", async () => {
    state.get.mockResolvedValue(stored({}, null))
    state.save
      .mockImplementationOnce(async (_t: string, settings: Record<string, unknown>) => stored(settings, "v1"))
      .mockImplementationOnce(async (_t: string, settings: Record<string, unknown>) => stored(settings, "v2"))
    const hook = await mount()
    await act(async () => {
      // Two quick changes: the second waits for the first and uses its version.
      void hook.current!.save({ pagination: 50 })
      await hook.current!.save({ row_height: "compact" })
    })
    expect(state.save.mock.calls[0]).toEqual(["companies", { pagination: 50 }, null])
    expect(state.save.mock.calls[1]).toEqual(["companies", { pagination: 50, row_height: "compact" }, "v1"])
    expect(hook.current!.settings).toEqual({ pagination: 50, row_height: "compact" })
  })

  it("puts this change on top of another tab's newer save instead of overwriting it", async () => {
    state.get
      .mockResolvedValueOnce(stored({ pagination: 25 }, "v1"))
      .mockResolvedValueOnce(stored({ pagination: 100, columns: ["select", "name", "phone"] }, "v2"))
    state.save
      .mockRejectedValueOnce(thrownServiceError("The record changed. Reload it before saving.", 412, "version_conflict"))
      .mockImplementationOnce(async (_t: string, settings: Record<string, unknown>) => stored(settings, "v3"))
    const hook = await mount()
    let saved = false
    await act(async () => { saved = await hook.current!.save({ zebra_striping: false }) })
    expect(saved).toBe(true)
    expect(state.save.mock.calls[1]).toEqual(["companies",
      { pagination: 100, columns: ["select", "name", "phone"], zebra_striping: false }, "v2"])
    expect(hook.current!.settings).toEqual({ pagination: 100, columns: ["select", "name", "phone"], zebra_striping: false })
  })

  it("puts the stored settings back when a save is refused", async () => {
    state.get.mockResolvedValue(stored({ pagination: 25 }, "v1"))
    state.save.mockRejectedValue(thrownServiceError("Invalid page size.", 400, "invalid_table_preference"))
    const hook = await mount()
    await act(async () => { await hook.current!.save({ pagination: 33 }) })
    expect(hook.current!.settings).toEqual({ pagination: 25 })
    expect(hook.current!.saveError?.code).toBe("invalid_table_preference")
  })
})
