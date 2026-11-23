import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { expect, it, vi } from "vitest"
import { DocumentListCard } from "@/components/crm/detail/RelatedListCards"

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

it("shows the document failure and the retry action to the reader", async () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  const retry = vi.fn()
  try {
    await act(async () =>
      root.render(
        <DocumentListCard
          documents={[]}
          error="Document service unavailable"
          onRetry={retry}
        />
      )
    )
    expect(container.textContent).toContain("Document service unavailable")
    const button = [...container.querySelectorAll("button")].find((btn) =>
      btn.textContent?.includes("Retry")
    )!
    expect(button).toBeTruthy()
    await act(async () => button.click())
    expect(retry).toHaveBeenCalledOnce()
  } finally {
    await act(async () => root.unmount())
    container.remove()
  }
})
