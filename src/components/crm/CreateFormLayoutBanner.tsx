"use client"

import * as React from "react"
import { AlertCircle, RefreshCw, RotateCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { FormFieldsSkeleton } from "@/components/shared/LoadingSkeleton"
import { applicationText } from "@/lib/application-i18n"
import { serviceErrorText } from "@/lib/service-error"
import type { ServiceError } from "@/lib/types/crm"

export function CreateFormLayoutGate({
  loading,
  loadError,
  onRetry,
  language = "en",
  children,
}: {
  loading: boolean
  loadError: ServiceError | null
  onRetry: () => void
  language?: string
  children: React.ReactNode
}) {
  if (loading) {
    return (
      <div className="py-6">
        <FormFieldsSkeleton />
      </div>
    )
  }

  if (loadError) {
    return (
      <div
        role="alert"
        className="my-4 rounded-lg border border-destructive/30 bg-destructive/10 p-5 text-center"
      >
        <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-destructive/15 text-destructive">
          <AlertCircle className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold text-destructive">
          {serviceErrorText(language, loadError, applicationText(language, "Could not load form layout."))}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={onRetry} className="mt-3 gap-1.5">
          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
          {applicationText(language, "Try again")}
        </Button>
      </div>
    )
  }

  return <>{children}</>
}

export function CreateFormLayoutAlerts({
  layoutChanged,
  submitError,
  onReviewChanges,
  language = "en",
}: {
  layoutChanged?: boolean
  submitError?: ServiceError | null
  onReviewChanges: () => void
  language?: string
}) {
  if (!layoutChanged && !submitError) return null

  return (
    <div className="space-y-2 mb-4">
      {layoutChanged && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs text-foreground"
        >
          <span>
            {applicationText(
              language,
              "Creation form layout updated. Review latest fields before submitting."
            )}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReviewChanges}
            className="h-7 gap-1 text-xs"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            {applicationText(language, "Review changes")}
          </Button>
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-2 text-xs font-medium text-destructive"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{serviceErrorText(language, submitError, submitError.message)}</span>
        </div>
      )}
    </div>
  )
}
