"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { X } from "lucide-react"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { applicationText } from "@/lib/application-i18n"

interface FeedbackDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function FeedbackDialog({ open, onOpenChange }: FeedbackDialogProps) {
  const { language, dir } = useSettingsLanguage()
  const text = (value: string) => applicationText(language, value)
  const [feedback, setFeedback] = React.useState("")

  function handleSubmit() {
    onOpenChange(false)
    setFeedback("")
  }

  if (!open) return null

  return (
    <div lang={language} dir={dir} role="region" aria-label={text("Send Feedback")} className="fixed bottom-4 right-4 z-[200] w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-card shadow-2xl text-start">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <span className="text-sm font-semibold text-foreground whitespace-nowrap">{text("Send Feedback")}</span>
        <button
          onClick={() => onOpenChange(false)}
          aria-label={text("Close")}
          className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="p-4 space-y-3">
        <p className="text-xs text-muted-foreground">
          {text("Help us improve Rootline CRM. Your feedback is invaluable.")}
        </p>
        <Textarea
          placeholder={text("How can we improve Rootline CRM?")}
          aria-label={text("Send feedback")}
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          className="min-h-[80px] text-sm"
        />
        <div className="flex justify-end">
          <Button type="button" size="sm" onClick={handleSubmit}>
            {text("Send feedback")}
          </Button>
        </div>
      </div>
    </div>
  )
}
