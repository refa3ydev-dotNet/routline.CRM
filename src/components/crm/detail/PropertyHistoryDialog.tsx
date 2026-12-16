"use client"

import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { CrmDisplayProps, displayDir, displayLanguage, displayText } from "@/lib/application-i18n"

interface PropertyHistoryEntry {
  modified_by_name?: string
  date_of_change: string
  changes?: unknown
  action?: string
  details?: unknown
}

interface PropertyHistoryDialogProps extends CrmDisplayProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  logs: PropertyHistoryEntry[]
  entityLabel: string
  /** First page still loading: shown instead of the empty state. */
  loading?: boolean
  /** A failed read is reported as such, never as "no changes". */
  error?: string | null
  onRetry?: () => void
  /** Older changes exist past the loaded ones. */
  hasMore?: boolean
  onLoadMore?: () => void
  loadingMore?: boolean
}

export function PropertyHistoryDialog({
  open, onOpenChange, logs, entityLabel, language, dir,
  loading = false, error = null, onRetry, hasMore = false, onLoadMore, loadingMore = false,
}: PropertyHistoryDialogProps) {
  const display: CrmDisplayProps = { language, dir }
  const label = displayText(display, entityLabel)
  // The stored timestamp is a value, not copy; only its locale follows the display language.
  const dateLocale = displayLanguage(display) === "ar" ? "ar-EG-u-nu-latn" : undefined
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[560px]" dir={displayDir(display)}>
        <DialogHeader>
          <DialogTitle>{displayText(display, "Property history")}</DialogTitle>
          <DialogDescription>
            {displayText(display, "Field-level changes recorded for this {label}.", { label })}
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[420px] overflow-y-auto">
          {loading ? (
            <p className="text-[13px] text-muted-foreground py-6 text-center" role="status">
              {displayText(display, "Loading history…")}
            </p>
          ) : error && logs.length === 0 ? (
            <div className="py-6 text-center space-y-3" role="alert">
              <p className="text-[13px] text-destructive">{error}</p>
              {onRetry && (
                <Button variant="outline" size="sm" onClick={onRetry}>{displayText(display, "Retry")}</Button>
              )}
            </div>
          ) : logs.length === 0 ? (
            <p className="text-[13px] text-muted-foreground py-6 text-center">
              {displayText(display, "No changes recorded yet.")}
            </p>
          ) : (
            <ul className="space-y-2">
              {logs.map((e, i) => (
                <li key={i} className="text-[13px] border border-border rounded p-3">
                  <div className="font-medium text-foreground">
                    {e.modified_by_name || displayText(display, "System")}
                  </div>
                  <div className="text-muted-foreground">
                    {new Date(e.date_of_change).toLocaleString(dateLocale)}
                  </div>
                  {e.changes != null && (
                    <pre className="mt-1 text-[12px] whitespace-pre-wrap">
                      {typeof e.changes === "string" ? e.changes : JSON.stringify(e.changes, null, 2)}
                    </pre>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!loading && logs.length > 0 && error && (
            <div className="pt-3 text-center space-y-2" role="alert">
              <p className="text-[13px] text-destructive">{error}</p>
              {onRetry && (
                <Button variant="outline" size="sm" onClick={onRetry}>{displayText(display, "Retry")}</Button>
              )}
            </div>
          )}
          {!loading && !error && hasMore && onLoadMore && (
            <div className="pt-3 text-center">
              <Button variant="outline" size="sm" onClick={onLoadMore} disabled={loadingMore}>
                {loadingMore ? displayText(display, "Loading history…") : displayText(display, "Load older changes")}
              </Button>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {displayText(display, "Close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
