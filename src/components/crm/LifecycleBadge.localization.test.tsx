import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { LifecycleStageOption } from "@/hooks/use-lifecycle-stages"

/**
 * L5 acceptance for the alert presentation of a lifecycle stage: the badge's chrome sentence was
 * hard-coded English next to an Arabic label. These tests render the real badge with a real stage
 * list, so the words on screen are asserted — and the workspace's own stage name must survive.
 */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const { stages } = vi.hoisted(() => ({
  stages: [
    { id: "lead", name: "Lead", color: "#2563eb", order: 1 },
    { id: "partner", name: "شريك استراتيجي", color: "#16a34a", order: 2 },
  ] as LifecycleStageOption[],
}))

vi.mock("@/hooks/use-lifecycle-stages", () => ({
  useLifecycleStages: () => ({ stages, displayStyle: "alert", loading: false, error: null, reload() {} }),
}))

import { LifecycleBadge } from "./LifecycleBadge"

let dispose: (() => Promise<void>) | undefined

afterEach(async () => {
  await dispose?.()
  dispose = undefined
})

async function renderBadge(stageId: string | null, language?: string) {
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => {
    root.render(
      <LifecycleBadge stageId={stageId} objectType="contact" displayStyle="alert" language={language} />
    )
  })
  return container
}

describe("lifecycle badge alert localization", () => {
  it("describes a built-in stage in Arabic while leaving the stage name as the workspace wrote it", async () => {
    const container = await renderBadge("lead", "ar")
    expect(container.textContent).toContain("Lead")
    expect(container.textContent).toContain("عميل محتمل جديد تم تحديده.")
    expect(container.textContent).not.toContain("New potential customer identified.")
  })

  it("frames a workspace stage of its own in the UI language", async () => {
    const container = await renderBadge("partner", "ar")
    // Only the frame is translated; the name belongs to the workspace and is printed unchanged.
    expect(container.textContent).toContain("مرحلة شريك استراتيجي.")
  })

  it("says an unset stage in Arabic without inventing a stage", async () => {
    const container = await renderBadge(null, "ar")
    expect(container.textContent).toContain("لم تُسند مرحلة دورة حياة.")
    expect(container.textContent).not.toContain("No lifecycle stage assigned.")
  })

  it("keeps the English sentences exactly as they were", async () => {
    const lead = await renderBadge("lead", "en")
    expect(lead.textContent).toContain("New potential customer identified.")
    const unset = await renderBadge(null, "en")
    expect(unset.textContent).toContain("No lifecycle stage assigned.")
    expect(unset.textContent).not.toMatch(/[\u0600-\u06FF]/)
  })

  it("stays English for a consumer that passes no language at all", async () => {
    // Deals and Products reuse this badge without the optional prop; nothing about them may change.
    const container = await renderBadge("lead")
    expect(container.textContent).toContain("New potential customer identified.")
    expect(container.textContent).not.toMatch(/[\u0600-\u06FF]/)
  })
})
