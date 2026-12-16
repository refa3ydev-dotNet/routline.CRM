import { toast } from "sonner"
import { serviceErrorText } from "@/lib/service-error"
import type { ServiceError } from "@/lib/types/crm"

export interface RecordWriteErrorOptions {
  error: ServiceError | null | undefined
  language: string
  text: (value: string, params?: Record<string, string | number>) => string
  fallback: string
  /** The value the user tried to save; kept in the conflict notice so it is not lost. */
  draft?: unknown
  /** Reads the record again so the user sees the newer version before trying again. */
  onReload?: () => void
  /** Opens a side-by-side view of the unsaved value and the newer save, where the page offers one. */
  onCompare?: () => void
}

/**
 * A record save that was refused and already reported to the user. Editors that keep the typed value
 * catch it and show its message (already in the user's language) beside the field.
 */
export class RefusedWrite extends Error {
  override name = "RefusedWrite"
}

/** The value a refused save carried, when it is one value worth repeating in a notice. */
export function draftOf(value: unknown): string | number | boolean | null | undefined {
  return value === null || ["string", "number", "boolean"].includes(typeof value) ? value as string | number | boolean | null : undefined
}

/**
 * Reports a refused record write and returns the sentence it showed. A version conflict (someone saved first) keeps the notice open
 * with the user's unsaved value, a Reload action and, where offered, Compare; nothing is written again automatically.
 */
export function reportRecordWriteError({ error, language, text, fallback, draft, onReload, onCompare }: RecordWriteErrorOptions): string {
  const message = serviceErrorText(language, error, fallback) ?? fallback
  const conflict = error?.code === "version_conflict" || error?.status === 412
  if (!conflict) {
    toast.error(message)
    return message
  }
  const unsaved = draft === undefined || draft === null || draft === "" ? null : String(draft)
  toast.error(message, {
    ...(unsaved !== null ? { description: text("Your unsaved value: {value}", { value: unsaved }) } : {}),
    duration: Infinity,
    ...(onReload ? { action: { label: text("Reload"), onClick: onReload } } : {}),
    // The second button: Compare does not dismiss the notice's purpose, it opens the comparison.
    ...(onCompare ? { cancel: { label: text("Compare"), onClick: onCompare } } : {}),
  })
  return message
}
