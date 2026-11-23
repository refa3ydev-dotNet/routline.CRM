"use client"

import * as React from "react"
import type { RecordPageLayoutLoadStatus } from "@/hooks/use-record-page-layout"
import type { RecordPageLayoutRegion } from "@/services/record-page-layouts"

/**
 * Tracks focus inside one card region and reports whether a record editor currently holds unsaved
 * input. The hook uses this to defer a committed layout change instead of unmounting the card.
 */
export function useCardEditGuard(onEditingChange?: (dirty: boolean) => void) {
  const focused = React.useRef(new Set<EventTarget>())
  const offTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const report = React.useCallback((dirty: boolean) => onEditingChange?.(dirty), [onEditingChange])

  const isEditable = (target: EventTarget | null): boolean => {
    const element = target as HTMLElement | null
    if (!element) return false
    return element.isContentEditable ||
      element.tagName === "INPUT" || element.tagName === "TEXTAREA" || element.tagName === "SELECT"
  }
  const clearTimer = () => {
    if (offTimer.current !== null) clearTimeout(offTimer.current)
    offTimer.current = null
  }
  React.useEffect(() => () => clearTimer(), [])

  return {
    onFocusCapture: (event: React.FocusEvent<HTMLElement>) => {
      clearTimer()
      if (!isEditable(event.target)) return
      focused.current.add(event.target)
      if (focused.current.size === 1) report(true)
    },
    onBlurCapture: (event: React.FocusEvent<HTMLElement>) => {
      if (!isEditable(event.target)) return
      focused.current.delete(event.target)
      if (focused.current.size > 0) return
      // Focus moving between two editors is one continuous edit; the next focus cancels this timer.
      clearTimer()
      offTimer.current = setTimeout(() => {
        offTimer.current = null
        if (focused.current.size === 0) report(false)
      }, 0)
    },
  }
}

/**
 * Orders one page region's existing card JSX by the server layout. `cardIds` is the small adapter
 * from a card id to the corresponding child position; it is the only local mapping, and the stored
 * layout remains the single source of order and visibility. A hidden card is never mounted. A layout
 * that is loading, failed or blocked mounts nothing; `status` omitted keeps the historical caller.
 */
export function LayoutRailCards({
  regions,
  regionId,
  cardIds,
  status,
  onEditingChange,
  children,
}: {
  regions: RecordPageLayoutRegion[] | null | undefined
  regionId: string
  cardIds: string[]
  status?: RecordPageLayoutLoadStatus
  onEditingChange?: (dirty: boolean) => void
  children: React.ReactNode
}) {
  const guard = useCardEditGuard(onEditingChange)
  if (status !== undefined && status !== "loaded") return null
  const cards = regions?.find((region) => region.id === regionId)?.cards
  if (!cards) return null
  const byId = new Map(React.Children.toArray(children).map((node, index) => [cardIds[index], node]))
  return (
    <div className="contents" {...guard}>
      {cards.map((card) => {
        if (!card.enabled) return null
        const node = byId.get(card.id)
        return node ? <React.Fragment key={card.id}>{node}</React.Fragment> : null
      })}
    </div>
  )
}

/** Named-card variant of the same adapter for pages that already hold a renderer map. */
export function LayoutDrivenCards({
  regions,
  regionId,
  cards,
  status,
}: {
  regions: RecordPageLayoutRegion[] | null | undefined
  regionId: string
  cards: Record<string, React.ReactNode>
  status?: RecordPageLayoutLoadStatus
}) {
  if (status !== undefined && status !== "loaded") return null
  const region = regions?.find((item) => item.id === regionId)
  if (!region) return null

  return (
    <>
      {region.cards.map((card) => {
        if (!card.enabled) return null
        const node = cards[card.id]
        return node ? <React.Fragment key={card.id}>{node}</React.Fragment> : null
      })}
    </>
  )
}
