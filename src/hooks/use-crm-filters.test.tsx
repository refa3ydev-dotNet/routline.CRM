import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it } from "vitest"
import { useCrmFilters } from "./use-crm-filters"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let dispose: (() => Promise<void>) | undefined

afterEach(async () => {
  await dispose?.()
  dispose = undefined
})

function mountHook() {
  let current: ReturnType<typeof useCrmFilters> | undefined
  function Harness() {
    current = useCrmFilters(["createDate"])
    return null
  }
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  dispose = async () => {
    await act(async () => root.unmount())
    container.remove()
  }
  act(() => {
    root.render(<Harness />)
  })
  return {
    get state() {
      return current!
    },
  }
}

describe("useCrmFilters custom date ranges", () => {
  it("stores from/to bounds, switches dateRanges to custom, and clears bounds when reset", () => {
    const hook = mountHook()
    expect(hook.state.activeFilterCount).toBe(0)

    act(() => hook.state.updateCustomDateRange("createDate", "from", "2026-05-01"))
    expect(hook.state.filters.dateRanges.createDate).toBe("custom")
    expect(hook.state.filters.customDateRanges?.createDate).toEqual({ from: "2026-05-01" })
    expect(hook.state.activeFilterCount).toBe(1)

    act(() => hook.state.updateCustomDateRange("createDate", "to", "2026-05-10"))
    expect(hook.state.filters.customDateRanges?.createDate).toEqual({ from: "2026-05-01", to: "2026-05-10" })
    expect(hook.state.activeFilterCount).toBe(1)

    act(() => hook.state.updateDateRange("createDate", "this_week"))
    expect(hook.state.filters.dateRanges.createDate).toBe("this_week")
    expect(hook.state.filters.customDateRanges?.createDate).toBeUndefined()
    expect(hook.state.activeFilterCount).toBe(1)

    act(() => hook.state.updateDateRange("createDate", "all"))
    expect(hook.state.activeFilterCount).toBe(0)
  })

  it("counts an empty custom date range with initialized bounds as inactive until a date is chosen", () => {
    const hook = mountHook()
    act(() => hook.state.updateCustomDateRange("createDate", "from", ""))
    expect(hook.state.filters.dateRanges.createDate).toBe("custom")
    expect(hook.state.activeFilterCount).toBe(0)
  })
})
