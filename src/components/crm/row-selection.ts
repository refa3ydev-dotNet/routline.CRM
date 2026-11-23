import type { RowSelectionState } from "@tanstack/react-table"

/**
 * Selection bookkeeping for `CrmDataTable`.
 *
 * The table keeps TanStack's index-keyed selection while the pages own a set of record ids, so the
 * translation runs in both directions. Keeping the rules here makes them testable without a browser
 * and, more importantly, keeps them apart:
 *
 * - `selectionFromIds` is what an external sync writes. It returns a selection and nothing else,
 *   so applying a page's selection can never be reported as if a user had clicked a row.
 * - `changedRowIds` is the only reporter, and it is called from the row-selection handler that
 *   TanStack invokes for user interaction.
 *
 * Rows are read through `id`, so the helpers stay usable from a generic table.
 */

function idOf(row: unknown): string | undefined {
  const id = (row as { id?: unknown } | null | undefined)?.id
  return typeof id === "string" ? id : undefined
}

/** Index-keyed selection for the rows the caller reports as selected. */
export function selectionFromIds(
  data: readonly unknown[],
  selectedIds: ReadonlySet<string> | undefined
): RowSelectionState {
  const selection: RowSelectionState = {}
  if (!selectedIds) return selection
  data.forEach((row, index) => {
    const id = idOf(row)
    if (id !== undefined && selectedIds.has(id)) selection[index] = true
  })
  return selection
}

/** Record ids that differ between two index-keyed selections of the same rows. */
export function changedRowIds(
  data: readonly unknown[],
  before: RowSelectionState,
  after: RowSelectionState
): string[] {
  const beforeIds = idsOf(data, before)
  const afterIds = idsOf(data, after)
  const changed: string[] = []
  for (const id of afterIds) {
    if (!beforeIds.has(id)) changed.push(id)
  }
  for (const id of beforeIds) {
    if (!afterIds.has(id)) changed.push(id)
  }
  return changed
}

function idsOf(data: readonly unknown[], selection: RowSelectionState): Set<string> {
  const ids = new Set<string>()
  for (const key of Object.keys(selection)) {
    if (!selection[key]) continue
    const id = idOf(data[Number(key)])
    if (id !== undefined) ids.add(id)
  }
  return ids
}
