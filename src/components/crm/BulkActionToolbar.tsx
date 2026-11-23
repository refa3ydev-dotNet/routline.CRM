"use client"

import { useState } from "react"
import { Trash2, UserCheck, Download, X, Loader2, Pencil, CheckSquare, FolderInput } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle
} from "@/components/ui/alert-dialog"
import {
  DropdownMenu, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuTrigger
} from "@/components/ui/dropdown-menu"
import { displayText, formatCount, type CrmDisplayProps } from "@/lib/application-i18n"

interface WorkspaceMember {
  id: string
  name: string
}

interface DocumentFolderOption {
  id: string
  name: string
}

interface BulkActionToolbarProps extends CrmDisplayProps {
  count: number
  /** English noun the selected rows are called; the dictionary owns the Arabic wording. */
  entityName: string
  onDelete: () => Promise<void>
  onAssignOwner?: (ownerId: string, ownerName: string) => Promise<void>
  onMoveToFolder?: (folderId: string | null, folderName: string) => Promise<void>
  folders?: DocumentFolderOption[]
  onExport?: () => void
  onEdit?: () => void
  onCreateTask?: () => void
  onClear: () => void
  members?: WorkspaceMember[]
  /**
   * "floating" (default) renders a centered pill overlay.
   * "footer" renders a full-width bar for the bottom of a table.
   */
  variant?: "floating" | "footer"
}

export function BulkActionToolbar({
  count,
  entityName,
  onDelete,
  onAssignOwner,
  onMoveToFolder,
  folders = [],
  onExport,
  onEdit,
  onCreateTask,
  onClear,
  members = [],
  variant = "floating",
  language,
  dir,
}: BulkActionToolbarProps) {
  const text = (value: string, params?: Record<string, string | number>) => displayText({ language }, value, params)
  const number = (value: number) => formatCount(language ?? 'en', value)
  const entity = { entity: entityName }
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [assigning, setAssigning] = useState(false)
  const [moving, setMoving] = useState(false)

  if (count === 0) return null

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await onDelete()
      setShowDeleteConfirm(false)
    } finally {
      setDeleting(false)
    }
  }

  const handleAssign = async (ownerId: string, ownerName: string) => {
    setAssigning(true)
    try {
      await onAssignOwner?.(ownerId, ownerName)
    } finally {
      setAssigning(false)
    }
  }

  const handleMoveToFolder = async (folderId: string | null, folderName: string) => {
    setMoving(true)
    try {
      await onMoveToFolder?.(folderId, folderName)
    } finally {
      setMoving(false)
    }
  }

  const isFooter = variant === "footer"
  const actionBtnClass = isFooter
    ? "h-8 gap-1.5 rounded-lg border border-border bg-background text-foreground shadow-xs hover:bg-muted"
    : "text-primary-foreground hover:bg-primary-foreground/20 h-8"

  return (
    <>
      <div
        role="toolbar"
        aria-label={text('Bulk actions')}
        className={cn(
          "flex items-center justify-center gap-2 animate-in slide-in-from-bottom-2",
          isFooter
            ? "w-full px-4 py-2.5 bg-background text-foreground border-t border-border"
            : "px-3 py-2 rounded-xl shadow-2xl bg-primary text-primary-foreground border border-primary/80"
        )}
      >
        <span className="text-[13px] font-semibold px-2 me-1 whitespace-nowrap">
          {text(count > 1 ? '{count} {entity}s selected' : '{count} {entity} selected', { count: number(count), ...entity })}
        </span>
        <div className={cn("w-px h-5 mx-1 shrink-0", isFooter ? "bg-border" : "bg-primary-foreground/30")} />

        {onEdit && (
          <Button
            variant="ghost" size="sm"
            className={actionBtnClass}
            onClick={onEdit}
          >
            <Pencil className="h-4 w-4 me-1.5" />
            {text('Edit')}
          </Button>
        )}

        {onAssignOwner && (
          <DropdownMenu dir={dir}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost" size="sm"
                className={actionBtnClass}
                disabled={assigning}
              >
                {assigning ? (
                  <Loader2 className="h-4 w-4 me-1.5 animate-spin" />
                ) : (
                  <UserCheck className="h-4 w-4 me-1.5" />
                )}
                {text('Assign')}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              {members.length === 0 ? (
                <DropdownMenuItem disabled>{text('No members found')}</DropdownMenuItem>
              ) : members.map(member => (
                <DropdownMenuItem
                  key={member.id}
                  onClick={() => handleAssign(member.id, member.name)}
                >
                  {member.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {onCreateTask && (
          <Button
            variant="ghost" size="sm"
            className={actionBtnClass}
            onClick={onCreateTask}
          >
            <CheckSquare className="h-4 w-4 me-1.5" />
            {text('Create Task')}
          </Button>
        )}

        {onMoveToFolder && (
          <DropdownMenu dir={dir}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost" size="sm"
                className={actionBtnClass}
                disabled={moving}
              >
                {moving ? (
                  <Loader2 className="h-4 w-4 me-1.5 animate-spin" />
                ) : (
                  <FolderInput className="h-4 w-4 me-1.5" />
                )}
                {text('Move to folder')}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-52">
              <DropdownMenuItem onClick={() => handleMoveToFolder(null, text('Root'))}>
                {text('Root (no folder)')}
              </DropdownMenuItem>
              {folders.length === 0 ? (
                <DropdownMenuItem disabled>{text('No folders available')}</DropdownMenuItem>
              ) : folders.map(folder => (
                <DropdownMenuItem
                  key={folder.id}
                  onClick={() => handleMoveToFolder(folder.id, folder.name)}
                >
                  {folder.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        <Button
          variant="ghost" size="sm"
          className={cn(
            actionBtnClass,
            isFooter && "border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
          )}
          onClick={() => setShowDeleteConfirm(true)}
          disabled={deleting}
        >
          <Trash2 className="h-4 w-4 me-1.5" />
          {text('Delete')}
        </Button>

        {onExport && (
          <Button
            variant="ghost" size="sm"
            className={actionBtnClass}
            onClick={onExport}
          >
            <Download className="h-4 w-4 me-1.5" />
            {text('Export')}
          </Button>
        )}

        <Button
          variant="ghost" size="sm"
          className={cn(
            actionBtnClass,
            isFooter && "border-transparent bg-transparent shadow-none text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
          onClick={onClear}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        {/* The dialog renders in a portal outside the page root, so it needs the direction itself. */}
        <AlertDialogContent dir={dir}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {text(count > 1 ? 'Delete {count} {entity}s?' : 'Delete {count} {entity}?', { count: number(count), ...entity })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {text('This action cannot be undone. All selected {entity}s will be permanently deleted.', entity)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>{text('Cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? (
                <><Loader2 className="h-4 w-4 me-2 animate-spin" /> {text('Deleting...')}</>
              ) : (
                text(count > 1 ? 'Delete {count} {entity}s' : 'Delete {count} {entity}', { count: number(count), ...entity })
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
