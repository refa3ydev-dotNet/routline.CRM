"use client"

import * as React from "react"
import type { DashboardPeriod, PeriodWindow } from "./useDashboardData"
import { resolvePeriodWindow } from "./useDashboardData"

export interface LocalRanges {
  deals: DashboardPeriod | null
  tasks: DashboardPeriod | null
  tickets: DashboardPeriod | null
}

export interface CustomDateRange {
  from: Date | undefined
  to: Date | undefined
}

export interface CustomRanges {
  deals: CustomDateRange | null
  tasks: CustomDateRange | null
  tickets: CustomDateRange | null
}

export interface DateFilterContextValue {
  globalRange: DashboardPeriod
  setGlobalRange: (range: DashboardPeriod) => void
  localRanges: LocalRanges
  setLocalRange: (chart: keyof LocalRanges, range: DashboardPeriod | null) => void
  customRanges: CustomRanges
  setCustomRange: (chart: keyof CustomRanges, range: CustomDateRange | null) => void
  effectiveRanges: {
    deals: DashboardPeriod
    tasks: DashboardPeriod
    tickets: DashboardPeriod
  }
  effectiveWindows: {
    deals: PeriodWindow
    tasks: PeriodWindow
    tickets: PeriodWindow
  }
  globalWindow: PeriodWindow
}

const DateFilterContext = React.createContext<DateFilterContextValue | null>(null)

export function DateFilterProvider({
  children,
  defaultPeriod = "all_time",
}: {
  children: React.ReactNode
  defaultPeriod?: DashboardPeriod
}) {
  const [globalRange, setGlobalRangeState] = React.useState<DashboardPeriod>(defaultPeriod)
  const [localRanges, setLocalRanges] = React.useState<LocalRanges>({
    deals: null,
    tasks: null,
    tickets: null,
  })
  const [customRanges, setCustomRanges] = React.useState<CustomRanges>({
    deals: null,
    tasks: null,
    tickets: null,
  })

  const setGlobalRange = React.useCallback((range: DashboardPeriod) => {
    setGlobalRangeState(range)
    // Reset all local overrides and custom ranges when global changes
    setLocalRanges({ deals: null, tasks: null, tickets: null })
    setCustomRanges({ deals: null, tasks: null, tickets: null })
  }, [])

  const setLocalRange = React.useCallback((chart: keyof LocalRanges, range: DashboardPeriod | null) => {
    setLocalRanges((prev) => ({ ...prev, [chart]: range }))
    if (range !== "custom") {
      setCustomRanges((prev) => ({ ...prev, [chart]: null }))
    }
  }, [])

  const setCustomRange = React.useCallback(
    (chart: keyof CustomRanges, range: CustomDateRange | null) => {
      setCustomRanges((prev) => ({ ...prev, [chart]: range }))
    },
    []
  )

  const globalWindow = React.useMemo(() => resolvePeriodWindow(globalRange), [globalRange])

  const effectiveRanges = React.useMemo(
    () => ({
      deals: localRanges.deals ?? globalRange,
      tasks: localRanges.tasks ?? globalRange,
      tickets: localRanges.tickets ?? globalRange,
    }),
    [globalRange, localRanges]
  )

  const effectiveWindows = React.useMemo(
    () => ({
      deals: resolvePeriodWindow(effectiveRanges.deals, new Date(), customRanges.deals),
      tasks: resolvePeriodWindow(effectiveRanges.tasks, new Date(), customRanges.tasks),
      tickets: resolvePeriodWindow(effectiveRanges.tickets, new Date(), customRanges.tickets),
    }),
    [effectiveRanges, customRanges]
  )

  const value = React.useMemo(
    () => ({
      globalRange,
      setGlobalRange,
      localRanges,
      setLocalRange,
      customRanges,
      setCustomRange,
      effectiveRanges,
      effectiveWindows,
      globalWindow,
    }),
    [globalRange, setGlobalRange, localRanges, setLocalRange, customRanges, setCustomRange, effectiveRanges, effectiveWindows, globalWindow]
  )

  return <DateFilterContext.Provider value={value}>{children}</DateFilterContext.Provider>
}

export function useDateFilter(): DateFilterContextValue {
  const context = React.useContext(DateFilterContext)
  if (!context) {
    throw new Error("useDateFilter must be used within a DateFilterProvider")
  }
  return context
}
