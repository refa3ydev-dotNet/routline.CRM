"use client"

import * as React from "react"
import { AlertCircle, Lock, RotateCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { applicationText } from "@/lib/application-i18n"
import { serviceErrorText } from "@/lib/service-error"
import type { ServiceError } from "@/lib/types/crm"

export function FormLayoutLoadErrorCard({
  error,
  onRetry,
  onBack,
  language = "en",
}: {
  error: ServiceError
  onRetry: () => void
  onBack?: () => void
  language?: string
}) {
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <Card className="w-full max-w-md border border-destructive/30 shadow-sm">
        <CardContent className="flex flex-col items-center py-10 text-center">
          <div className="mb-3 rounded-full bg-destructive/10 p-3 text-destructive">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mb-1 text-base font-bold text-foreground">
            {applicationText(language, "Could not load form layout.")}
          </h2>
          <p className="mb-5 text-[13px] text-muted-foreground">
            {serviceErrorText(language, error, applicationText(language, "Could not load form layout."))}
          </p>
          <div className="flex items-center gap-2">
            {onBack && (
              <Button variant="outline" size="sm" onClick={onBack}>
                {applicationText(language, "Back")}
              </Button>
            )}
            <Button size="sm" onClick={onRetry} className="gap-1.5">
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              {applicationText(language, "Try again")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export function FormLayoutStatusBanner({
  canManage,
  saveError,
  conflict,
  staleFromRealtime,
  onReload,
  language = "en",
}: {
  canManage: boolean
  saveError?: ServiceError | null
  conflict?: boolean
  staleFromRealtime?: boolean
  onReload: () => void
  language?: string
}) {
  if (!saveError && !conflict && !staleFromRealtime && canManage) {
    return null
  }

  return (
    <div className="space-y-2 mb-4">
      {!canManage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-md border border-border bg-muted/60 px-4 py-2.5 text-[13px] text-muted-foreground"
        >
          <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{applicationText(language, "You have view-only access to form layouts.")}</span>
        </div>
      )}

      {staleFromRealtime && !conflict && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-[13px] text-foreground"
        >
          <span>
            {applicationText(
              language,
              "Form layout updated elsewhere. Reload to view latest changes."
            )}
          </span>
          <Button variant="outline" size="sm" onClick={onReload} className="h-7 gap-1 text-[12px]">
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            {applicationText(language, "Reload latest")}
          </Button>
        </div>
      )}

      {(saveError || conflict) && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-[13px] text-destructive"
        >
          <span className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {serviceErrorText(
              language,
              saveError,
              applicationText(language, "Could not save form layout.")
            )}
          </span>
          {conflict && (
            <Button variant="outline" size="sm" onClick={onReload} className="h-7 gap-1 text-[12px]">
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              {applicationText(language, "Reload latest")}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
