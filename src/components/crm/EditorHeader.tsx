import * as React from "react"
import { ChevronLeft, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { displayDir, displayText, type CrmDisplayProps } from "@/lib/application-i18n"

export function EditorHeader({
  onClose,
  onSave,
  onReset,
  saving,
  hasChanges,
  canManage = true,
  title = "Edit Contact form",
  language,
  dir,
}: {
  onClose: () => void
  onSave: (exit?: boolean) => void
  onReset: () => void
  saving: boolean
  hasChanges: boolean
  canManage?: boolean
  title?: string
} & CrmDisplayProps) {
  // The header is mounted by the contacts form editor, which passes the account language. Without
  // it the header prints the English words it printed before.
  const text = (value: string) => displayText({ language }, value)

  return (
    <header
      dir={displayDir({ language, dir })}
      className="h-[52px] bg-primary flex items-center justify-between px-4 shrink-0 text-primary-foreground shadow-sm z-50"
    >
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          onClick={onClose}
          className="text-primary-foreground hover:bg-primary-foreground/10 h-9 px-3 gap-2 text-[14px] font-bold transition-all"
        >
          <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
          {text("Back")}
        </Button>
        <div className="h-5 w-[1px] bg-primary-foreground/20" />
        <h1 className="text-[14px] font-bold tracking-tight text-primary-foreground">{text(title)}</h1>
      </div>

      <div className="flex items-center gap-3">
        {!saving && !hasChanges && (
          <span className="text-[12px] text-primary-foreground/50 font-medium me-2">{text("All changes saved")}</span>
        )}
        <Button
          variant="ghost"
          className="text-primary-foreground hover:bg-primary-foreground/10 h-9 px-4 text-[14px] font-bold transition-colors"
          onClick={onReset}
          disabled={saving || !canManage}
        >
          {text("Reset")}
        </Button>
        <Button
          variant="ghost"
          className="text-primary-foreground hover:bg-primary-foreground/10 h-9 px-4 text-[14px] font-bold transition-colors"
          onClick={() => onSave()}
          disabled={saving || !hasChanges || !canManage}
        >
          {saving ? <><Loader2 className="h-4 w-4 me-2 animate-spin" />{text("Saving...")}</> : text("Save")}
        </Button>
        <Button
          className="bg-primary hover:bg-primary/90 text-primary-foreground h-9 px-6 text-[14px] font-bold border-none transition-all shadow-sm active:scale-95"
          onClick={() => onSave(true)}
          disabled={saving || !canManage}
        >
          {saving ? text("Saving...") : text("Save and exit")}
        </Button>
      </div>
    </header>
  )
}
