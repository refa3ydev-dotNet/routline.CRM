"use client"

import * as React from "react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/shared/FormField"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { documentsService } from "@/services/documents"
import { toast } from "sonner"
import { FolderPlus, Loader2 } from "lucide-react"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { displayDir, displayText } from "@/lib/application-i18n"
import { fromThrown, serviceErrorText } from "@/lib/service-error"

const folderSchema = z.object({
  name: z.string().min(1, "Folder name is required").max(100, "Name must be 100 characters or less"),
})

type FolderValues = z.infer<typeof folderSchema>

interface CreateFolderModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  language?: string
  dir?: "ltr" | "rtl"
}

export function CreateFolderModal({
  open,
  onOpenChange,
  onSuccess,
  language: propLanguage,
  dir: propDir,
}: CreateFolderModalProps) {
  const settings = useSettingsLanguage()
  const language = propLanguage ?? settings.language
  const dir = propDir ?? (propLanguage ? displayDir({ language: propLanguage }) : settings.dir)
  const text = (value: string, params?: Record<string, string | number>) =>
    displayText({ language }, value, params)

  const [creating, setCreating] = React.useState(false)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isValid },
  } = useForm<FolderValues>({
    resolver: zodResolver(folderSchema),
    mode: "onChange",
  })

  const onSubmit = async (data: FolderValues) => {
    setCreating(true)
    try {
      const { data: folder, error } = await documentsService.createFolder(data.name.trim())
      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Failed to create folder"))
        return
      }

      toast.success(text('Folder "{name}" created', { name: folder?.name || data.name }))
      reset()
      onSuccess?.()
      onOpenChange(false)
    } catch (err: unknown) {
      toast.error(
        serviceErrorText(language, fromThrown(err, "Failed to create folder"))
          ?? text("Failed to create folder")
      )
    } finally {
      setCreating(false)
    }
  }

  React.useEffect(() => {
    if (!open) {
      reset()
    }
  }, [open, reset])

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        dir={dir}
        side={dir === "rtl" ? "left" : "right"}
        closeLabel={text("Close")}
        className="sm:max-w-lg flex flex-col gap-0"
      >
        <SheetHeader className="shrink-0">
          <SheetTitle className="flex items-center gap-2">
            <FolderPlus className="h-5 w-5" />
            {text("Create Folder")}
          </SheetTitle>
        </SheetHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-6 crm-scrollbar">
            <p className="text-muted-foreground text-sm">
              {text("Create a new folder to organize your documents.")}
            </p>

            <FormField
              label={text("Folder Name")}
              required
              htmlFor="name"
              error={errors.name?.message ? text(errors.name.message) : undefined}
            >
              <Input
                id="name"
                placeholder={text("e.g. Q4 Proposals")}
                className="border-border focus-visible:ring-primary"
                {...register("name")}
              />
            </FormField>
          </div>

          <div className="shrink-0 px-6 py-4 border-t border-border bg-background flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              type="button"
              disabled={creating}
              className="h-9 text-[13px] font-semibold border-border text-foreground hover:bg-muted/50 disabled:opacity-50"
            >
              {text("Cancel")}
            </Button>
            <Button
              type="submit"
              disabled={!isValid || creating}
              className="h-9 text-[13px] font-semibold bg-primary text-primary-foreground hover:bg-primary/90 border-0 shadow-sm disabled:opacity-50"
            >
              {creating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 me-1.5 animate-spin" />
                  {text("Creating...")}
                </>
              ) : (
                text("Create Folder")
              )}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
