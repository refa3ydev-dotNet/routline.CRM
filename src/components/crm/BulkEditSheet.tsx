"use client"

import * as React from "react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/shared/FormField"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { displayDir, displayText, formatCount, type CrmDisplayProps } from "@/lib/application-i18n"
import { fromThrown, serviceErrorText } from "@/lib/service-error"

export interface BulkEditField {
  id: string
  label: string
  type: "select" | "text" | "number"
  options?: { value: string; label: string }[]
  placeholder?: string
}

interface BulkEditSheetProps extends CrmDisplayProps {
  open: boolean
  onClose: () => void
  onSaved: () => void
  entityName: string
  count: number
  fields: BulkEditField[]
  onBulkUpdate: (updates: Record<string, unknown>) => Promise<{ success: number; failed: number }>
}

export function BulkEditSheet({
  open,
  onClose,
  onSaved,
  entityName,
  count,
  fields,
  onBulkUpdate,
  language = 'en',
  dir = displayDir({ language }),
}: BulkEditSheetProps) {
  const text = (value: string, params?: Record<string, string | number>) => displayText({ language }, value, params)
  const number = (value: number) => formatCount(language ?? 'en', value)
  const [values, setValues] = React.useState<Record<string, string | number | undefined>>({})
  const [saving, setSaving] = React.useState(false)

  const hasChanges = Object.keys(values).length > 0

  const handleSave = async () => {
    if (!hasChanges) return
    setSaving(true)
    try {
      const result = await onBulkUpdate(values)
      if (result.failed > 0) {
        toast.error(text(result.failed > 1 ? 'Failed to update {count} {entity}s' : 'Failed to update {count} {entity}', {
          count: number(result.failed), entity: entityName,
        }))
      }
      if (result.success > 0) {
        toast.success(text(result.success > 1 ? 'Updated {count} {entity}s' : 'Updated {count} {entity}', {
          count: number(result.success), entity: entityName,
        }))
      }
      onClose()
      onSaved()
    } catch (err: unknown) {
      toast.error(serviceErrorText(language, fromThrown(err)) ?? text("Failed to update records"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={(v) => { if (v) { setValues({}) } else if (!saving) { onClose() } }}>
      <SheetContent dir={dir} side={dir === "rtl" ? "left" : "right"} closeLabel={text('Close')} className="w-full sm:w-[540px] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>
            {text(count > 1 ? 'Edit {count} {entity}s' : 'Edit {count} {entity}', { count: number(count), entity: entityName })}
          </SheetTitle>
        </SheetHeader>

        <div className="mt-6 space-y-5">
          <p className="text-sm text-muted-foreground">
            {text('Only changed fields will be applied to all selected records.')}
          </p>

          {fields.map(field => (
            <FormField key={field.id} label={field.label}>
              {field.type === "select" ? (
                <Select
                  dir={dir}
                  value={String(values[field.id] ?? "")}
                  onValueChange={(v) => setValues(prev => {
                    const next = { ...prev }
                    if (!v || v === "__no_change__") {
                      delete next[field.id]
                    } else {
                      next[field.id] = v
                    }
                    return next
                  })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={text('No change')} />
                  </SelectTrigger>
                  <SelectContent dir={dir}>
                    <SelectItem value="__no_change__">{text('No change')}</SelectItem>
                    {field.options?.map(opt => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <input
                  type={field.type}
                  placeholder={field.placeholder || text("No change")}
                  value={values[field.id] || ""}
                  onChange={(e) => setValues(prev => {
                    const next = { ...prev }
                    if (e.target.value) {
                      next[field.id] = field.type === "number" ? Number(e.target.value) : e.target.value
                    } else {
                      delete next[field.id]
                    }
                    return next
                  })}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                />
              )}
            </FormField>
          ))}
        </div>

        <div className="mt-8 flex gap-3">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            {text('Cancel')}
          </Button>
          <Button onClick={handleSave} disabled={saving || !hasChanges}>
            {saving ? (
              <><Loader2 className="h-4 w-4 me-2 animate-spin" /> {text('Saving...')}</>
            ) : (
              text('Save changes')
            )}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
