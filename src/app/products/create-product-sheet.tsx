"use client"

import * as React from "react"
import Link from "next/link"
import { ExternalLink } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { FormField } from "@/components/shared/FormField"
import { DynamicFormLayoutField } from "@/components/crm/DynamicFormLayoutField"
import {
  fieldDisplayLabel,
  formatRequiredLayoutFieldError,
  useConfiguredLayoutState,
} from "@/components/crm/ConfiguredLayoutCommonFields"
import { CreateFormLayoutAlerts, CreateFormLayoutGate } from "@/components/crm/CreateFormLayoutBanner"
import { buildLayoutCreatePayload } from "@/components/crm/form-layout-utils"
import { useAuth } from "@/hooks/use-auth"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { displayText } from "@/lib/application-i18n"
import {
  BILLING_FREQUENCY_OPTIONS,
  PRODUCT_STATUS_OPTIONS,
  PRODUCT_TYPE_OPTIONS,
  STANDARD_FOLDER_OPTIONS,
} from "@/lib/field-configs/products"
import { serviceErrorText } from "@/lib/service-error"
import { authService } from "@/services/auth"
import { productsService } from "@/services/products"
import type { FormLayoutField } from "@/services/form-layouts"

interface CreateProductSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  defaultCurrency?: string
}

