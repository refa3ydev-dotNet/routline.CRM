"use client"

import * as React from "react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Input } from "@/components/ui/input"
import { FormField } from "@/components/shared/FormField"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { documentsService } from "@/services/documents"
import { toast } from "sonner"
import { Upload, FileText, X, Loader2 } from "lucide-react"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { displayDir, displayText } from "@/lib/application-i18n"
import { DOCUMENT_TYPES, documentSizeUnit, documentTypeLabel } from "@/lib/field-configs/documents"
import { fromThrown, serviceErrorText } from "@/lib/service-error"

const documentSchema = z.object({
  title: z.string().min(1, "Title is required"),
  document_type: z.enum(["Proposal", "Contract", "Invoice", "General"]),
})

type DocumentValues = z.infer<typeof documentSchema>

interface UploadDocumentSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  folderId?: string | null
  contactId?: string | null
  companyId?: string | null
  dealId?: string | null
  language?: string
  dir?: "ltr" | "rtl"
}

export function UploadDocumentSheet({
  open,
  onOpenChange,
  onSuccess,
  folderId,
  contactId,
  companyId,
  dealId,
  language: propLanguage,
  dir: propDir,
}: UploadDocumentSheetProps) {
  const settings = useSettingsLanguage()
  const language = propLanguage ?? settings.language
  const dir = propDir ?? (propLanguage ? displayDir({ language: propLanguage }) : settings.dir)
  const text = (value: string, params?: Record<string, string | number>) =>
    displayText({ language }, value, params)

  const [file, setFile] = React.useState<File | null>(null)
  const [uploading, setUploading] = React.useState(false)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    reset,
    formState: { errors, isValid },
  } = useForm<DocumentValues>({
    resolver: zodResolver(documentSchema),
    mode: "onChange",
    defaultValues: {
      document_type: "General",
    },
  })

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        reset()
        setFile(null)
      }
      onOpenChange(nextOpen)
    },
    [onOpenChange, reset]
  )

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0]
      setFile(selected)
      if (!getValues("title")) {
        setValue("title", selected.name, { shouldValidate: true })
      }
    }
  }

  const onSubmit = async (data: DocumentValues) => {
    if (!file) {
      toast.error(text("Please select a file to upload"))
      return
    }

    setUploading(true)
    try {
      const { data: created, error } = await documentsService.upload(file, {
        name: data.title,
        document_type: data.document_type,
        folder_id: folderId || undefined,
        contact_id: contactId || undefined,
        company_id: companyId || undefined,
        deal_id: dealId || undefined,
      })

      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Failed to upload document"))
        return
      }

      toast.success(text('Document "{name}" uploaded', { name: created?.name || data.title }))
      reset()
      setFile(null)
      onSuccess?.()
      onOpenChange(false)
    } catch (err: unknown) {
      toast.error(
        serviceErrorText(language, fromThrown(err, "Failed to upload document"))
          ?? text("Failed to upload document")
      )
    } finally {
      setUploading(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        dir={dir}
        side={dir === "rtl" ? "left" : "right"}
        closeLabel={text("Close")}
        className="sm:max-w-lg flex flex-col gap-0"
      >
        <SheetHeader className="shrink-0">
          <SheetTitle>{text("Upload document")}</SheetTitle>
        </SheetHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-6 crm-scrollbar">
            <p className="text-muted-foreground text-sm">
              {text("Upload a proposal, contract, invoice, or other business document.")}
            </p>

            <div className="space-y-2">
              <FormField label={text("Document File")} required={true}>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-lg p-8 flex flex-col items-center justify-center cursor-pointer transition-colors ${
                    file ? "border-primary bg-primary/5" : "border-border hover:border-primary hover:bg-muted"
                  }`}
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  {file ? (
                    <div className="flex flex-col items-center gap-2">
                      <FileText className="h-10 w-10 text-primary" />
                      <div className="text-center">
                        <p className="text-sm font-medium text-foreground"><bdi>{file.name}</bdi></p>
                        <p className="text-xs text-muted-foreground">
                          <bdi>{(file.size / 1024).toFixed(1)} {documentSizeUnit("KB", language)}</bdi>
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        type="button"
                        className="mt-2 text-destructive hover:text-destructive/80 hover:bg-destructive/10"
                        onClick={(e) => {
                          e.stopPropagation()
                          setFile(null)
                        }}
                      >
                        <X className="h-4 w-4 me-1" />
                        {text("Remove")}
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                        <Upload className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-medium text-foreground">
                          {text("Click to upload or drag and drop")}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {text("PDF, DOCX, XLSX, images up to 25MB")}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </FormField>
            </div>

            <div className="space-y-2">
              <FormField
                label={text("Document Title")}
                required={true}
                htmlFor="title"
                error={errors.title?.message ? text(errors.title.message) : undefined}
              >
                <Input
                  id="title"
                  placeholder={text("e.g. Q4 Performance Proposal")}
                  className="border-border focus-visible:ring-primary"
                  {...register("title")}
                />
              </FormField>
            </div>

            <div className="space-y-2">
              <FormField label={text("Document Type")} required={false}>
                <Controller
                  name="document_type"
                  control={control}
                  render={({ field }) => (
                    <Select dir={dir} onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger className="border-border focus:ring-primary">
                        <SelectValue placeholder={text("Select type")} />
                      </SelectTrigger>
                      <SelectContent dir={dir}>
                        {DOCUMENT_TYPES.map((type) => (
                          <SelectItem key={type} value={type}>
                            {documentTypeLabel(language, type)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </FormField>
            </div>
          </div>

          <div className="shrink-0 px-6 py-4 border-t border-border bg-background flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              type="button"
              disabled={uploading}
              className="h-9 text-[13px] font-semibold border-border text-foreground hover:bg-muted/50 disabled:opacity-50"
            >
              {text("Cancel")}
            </Button>
            <Button
              type="submit"
              disabled={!isValid || uploading || !file}
              className="h-9 text-[13px] font-semibold bg-primary text-primary-foreground hover:bg-primary/90 border-0 shadow-sm disabled:opacity-50"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 me-1.5 animate-spin" />
                  {text("Uploading...")}
                </>
              ) : (
                text("Upload")
              )}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
