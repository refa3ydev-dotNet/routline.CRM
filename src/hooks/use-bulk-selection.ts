import { useCallback, useState } from "react"

/** Fallback for a toggle that arrives while a new scope is still being applied. */
const EMPTY_SELECTION: Set<string> = new Set()

/**
 * Selection for a list of rows.
 *
 * `scope` names the page the rows came from. A new scope drops the stored ids for good, so paging
 * back to an earlier page cannot revive them, and `count` can never describe rows that are not on
 * screen. Omitting the scope keeps the plain sticky selection.
 */
export function useBulkSelection<T extends { id: string }>(items: T[], scope?: string) {
  const currentScope = scope ?? ""
  const [selection, setSelection] = useState<{ scope: string; ids: Set<string> }>(
    () => ({ scope: currentScope, ids: new Set() })
  )
  // Adjusting the state during render is React's documented alternative to an effect that would
  // render once with the stale selection and clear it right after. The ids are dropped, not just
  // hidden: keeping them would let an earlier page revive the selection when the user pages back.
  const active = selection.scope === currentScope
    ? selection
    : { scope: currentScope, ids: new Set<string>() }
  if (active !== selection) setSelection(active)

  const selectedIds = active.ids
  // Toggles compose through the updater so a batch of calls in one tick (the table reports
  // every changed row separately) cannot overwrite each other.
  const update = (mutate: (ids: Set<string>) => Set<string>) =>
    setSelection(current => ({
      scope: currentScope,
      ids: mutate(current.scope === currentScope ? current.ids : EMPTY_SELECTION),
    }))
  const write = (ids: Set<string>) => setSelection({ scope: currentScope, ids })

  const toggleOne = (id: string) => update(current => {
    const next = new Set(current)
    if (next.has(id)) { next.delete(id) } else { next.add(id) }
    return next
  })

  const toggleAll = () => {
    if (selectedIds.size === items.length && items.length > 0) {
      write(new Set())
    } else {
      write(new Set(items.map(i => i.id)))
    }
  }

  const clearSelection = () => write(new Set())

  /**
   * Keeps only ids that are still in the current scope. A background refresh can drop a row that
   * another user deleted or that no longer matches the filter, and `count` must not keep counting it.
   */
  const retain = useCallback((ids: Iterable<string>) => {
    const keep = new Set(ids)
    setSelection(current => {
      if (current.scope !== currentScope) return current
      const next = new Set([...current.ids].filter(id => keep.has(id)))
      return next.size === current.ids.size ? current : { scope: currentScope, ids: next }
    })
  }, [currentScope])

  const selectedItems = items.filter(i => selectedIds.has(i.id))
  const isAllSelected = items.length > 0 && selectedIds.size === items.length
  const isPartialSelected = selectedIds.size > 0 && !isAllSelected

  return {
    selectedIds,
    selectedItems,
    toggleOne,
    toggleAll,
    clearSelection,
    retain,
    isAllSelected,
    isPartialSelected,
    count: selectedIds.size
  }
}
