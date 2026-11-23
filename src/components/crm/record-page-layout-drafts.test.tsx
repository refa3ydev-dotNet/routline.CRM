import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { RecordPageLayoutSnapshot } from "@/services/record-page-layouts"

/**
 * Regression for the two review findings. These tests mount the real LayoutRailCards adapter with
 * a real input editor and the real hook, so a status that flips to "loading" on a background GET
 * unmounts the input and fails the test — exactly the reported failure mode.
 */
const state = vi.hoisted(() => ({
  workspaceId: "ws-1" as string | null,
  get: vi.fn(),
  realtimeOnChange: null as null | (() => void),
}))

vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ workspaceId: state.workspaceId }) }))
vi.mock("@/hooks/use-realtime-records", () => ({
  useRealtimeRecords: (opts: { onChange: () => void }) => { state.realtimeOnChange = opts.onChange },
}))
vi.mock("@/services/record-page-layouts", () => ({
  recordPageLayoutsService: { get: state.get, save: vi.fn() },
  isRecordPageLayoutAuthFailure: (err: { status?: number } | null | undefined) =>
    err?.status === 401 || err?.status === 403,
}))

import { useRecordPageLayout } from "@/hooks/use-record-page-layout"
import { LayoutRailCards } from "./LayoutDrivenCards"

function snapshot(version = "ver-1", notesEnabled = true): RecordPageLayoutSnapshot {
  return {
    object_type: "contact",
    layout: { regions: [
      { id: "details", cards: [{ id: "about", enabled: true }] },
      { id: "related", cards: [{ id: "notes", enabled: notesEnabled }] },
    ] },
    default_layout: { regions: [
      { id: "details", cards: [{ id: "about", enabled: true }] },
      { id: "related", cards: [{ id: "notes", enabled: true }] },
    ] },
    catalog: [{ id: "notes", label: "Notes", type: "activity", region: "related", locked: false, supported: true, default_enabled: true }],
    version,
    source: version === "ver-1" ? "default" : "custom",
    can_manage: true,
    authorization_revision: 4,
  }
}

let hookRef: ReturnType<typeof useRecordPageLayout> | null = null
function Harness() {
  const layout = useRecordPageLayout("contact")
  React.useEffect(() => { hookRef = layout })
  return (
    <div>
      <span data-testid="version">{layout.version ?? "none"}</span>
      <span data-testid="status">{layout.status}</span>
      <LayoutRailCards
        regions={layout.draft}
        regionId="related"
        cardIds={["notes"]}
        status={layout.status}
        onEditingChange={(dirty) => layout.setRecordDraftDirty("notes-editor", dirty)}
      >
        <input data-testid="note-editor" />
      </LayoutRailCards>
    </div>
  )
}

let root: Root
let host: HTMLDivElement
const testId = (id: string) => host.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement("div")
  document.body.append(host)
  root = createRoot(host)
  hookRef = null
  state.workspaceId = "ws-1"
  state.realtimeOnChange = null
  state.get.mockReset().mockResolvedValue({ data: snapshot(), error: null })
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
})

async function mount() {
  await act(async () => { root.render(<Harness />) })
  await act(async () => {})
}

async function editField(value: string) {
  const input = testId("note-editor") as HTMLInputElement
  expect(input).not.toBeNull()
  await act(async () => {
    input.dispatchEvent(new FocusEvent("focusin", { bubbles: true }))
    input.value = value
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })
  return input
}

