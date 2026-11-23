"use client"

import { Building2 } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { displayDir, displayText, type CrmDisplayProps } from "@/lib/application-i18n"

interface RecordAccessDialogProps extends CrmDisplayProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  entityLabel: string
  workspaceName?: string
  memberCount: number
}

export function RecordAccessDialog({
  open,
  onOpenChange,
  entityLabel,
  workspaceName,
  memberCount,
  language,
  dir,
}: RecordAccessDialogProps) {
  const display: CrmDisplayProps = { language, dir }
  const workspace = workspaceName || displayText(display, "this workspace")
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[520px]" dir={displayDir(display)}>
        <DialogHeader>
          <DialogTitle>{displayText(display, "Record access")}</DialogTitle>
          <DialogDescription>
            {displayText(display, "Who can view this {label} record.", {
              label: displayText(display, entityLabel),
            })}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex items-center gap-2 border border-border rounded p-3">
            <Building2 className="w-4 h-4 text-muted-foreground" />
            <div className="text-[13px]">
              <div className="font-medium text-foreground">
                {displayText(display, "All members of {name}", { name: workspace })}
              </div>
              <div className="text-muted-foreground">
                {displayText(
                  display,
                  "Workspace-level access — no per-record permission granularity exists in this build."
                )}
              </div>
            </div>
          </div>
          <div className="text-[12px] text-muted-foreground">
            {displayText(
              display,
              memberCount === 1
                ? "{count} member in this workspace can view this record."
                : "{count} members in this workspace can view this record.",
              { count: memberCount }
            )}
          </div>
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
