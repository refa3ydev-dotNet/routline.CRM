import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"
import { PropertyHistoryDialog } from "./PropertyHistoryDialog"

/**
 * The history dialog never reports a failed or unfinished read as "no changes": it shows loading,
 * the failure with Retry, and offers older pages only when the server says they exist.
 */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined
afterEach(async () => { await dispose?.(); dispose = undefined })

async function render(node: React.ReactNode) {
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => { await act(async () => root.unmount()); container.remove() }
  await act(async () => { root.render(node) })
}

const entry = { modified_by_name: "Lina", date_of_change: "2026-12-16T10:00:00Z", changes: "name: Gamma" }
const button = (label: string) => [...document.querySelectorAll("button")].find(b => b.textContent?.trim() === label)
const body = () => document.body.textContent ?? ""

describe("property history dialog", () => {
  it("shows loading instead of the empty state", async () => {
    await render(<PropertyHistoryDialog open onOpenChange={() => {}} logs={[]} entityLabel="company" loading />)
    expect(body()).toContain("Loading history…")
    expect(body()).not.toContain("No changes recorded yet.")
  })

  it("reports a failed first read with Retry, not as no changes", async () => {
    const onRetry = vi.fn()
    await render(<PropertyHistoryDialog open onOpenChange={() => {}} logs={[]} entityLabel="company"
      error="Could not load history" onRetry={onRetry} />)
    expect(body()).toContain("Could not load history")
    expect(body()).not.toContain("No changes recorded yet.")
    await act(async () => { button("Retry")!.click() })
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it("offers older changes only when more exist, and keeps loaded ones when the next page fails", async () => {
    const onLoadMore = vi.fn()
    await render(<PropertyHistoryDialog open onOpenChange={() => {}} logs={[entry]} entityLabel="company"
      hasMore onLoadMore={onLoadMore} />)
    expect(body()).toContain("name: Gamma")
    await act(async () => { button("Load older changes")!.click() })
    expect(onLoadMore).toHaveBeenCalledTimes(1)

    await dispose?.()
    await render(<PropertyHistoryDialog open onOpenChange={() => {}} logs={[entry]} entityLabel="company"
      hasMore={false} onLoadMore={onLoadMore} />)
    expect(button("Load older changes")).toBeUndefined()

    await dispose?.()
    await render(<PropertyHistoryDialog open onOpenChange={() => {}} logs={[entry]} entityLabel="company"
      hasMore error="Could not load history" onRetry={() => {}} onLoadMore={onLoadMore} />)
    expect(body()).toContain("name: Gamma")
    expect(body()).toContain("Could not load history")
    expect(button("Retry")).toBeDefined()
  })

  it("prints the new states in Arabic", async () => {
    await render(<PropertyHistoryDialog open onOpenChange={() => {}} logs={[entry]} entityLabel="company"
      hasMore onLoadMore={() => {}} language="ar" dir="rtl" />)
    expect(body()).toContain("تحميل تغييرات أقدم")
  })
})
