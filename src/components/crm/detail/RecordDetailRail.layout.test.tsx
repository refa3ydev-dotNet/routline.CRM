import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { RecordPageLayoutLoadStatus } from "@/hooks/use-record-page-layout"
import type { RecordPageLayoutRegion } from "@/services/record-page-layouts"

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock("@/hooks/use-record-fields", () => ({
  useRecordFields: () => ({
    summaryFields: [{ key: "s1", label: "SummaryField", type: "text", editable: true }],
    detailGroups: [{ title: "PipelineGroup", fields: [{ key: "p1", label: "PipelineField", type: "text", editable: true }] }],
    ready: true,
  }),
}))
vi.mock("@/components/crm/detail/RecordFieldEditor", () => ({
  RecordFieldEditor: ({ field }: { field: { label: string } }) => <span>{field.label}</span>,
}))
vi.mock("@/components/crm/detail/RecordOverviewCard", () => ({
  RecordOverviewCard: () => <div>OverviewBlock</div>,
}))

import { RecordDetailRail } from "./RecordDetailRail"

let dispose: (() => Promise<void>) | undefined

afterEach(async () => {
  await dispose?.()
  dispose = undefined
})

async function render(options: {
  status?: RecordPageLayoutLoadStatus
  regions?: RecordPageLayoutRegion[]
  onRetry?: () => void
}) {
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => {
    root.render(
      <RecordDetailRail
        objectType="deal"
        record={{}}
        ownerName="Owner"
        ownerOptions={[]}
        onUpdate={async () => {}}
        settingsHref="/deals/settings/record-fields"
        relatedCount={0}
        segments={[{ key: "notes", label: "Notes", count: 1, color: "red" }]}
        layoutStatus={options.status}
        layoutRegions={options.regions}
        onLayoutRetry={options.onRetry}
      >
        <span>RelatedChild</span>
      </RecordDetailRail>
    )
  })
  return container
}

async function openDetails(container: HTMLElement) {
  const toggle = [...container.querySelectorAll("button[aria-expanded]")]
    .find((node) => node.textContent?.includes("Details"))
  if (!toggle) throw new Error("Details section header not found")
  await act(async () => { toggle.dispatchEvent(new MouseEvent("click", { bubbles: true })) })
}

describe("RecordDetailRail server layout", () => {
  it("renders the saved pipeline card as Details, in the stored order", async () => {
    const container = await render({
      status: "loaded",
      regions: [{ id: "details", cards: [
        { id: "pipeline", enabled: true },
        { id: "about", enabled: true },
        { id: "overview", enabled: false },
      ] }],
    })
    await openDetails(container)
    const labels = [...container.querySelectorAll("span")].map((node) => node.textContent)
    const pipelineIndex = labels.indexOf("PipelineField")
    const summaryIndex = labels.indexOf("SummaryField")
    expect(pipelineIndex).toBeGreaterThanOrEqual(0)
    expect(summaryIndex).toBeGreaterThanOrEqual(0)
    expect(pipelineIndex).toBeLessThan(summaryIndex)
    expect(container.textContent).not.toContain("OverviewBlock")
  })

  it("hides the deal Details card when the saved pipeline card is disabled", async () => {
    const container = await render({
      status: "loaded",
      regions: [{ id: "details", cards: [
        { id: "pipeline", enabled: false },
        { id: "about", enabled: true },
      ] }],
    })
    expect(container.textContent).not.toContain("PipelineField")
    expect([...container.querySelectorAll("button[aria-expanded]")]
      .some((node) => node.textContent?.includes("Details"))).toBe(false)
    expect(container.textContent).toContain("SummaryField")
  })

  it("keeps the historical all-visible behavior for a legacy consumer without a layout status", async () => {
    const container = await render({})
    await openDetails(container)
    expect(container.textContent).toContain("PipelineField")
    expect(container.textContent).toContain("SummaryField")
  })

  it("does not bring a hidden card back after the layout is blocked and cleared", async () => {
    const container = document.createElement("div")
    document.body.append(container)
    const root = createRoot(container)
    dispose = async () => { await act(async () => root.unmount()); container.remove() }
    const rail = (status: RecordPageLayoutLoadStatus, regions: RecordPageLayoutRegion[]) => (
      <RecordDetailRail
        objectType="deal"
        record={{}}
        ownerName="Owner"
        ownerOptions={[]}
        onUpdate={async () => {}}
        settingsHref="/deals/settings/record-fields"
        relatedCount={0}
        layoutStatus={status}
        layoutRegions={regions}
      >
        <span>RelatedChild</span>
      </RecordDetailRail>
    )
    const hiddenPipeline: RecordPageLayoutRegion[] = [{ id: "details", cards: [
      { id: "pipeline", enabled: false }, { id: "about", enabled: true },
    ] }]
    await act(async () => { root.render(rail("loaded", hiddenPipeline)) })
    expect(container.textContent).toContain("SummaryField")
    expect(container.textContent).not.toContain("PipelineField")

    // A 403 clears the hook's snapshot and draft; the rail must not fall back to all-visible.
    await act(async () => { root.render(rail("blocked", [])) })
    expect(container.textContent).not.toContain("PipelineField")
    expect(container.textContent).not.toContain("SummaryField")
    expect(container.textContent).toContain("Access to this record page layout was denied.")
  })

  it("mounts no card while loading, after an error, or when blocked, and wires Retry", async () => {
    const retry = vi.fn()
    for (const status of ["loading", "error", "blocked"] as const) {
      const container = await render({
        status,
        regions: [{ id: "details", cards: [{ id: "pipeline", enabled: true }, { id: "about", enabled: true }] }],
        onRetry: retry,
      })
      expect(container.textContent).not.toContain("PipelineField")
      expect(container.textContent).not.toContain("SummaryField")
      expect(container.textContent).not.toContain("RelatedChild")
      expect(container.textContent).toContain("record page layout")
      if (status !== "loading") {
        const button = [...container.querySelectorAll("button")].find((node) => node.textContent === "Retry")
        expect(button).toBeTruthy()
        await act(async () => { button!.dispatchEvent(new MouseEvent("click", { bubbles: true })) })
      }
      await dispose?.()
      dispose = undefined
    }
    expect(retry).toHaveBeenCalledTimes(2)
  })
})