describe("record page layout draft protection", () => {
  it("keeps the same focused editor and its value through a background GET and a deferred hide", async () => {
    await mount()
    const original = await editField("unsaved field value")

    let resolveGet: ((value: { data: RecordPageLayoutSnapshot; error: null }) => void) | null = null
    state.get.mockImplementationOnce(() => new Promise((resolve) => { resolveGet = resolve }))
    await act(async () => { state.realtimeOnChange?.() })

    // The GET is in flight. The last validated layout stays mounted: no status flip to "loading".
    expect(testId("status")?.textContent).toBe("loaded")
    expect(testId("note-editor")).toBe(original)
    expect((original as HTMLInputElement).value).toBe("unsaved field value")

    const hidden = snapshot("ver-2", false)
    await act(async () => { resolveGet?.({ data: hidden, error: null }) })
    await act(async () => {})

    expect(testId("note-editor")).toBe(original)
    expect((original as HTMLInputElement).value).toBe("unsaved field value")
    expect(testId("version")?.textContent).toBe("ver-1")
    expect(hookRef?.pendingLayoutUpdate).toBe(true)
  })

  it("reports a failed refresh without discarding the draft or claiming the old layout is new", async () => {
    await mount()
    const original = await editField("still here")
    state.get.mockResolvedValueOnce({ data: null, error: { message: "server", status: 500, code: "server_error" } })
    await act(async () => { state.realtimeOnChange?.() })
    await act(async () => {})

    expect(testId("note-editor")).toBe(original)
    expect((original as HTMLInputElement).value).toBe("still here")
    expect(testId("version")?.textContent).toBe("ver-1")
    expect(hookRef?.refreshError).toBe(true)
    expect(hookRef?.status).toBe("loaded")
  })

  it("clears immediately on 403 and does not lift the block for a late response", async () => {
    await mount()
    let resolveOld: ((value: { data: RecordPageLayoutSnapshot; error: null }) => void) | null = null
    state.get.mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve }))
    state.get.mockResolvedValueOnce({ data: null, error: { message: "forbidden", status: 403, code: "permission_denied" } })

    await act(async () => { state.realtimeOnChange?.() })
    await act(async () => { state.realtimeOnChange?.() })
    await act(async () => {})

    expect(hookRef?.blocked).toBe(true)
    expect(hookRef?.snapshot).toBeNull()
    expect(testId("note-editor")).toBeNull()

    await act(async () => { resolveOld?.({ data: snapshot("late"), error: null }) })
    await act(async () => {})
    expect(hookRef?.blocked).toBe(true)
    expect(testId("version")?.textContent).toBe("none")
  })

  it("Reload succeeds: draft and version are replaced together and the conflict ends", async () => {
    await mount()
    await act(async () => {
      hookRef?.setDraft((regions) => regions.map((region) => region.id !== "related" ? region : {
        ...region, cards: region.cards.map((card) => ({ ...card, enabled: false })),
      }))
    })
    expect(hookRef?.hasChanges).toBe(true)
    await act(async () => { state.realtimeOnChange?.() })
    expect(hookRef?.staleFromRealtime).toBe(true)

    state.get.mockResolvedValueOnce({ data: snapshot("ver-2", true), error: null })
    await act(async () => { hookRef?.applyLatestLayout() })
    await act(async () => {})

    expect(testId("version")?.textContent).toBe("ver-2")
    expect(hookRef?.conflict).toBe(false)
    expect(hookRef?.hasChanges).toBe(false)
    expect(hookRef?.draft[1].cards[0].enabled).toBe(true)
    expect(testId("note-editor")).not.toBeNull()
  })

  it("Reload failure keeps the draft and reports the failure", async () => {
    await mount()
    await act(async () => {
      hookRef?.setDraft((regions) => regions.map((region) => region.id !== "related" ? region : {
        ...region, cards: region.cards.map((card) => ({ ...card, enabled: false })),
      }))
    })
    await act(async () => { state.realtimeOnChange?.() })
    state.get.mockResolvedValueOnce({ data: null, error: { message: "server", status: 500, code: "server_error" } })
    await act(async () => { hookRef?.applyLatestLayout() })
    await act(async () => {})

    expect(testId("version")?.textContent).toBe("ver-1")
    expect(hookRef?.hasChanges).toBe(true)
    expect(hookRef?.draft[1].cards[0].enabled).toBe(false)
    expect(hookRef?.refreshError).toBe(true)
    expect(testId("note-editor")).toBeNull()
  })

  it("a new edit made after Reload started is not overwritten by its response", async () => {
    await mount()
    await act(async () => {
      hookRef?.setDraft((regions) => regions.map((region) => region.id !== "related" ? region : {
        ...region, cards: region.cards.map((card) => ({ ...card, enabled: false })),
      }))
    })
    await act(async () => { state.realtimeOnChange?.() })

    let resolveGet: ((value: { data: RecordPageLayoutSnapshot; error: null }) => void) | null = null
    state.get.mockImplementationOnce(() => new Promise((resolve) => { resolveGet = resolve }))
    await act(async () => { hookRef?.applyLatestLayout() })
    await act(async () => {
      hookRef?.setDraft((regions) => regions.map((region) => region.id !== "details" ? region : {
        ...region, cards: [...region.cards, { id: "overview", enabled: true }],
      }))
    })
    await act(async () => { resolveGet?.({ data: snapshot("ver-2"), error: null }) })
    await act(async () => {})

    expect(testId("version")?.textContent).toBe("ver-1")
    expect(hookRef?.conflict).toBe(true)
    expect(hookRef?.draft[0].cards.some((card) => card.id === "overview")).toBe(true)
  })
})