export function CreateProductSheet({
  open,
  onOpenChange,
  onSuccess,
  defaultCurrency = "USD",
}: CreateProductSheetProps) {
  const { workspaceId } = useAuth()
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback((value: string) => displayText({ language }, value), [language])

  const getInitialValues = React.useCallback(
    () => ({
      status: "active",
      unit_price: 0,
      unit_cost: null as number | null,
      billing_frequency: "One-time",
      product_folder: "",
      product_type: "Physical Good",
      owner_id: "",
    }),
    []
  )

  const {
    layout,
    values,
    setFieldValue,
    fieldErrors,
    setFieldErrors,
    submitError,
    setSubmitError,
    resetFormState,
    validateFields,
  } = useConfiguredLayoutState("product", getInitialValues())

  const [profiles, setProfiles] = React.useState<
    { id: string; first_name: string | null; last_name: string | null }[]
  >([])
  const [submitting, setSubmitting] = React.useState(false)

  const unitPrice =
    typeof values.unit_price === "number" && !Number.isNaN(values.unit_price)
      ? values.unit_price
      : 0
  const unitCost =
    typeof values.unit_cost === "number" && !Number.isNaN(values.unit_cost)
      ? values.unit_cost
      : 0
  const margin = unitPrice - unitCost

  React.useEffect(() => {
    if (!open || !workspaceId) return
    let active = true
    Promise.resolve().then(() => {
      if (active) setProfiles([])
    })
    authService
      .listProfiles(workspaceId)
      .then(({ data, error }) => {
        if (error) throw new Error(error.message)
        if (active) setProfiles(data || [])
      })
      .catch((err: unknown) => {
        if (active) toast.error(err instanceof Error ? err.message : text("Failed to load owners"))
      })
    return () => {
      active = false
    }
  }, [open, workspaceId, text])

  React.useEffect(() => {
    if (open) return
    let active = true
    Promise.resolve().then(() => {
      if (active) resetFormState(getInitialValues())
    })
    return () => {
      active = false
    }
  }, [open, resetFormState, getInitialValues])

  const hasField = (id: string) =>
    layout.formFields.some((f) => f.id === id && f.supported !== false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!workspaceId || layout.loading || layout.loadError) return

    const ok = validateFields((field) => formatRequiredLayoutFieldError("product", field, language))
    const extraErrors: Record<string, string> = {}

    if (hasField("unit_price") && typeof values.unit_price === "number" && values.unit_price < 0) {
      extraErrors.unit_price = text("Price must be non-negative")
    }
    if (
      hasField("unit_cost") &&
      typeof values.unit_cost === "number" &&
      !Number.isNaN(values.unit_cost) &&
      values.unit_cost < 0
    ) {
      extraErrors.unit_cost = text("Cost must be non-negative")
    }
    if (hasField("url") && typeof values.url === "string" && values.url.trim()) {
      try {
        new URL(values.url.trim())
      } catch {
        extraErrors.url = text("Please enter a valid URL")
      }
    }

    if (!ok || Object.keys(extraErrors).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...extraErrors }))
      return
    }

    setSubmitting(true)
    setSubmitError(null)
    try {
      const ownerIdVal = typeof values.owner_id === "string" ? values.owner_id : ""
      const extraSystem: Record<string, unknown> = {
        form_layout_version: layout.version ?? undefined,
      }
      if (hasField("owner_id")) {
        extraSystem.owner_id = ownerIdVal && ownerIdVal !== "no-owner" ? ownerIdVal : null
      }

      const payload = buildLayoutCreatePayload(
        layout.formFields,
        (field) => {
          if (field.id === "unit_price") {
            return typeof values.unit_price === "number" ? values.unit_price : 0
          }
          if (field.id === "unit_cost") {
            return values.unit_cost != null && !Number.isNaN(Number(values.unit_cost))
              ? Number(values.unit_cost)
              : undefined
          }
          return values[field.id]
        },
        extraSystem
      )

      const res = await productsService.create(
        payload as unknown as Parameters<typeof productsService.create>[0]
      )
      if (res.error) {
        if (res.error.code === "form_layout_changed") {
          layout.applyLatestLayout()
          setSubmitError(res.error)
          return
        }
        setSubmitError(res.error)
        const message = serviceErrorText(language, res.error, text("Failed to create product"))
        toast.error(message || text("Failed to create product"))
        return
      }

      toast.success(text("Product created successfully"))
      resetFormState(getInitialValues())
      onSuccess?.()
      onOpenChange(false)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : text("Failed to create product"))
    } finally {
      setSubmitting(false)
    }
  }

  const renderProductField = (field: FormLayoutField) => {
    if (field.supported === false) return null
    const value = values[field.id]
    const error = fieldErrors[field.id]
    const required = Boolean(field.required || field.locked_required)
    const label = fieldDisplayLabel(field, language)

    if (field.id === "name") {
      return (
        <FormField key={field.id} label={label} required={required} htmlFor="name" error={error}>
          <Input
            id="name"
            placeholder="e.g. Enterprise Subscription"
            className="border-border focus-visible:ring-primary"
            value={typeof value === "string" ? value : ""}
            onChange={(e) => setFieldValue("name", e.target.value)}
          />
        </FormField>
      )
    }

    if (field.id === "sku") {
      return (
        <FormField key={field.id} label={label} required={required} htmlFor="sku" error={error}>
          <Input
            id="sku"
            dir="ltr"
            placeholder="e.g. CRM-001"
            className="border-border focus-visible:ring-primary font-mono"
            value={typeof value === "string" ? value : ""}
            onChange={(e) => setFieldValue("sku", e.target.value)}
          />
        </FormField>
      )
    }

    if (field.id === "product_type") {
      return (
        <FormField key={field.id} label={label} required={required} htmlFor="product_type" error={error}>
          <Select
            dir={dir}
            value={typeof value === "string" ? value : "Physical Good"}
            onValueChange={(next) => setFieldValue("product_type", next)}
          >
            <SelectTrigger id="product_type" className="border-border focus:ring-primary">
              <SelectValue placeholder={text("Select product type")} />
            </SelectTrigger>
            <SelectContent dir={dir}>
              {PRODUCT_TYPE_OPTIONS.map((type) => (
                <SelectItem key={type.value} value={type.value}>
                  {language === "ar" ? type.labelAr : type.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
      )
    }

    if (field.id === "status") {
      return (
        <FormField key={field.id} label={label} required={required} htmlFor="status" error={error}>
          <Select
            dir={dir}
            value={typeof value === "string" ? value : "active"}
            onValueChange={(next) => setFieldValue("status", next)}
          >
            <SelectTrigger id="status" className="border-border focus:ring-primary">
              <SelectValue placeholder={text("Select status")} />
            </SelectTrigger>
            <SelectContent dir={dir}>
              {PRODUCT_STATUS_OPTIONS.map((st) => (
                <SelectItem key={st.value} value={st.value}>
                  {language === "ar" ? st.labelAr : st.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
      )
    }

    if (field.id === "product_description") {
      return (
        <FormField
          key={field.id}
          label={label}
          required={required}
          htmlFor="product_description"
          error={error}
        >
          <Textarea
            id="product_description"
            placeholder={language === "ar" ? "أدخل وصف المنتج..." : "Describe your product..."}
            className="border-border focus-visible:ring-primary min-h-[90px]"
            value={typeof value === "string" ? value : ""}
            onChange={(e) => setFieldValue("product_description", e.target.value)}
          />
        </FormField>
      )
    }

    if (field.id === "unit_price") {
      const priceLabel =
        field.label === "Unit price" ? `${text("Unit price")} (${defaultCurrency})` : `${label} (${defaultCurrency})`
      return (
        <FormField
          key={field.id}
          label={priceLabel}
          required={required}
          htmlFor="unit_price"
          error={error}
        >
          <Input
            id="unit_price"
            type="number"
            step="0.01"
            min="0"
            placeholder="0.00"
            className="border-border focus-visible:ring-primary tabular-nums"
            value={value === undefined || value === null ? "" : String(value)}
            onChange={(e) =>
              setFieldValue("unit_price", e.target.value === "" ? undefined : Number(e.target.value))
            }
          />
        </FormField>
      )
    }

    if (field.id === "unit_cost") {
      const costLabel =
        field.label === "Unit cost" ? `${text("Unit cost")} (${defaultCurrency})` : `${label} (${defaultCurrency})`
      return (
        <div key={field.id} className="space-y-4">
          <FormField label={costLabel} required={required} htmlFor="unit_cost" error={error}>
            <Input
              id="unit_cost"
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              className="border-border focus-visible:ring-primary tabular-nums"
              value={value === undefined || value === null ? "" : String(value)}
              onChange={(e) =>
                setFieldValue("unit_cost", e.target.value === "" ? null : Number(e.target.value))
              }
            />
          </FormField>
          <FormField label={`${text("Margin")} (${defaultCurrency})`}>
            <div className="border border-border rounded-md px-3 py-2 text-sm bg-muted/40 font-semibold tabular-nums">
              {defaultCurrency} {margin.toFixed(2)}
            </div>
          </FormField>
        </div>
      )
    }

    if (field.id === "billing_frequency") {
      return (
        <FormField
          key={field.id}
          label={label}
          required={required}
          htmlFor="billing_frequency"
          error={error}
        >
          <Select
            dir={dir}
            value={typeof value === "string" ? value : "One-time"}
            onValueChange={(next) => setFieldValue("billing_frequency", next)}
          >
            <SelectTrigger id="billing_frequency" className="border-border focus:ring-primary">
              <SelectValue placeholder={text("Select billing frequency")} />
            </SelectTrigger>
            <SelectContent dir={dir}>
              {BILLING_FREQUENCY_OPTIONS.map((freq) => (
                <SelectItem key={freq.value} value={freq.value}>
                  {language === "ar" ? freq.labelAr : freq.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
      )
    }

    if (field.id === "owner_id") {
      const ownerStr = typeof value === "string" && value ? value : "no-owner"
      return (
        <FormField key={field.id} label={label} required={required} error={error}>
          <Select
            dir={dir}
            value={ownerStr}
            onValueChange={(next) => setFieldValue("owner_id", next === "no-owner" ? "" : next)}
          >
            <SelectTrigger id="owner_id" className="border-border focus:ring-primary">
              <SelectValue placeholder={text("Unassigned")} />
            </SelectTrigger>
            <SelectContent dir={dir}>
              {!required && <SelectItem value="no-owner">{text("Unassigned")}</SelectItem>}
              {profiles.map((profile) => (
                <SelectItem key={profile.id} value={profile.id}>
                  <bdi>{`${profile.first_name || ""} ${profile.last_name || ""}`.trim()}</bdi>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
      )
    }

    if (field.id === "url") {
      return (
        <FormField key={field.id} label={label} required={required} htmlFor="url" error={error}>
          <Input
            id="url"
            dir="ltr"
            placeholder="https://example.com"
            className="border-border focus-visible:ring-primary"
            value={typeof value === "string" ? value : ""}
            onChange={(e) => setFieldValue("url", e.target.value)}
          />
        </FormField>
      )
    }

    if (field.id === "product_folder") {
      return (
        <FormField
          key={field.id}
          label={label}
          required={required}
          htmlFor="product_folder"
          error={error}
        >
          <div className="space-y-2">
            <Input
              id="product_folder"
              placeholder={
                language === "ar" ? "اختر أو اكتب اسم المجلد..." : "Select or type folder..."
              }
              value={typeof value === "string" ? value : ""}
              onChange={(e) => setFieldValue("product_folder", e.target.value)}
              className="border-border focus-visible:ring-primary"
              list="product-folders-datalist"
            />
            <datalist id="product-folders-datalist">
              {STANDARD_FOLDER_OPTIONS.map((f) => (
                <option key={f.value} value={f.value}>
                  {language === "ar" ? f.labelAr : f.label}
                </option>
              ))}
            </datalist>
          </div>
        </FormField>
      )
    }

    return (
      <DynamicFormLayoutField
        key={field.id}
        field={field}
        value={value}
        onChange={(next) => setFieldValue(field.id, next)}
        error={error}
        language={language}
        dir={dir}
      />
    )
  }

  const canSubmit = Boolean(workspaceId) && !layout.loading && !layout.loadError && !submitting

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={dir === "rtl" ? "left" : "right"}
        dir={dir}
        closeLabel={text("Close")}
        className="sm:max-w-lg flex flex-col gap-0 p-0"
      >
        <SheetHeader className="p-6 pb-4 border-b border-border shrink-0">
          <SheetTitle className="text-lg font-bold">{text("Create product")}</SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 space-y-4 crm-scrollbar">
            <p className="text-muted-foreground text-sm">
              {language === "ar"
                ? "أضف منتجًا أو خدمة جديدة إلى دليلك التجاري."
                : "Add a new product or service to your catalog."}
            </p>

            <CreateFormLayoutGate
              loading={layout.loading}
              loadError={layout.loadError}
              onRetry={layout.retry}
              language={language}
            >
              <CreateFormLayoutAlerts
                layoutChanged={layout.layoutChanged}
                submitError={submitError}
                onReviewChanges={() => {
                  layout.applyLatestLayout()
                  setSubmitError(null)
                }}
                language={language}
              />

              <div className="space-y-4">{layout.formFields.map(renderProductField)}</div>
            </CreateFormLayoutGate>
          </div>

          <div className="shrink-0 px-6 py-4 border-t border-border bg-background flex items-center gap-2">
            {layout.canManage && (
              <Link
                href="/products/settings/form"
                className="text-[12px] font-semibold text-primary hover:underline flex items-center gap-1 me-auto"
              >
                {language === "ar" ? "تعديل النموذج" : "Edit form"}{" "}
                <ExternalLink className="h-3 w-3" />
              </Link>
            )}
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              type="button"
              className="h-9 text-[13px] font-semibold border-border text-foreground hover:bg-muted/50"
            >
              {text("Cancel")}
            </Button>
            <Button
              type="submit"
              disabled={!canSubmit}
              className="h-9 text-[13px] font-semibold bg-primary text-primary-foreground hover:bg-primary/90 border-0 shadow-sm disabled:opacity-50"
            >
              {submitting ? text("Loading...") : text("Create")}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
