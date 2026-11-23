"use client"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { displayDir, displayText, type CrmDisplayProps } from "@/lib/application-i18n"

interface DeleteConfirmDialogProps extends CrmDisplayProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  entityLabel: string
  entityDisplayName: string
  onConfirm: () => void
}

export function DeleteConfirmDialog({
  open,
  onOpenChange,
  entityLabel,
  entityDisplayName,
  onConfirm,
  language,
  dir,
}: DeleteConfirmDialogProps) {
  const display: CrmDisplayProps = { language, dir }
  // The caller passes the English noun it already uses; `text` leaves an unknown noun as-is.
  const label = displayText(display, entityLabel)
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent dir={displayDir(display)}>
        <AlertDialogHeader>
          <AlertDialogTitle>{displayText(display, "Delete {label}?", { label })}</AlertDialogTitle>
          <AlertDialogDescription>
            {displayText(display, "This will permanently delete")}{" "}
            <span className="font-semibold">{entityDisplayName}</span>{" "}
            {displayText(display, "and all associated data. This action cannot be undone.")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{displayText(display, "Cancel")}</AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {displayText(display, "Delete {label}", { label })}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
