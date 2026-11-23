"use client"

import * as React from "react"
import Link from "next/link"
import { ExternalLink } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { FormField } from "@/components/shared/FormField"
import {
  ConfiguredDealFields,
  DealSearchableSelect,
  type DealOwnerOption,
  type DealPipelineOption,
  type DealStageOption,
} from "@/components/crm/ConfiguredDealFields"
import {
  formatRequiredLayoutFieldError,
  useConfiguredLayoutState,
} from "@/components/crm/ConfiguredLayoutCommonFields"
import { CreateFormLayoutAlerts, CreateFormLayoutGate } from "@/components/crm/CreateFormLayoutBanner"
import { buildLayoutCreatePayload } from "@/components/crm/form-layout-utils"
import { useAuth } from "@/hooks/use-auth"
import { api } from "@/lib/api"
import { isMockMode } from "@/lib/api-mode"
import { displayDir, displayText, type CrmDisplayProps } from "@/lib/application-i18n"
import { fromThrown, serviceErrorText, toServiceError } from "@/lib/service-error"
import type { Company, Contact, Profile } from "@/lib/types/crm"
import { dealsService } from "@/services/deals"
import { productsService } from "@/services/products"

interface CreateDealSheetProps extends CrmDisplayProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDealCreated?: () => void
}

interface LineItem {
  id: string
  product_id: string
  product_name: string
  unit_price: number
  quantity: number
}

export function CreateDealSheet({
  open,
  onOpenChange,
  onDealCreated,
  language = "en",
  dir = displayDir({ language }),
}: CreateDealSheetProps) {
  const { workspaceId, user } = useAuth()
  const text = React.useCallback((value: string) => displayText({ language }, value), [language])
  const showFailure = React.useCallback(
    (error: unknown, fallback: string) => {
      toast.error(serviceErrorText(language, fromThrown(error), fallback))
    },
    [language]
  )

  const defaultOwnerId = (isMockMode ? user?.id : user?.profileId) || ""
  const {
    layout,
    values,
    setValues,
    setFieldValue,
    fieldErrors,
    setFieldErrors,
    submitError,
    setSubmitError,
    resetFormState,
    validateFields,
  } = useConfiguredLayoutState("deal", { deal_owner: defaultOwnerId, owner_id: defaultOwnerId })

  const pipelineFieldId =
    layout.formFields.find((f) => f.id === "pipeline" || f.payload_key === "pipeline_id")?.id ??
    "pipeline"
  const stageFieldId =
    layout.formFields.find((f) => f.id === "deal_stage" || f.payload_key === "stage_id")?.id ??
    "deal_stage"

  const [submitMode, setSubmitMode] = React.useState<"create" | "create-another" | null>(null)
  const [pipelines, setPipelines] = React.useState<DealPipelineOption[]>([])
  const [stages, setStages] = React.useState<DealStageOption[]>([])
  const [members, setMembers] = React.useState<DealOwnerOption[]>([])
  const [contacts, setContacts] = React.useState<{ id: string; value: string; label: string; email: string }[]>([])
  const [companies, setCompanies] = React.useState<{ id: string; value: string; label: string }[]>([])
  const [products, setProducts] = React.useState<{ id: string; value: string; label: string; unit_price: number }[]>([])
  const [contactId, setContactId] = React.useState("none")
  const [companyId, setCompanyId] = React.useState("none")
  const [lineItems, setLineItems] = React.useState<LineItem[]>([])

  const fetchStages = React.useCallback(
    async (pipelineId: string) => {
      if (!pipelineId) return
      try {
        const { data, error, status, code } = await api.get<{ stages: DealStageOption[] }>(
          "/pipeline-stages",
          { pipeline_id: pipelineId }
        )
        if (error) {
          showFailure(toServiceError(error, status, code), "Failed to load stages")
          return
        }
        if (data?.stages) setStages(data.stages)
      } catch (err) {
        showFailure(err, "Failed to load stages")
      }
    },
    [showFailure]
  )

  const searchProducts = React.useCallback(
    async (term: string) => {
      try {
        const res = await productsService.search(term)
        if (res.error) {
          showFailure(res.error, "Failed to load products")
          return
        }
        if (res.data) {
          setProducts(
            res.data.map((product) => ({
              id: product.id,
              value: product.id,
              label: product.sku ? `${product.name} (${product.sku})` : product.name,
              unit_price: product.unit_price,
            }))
          )
        }
      } catch (err) {
        showFailure(err, "Failed to load products")
      }
    },
    [showFailure]
  )

  const searchContacts = React.useCallback(
    async (term: string) => {
      try {
        const { data, error, status, code } = await api.get<{ data: Contact[]; contacts?: Contact[] }>(
          "/contacts/search",
          { q: term, limit: 100 }
        )
        if (error) {
          showFailure(toServiceError(error, status, code), "Failed to load contacts")
          return
        }
        if (data) {
          setContacts(
            (data.contacts ?? data.data ?? []).map((contact) => ({
              id: contact.id,
              value: contact.id,
              label: `${contact.first_name} ${contact.last_name || ""}`.trim(),
              email: contact.email || "",
            }))
          )
        }
      } catch (err) {
        showFailure(err, "Failed to load contacts")
      }
    },
    [showFailure]
  )

  const searchCompanies = React.useCallback(
    async (term: string) => {
      try {
        const { data, error, status, code } = await api.get<{ data: Company[]; companies?: Company[] }>(
          "/companies/search",
          { q: term, limit: 100 }
        )
        if (error) {
          showFailure(toServiceError(error, status, code), "Failed to load companies")
          return
        }
        if (data) {
          setCompanies(
            (data.companies ?? data.data ?? []).map((company) => ({
              id: company.id,
              value: company.id,
              label: company.name,
            }))
          )
        }
      } catch (err) {
        showFailure(err, "Failed to load companies")
      }
    },
    [showFailure]
  )

  React.useEffect(() => {
    if (!open || !workspaceId) return
    let active = true

    const fetchData = async () => {
      try {
        const [pipelinesRes, membersRes, contactsRes, companiesRes] = await Promise.all([
          api.get<{ pipelines: DealPipelineOption[] }>("/pipelines"),
          api.get<{ data: Profile[]; members?: Profile[] }>("/workspace/members"),
          api.get<{ data: Contact[]; contacts?: (Contact & { label?: string })[] }>("/contacts/search", {
            limit: 100,
          }),
          api.get<{ data: Company[]; companies?: Company[] }>("/companies/search", { limit: 100 }),
        ])
        if (!active) return

        const loadedPipelines = pipelinesRes.data?.pipelines ?? []
        setPipelines(loadedPipelines)
        const failure = [pipelinesRes, membersRes, contactsRes, companiesRes].find((result) => result.error)
        if (failure?.error) {
          showFailure(toServiceError(failure.error, failure.status, failure.code), "Failed to load deal options")
          return
        }
        setMembers(
          (membersRes.data?.members ?? membersRes.data?.data ?? []).map((member) => ({
            id: member.id,
            label: `${member.first_name || ""} ${member.last_name || ""}`.trim() || member.id,
          }))
        )
        setContacts(
          (contactsRes.data?.contacts ?? contactsRes.data?.data ?? []).map((contact) => ({
            id: contact.id,
            value: contact.id,
            label: `${contact.first_name} ${contact.last_name || ""}`.trim(),
            email: contact.email || "",
          }))
        )
        setCompanies(
          (companiesRes.data?.companies ?? companiesRes.data?.data ?? []).map((company) => ({
            id: company.id,
            value: company.id,
            label: company.name,
          }))
        )

        if (loadedPipelines.length > 0) {
          const defaultPipeline = loadedPipelines.find((p) => p.is_default) || loadedPipelines[0]
          setValues((prev) =>
            prev[pipelineFieldId] ? prev : { ...prev, [pipelineFieldId]: defaultPipeline.id }
          )
          void fetchStages(defaultPipeline.id)
        }
      } catch (err) {
        if (active) showFailure(err, "Failed to load deal options")
      }
    }

    void fetchData()
    void Promise.resolve().then(() => {
      if (active) void searchProducts("")
    })
    return () => {
      active = false
    }
  }, [open, workspaceId, showFailure, fetchStages, searchProducts, setValues, pipelineFieldId])

  const selectedPipelineId = typeof values[pipelineFieldId] === "string" ? (values[pipelineFieldId] as string) : ""
  const prevPipelineRef = React.useRef<string>("")
  React.useEffect(() => {
    if (!selectedPipelineId) return
    if (prevPipelineRef.current && prevPipelineRef.current !== selectedPipelineId) {
      Promise.resolve().then(() => {
        setFieldValue(stageFieldId, "")
      })
      void fetchStages(selectedPipelineId)
    }
    prevPipelineRef.current = selectedPipelineId
  }, [selectedPipelineId, fetchStages, setFieldValue, stageFieldId])

  const handleFieldChange = React.useCallback(
    (fieldId: string, next: unknown) => {
      if (fieldId === pipelineFieldId) {
        setValues((prev) => ({ ...prev, [pipelineFieldId]: next, [stageFieldId]: "" }))
        setFieldErrors((prev) => {
          const copy = { ...prev }
          delete copy[pipelineFieldId]
          delete copy[stageFieldId]
          return copy
        })
        if (typeof next === "string" && next) {
          void fetchStages(next)
        }
        setSubmitError(null)
        return
      }
      setFieldValue(fieldId, next)
    },
    [fetchStages, pipelineFieldId, setFieldErrors, setFieldValue, setSubmitError, setValues, stageFieldId]
  )

  const addLineItem = () => {
    setLineItems((prev) => [
      ...prev,
      { id: crypto.randomUUID(), product_id: "", product_name: "", unit_price: 0, quantity: 1 },
    ])
  }

  const updateLineItem = (id: string, field: keyof LineItem, value: string | number) => {
    setLineItems((prev) => prev.map((item) => (item.id === id ? { ...item, [field]: value } : item)))
  }

  const removeLineItem = (id: string) => {
    setLineItems((prev) => prev.filter((item) => item.id !== id))
  }

  const handleProductSelect = (id: string, itemId: string) => {
    const product = products.find((p) => p.id === id)
    setLineItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? {
              ...item,
              product_id: id,
              product_name: product?.label || "",
              unit_price: product?.unit_price || 0,
            }
          : item
      )
    )
  }

  const submitDeal = async (mode: "create" | "create-another") => {
    if (!workspaceId || layout.loading || layout.loadError) return
    const ok = validateFields((field) => formatRequiredLayoutFieldError("deal", field, language))
    if (!ok) return

    setSubmitMode(mode)
    setSubmitError(null)
    try {
      const stageIdVal = typeof values[stageFieldId] === "string" ? (values[stageFieldId] as string) : ""
      const selectedStage = stages.find((s) => s.id === stageIdVal)

      const payload = buildLayoutCreatePayload(
        layout.formFields,
        (field) => values[field.id],
        {
          stage:
            selectedStage?.code ||
            selectedStage?.name?.toLowerCase().replace(/ /g, "_") ||
            "new",
          probability: isMockMode ? 10 : selectedStage?.probability ?? undefined,
          contact_id: contactId === "none" ? null : contactId || null,
          company_id: companyId === "none" ? null : companyId || null,
          workspace_id: workspaceId || null,
          form_layout_version: layout.version ?? undefined,
          line_items: lineItems
            .filter((item) => item.product_id)
            .map((item) => ({ product_id: item.product_id, quantity: item.quantity })),
        }
      )

      const { error } = await dealsService.create(
        payload as unknown as Parameters<typeof dealsService.create>[0]
      )
      if (error) {
        if (error.code === "form_layout_changed") {
          layout.applyLatestLayout()
          setSubmitError(error)
          return
        }
        setSubmitError(error)
        showFailure(error, "Failed to create deal")
        return
      }

      toast.success(text("Deal created successfully"))
      onDealCreated?.()

      const defaultPipeline = pipelines.find((p) => p.is_default) || pipelines[0]
      resetFormState({
        deal_owner: defaultOwnerId,
        owner_id: defaultOwnerId,
        [pipelineFieldId]: defaultPipeline?.id ?? "",
      })
      setContactId("none")
      setCompanyId("none")
      setLineItems([])
      if (defaultPipeline) void fetchStages(defaultPipeline.id)

      if (mode === "create") {
        onOpenChange(false)
      }
    } catch (err: unknown) {
      showFailure(err, "Failed to create deal")
    } finally {
      setSubmitMode(null)
    }
  }

  const busy = submitMode !== null
  const canSubmit = Boolean(workspaceId) && !layout.loading && !layout.loadError && !busy

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        dir={dir}
        side={dir === "rtl" ? "left" : "right"}
        closeLabel={text("Close")}
        className="sm:max-w-lg flex flex-col gap-0"
      >
        <SheetHeader className="shrink-0">
          <SheetTitle>{text("Create Deal")}</SheetTitle>
        </SheetHeader>

        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <form
            id="create-deal-form"
            onSubmit={(e) => {
              e.preventDefault()
              void submitDeal(submitMode ?? "create")
            }}
            className="flex-1 flex flex-col min-h-0 overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto p-6 space-y-6 crm-scrollbar text-[13px]">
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

                <ConfiguredDealFields
                  fields={layout.formFields}
                  values={values}
                  onChange={handleFieldChange}
                  errors={fieldErrors}
                  pipelines={pipelines}
                  stages={stages}
                  owners={members}
                  language={language}
                  dir={dir}
                />

                <div className="h-px border-border bg-background my-6" />

                <div className="space-y-5">
                  <h3 className="font-bold text-[14px] text-foreground">
                    {text("Associate Deal with")}
                  </h3>

                  <FormField label={text("Contact")} htmlFor="contact_id">
                    <DealSearchableSelect
                      language={language}
                      dir={dir}
                      id="contact_id"
                      value={contactId}
                      onChange={setContactId}
                      onSearch={searchContacts}
                      options={[{ value: "none", label: text("-- None --") }, ...contacts]}
                      placeholder={text("Search contacts...")}
                    />
                  </FormField>

                  <FormField label={text("Company")} htmlFor="company_id">
                    <DealSearchableSelect
                      language={language}
                      dir={dir}
                      id="company_id"
                      value={companyId}
                      onChange={setCompanyId}
                      onSearch={searchCompanies}
                      options={[{ value: "none", label: text("-- None --") }, ...companies]}
                      placeholder={text("Search companies...")}
                    />
                  </FormField>

                  {isMockMode && (
                    <div className="space-y-3">
                      <label className="text-[13px] font-bold text-foreground">
                        {text("Add line items")}
                      </label>
                      {lineItems.map((item) => (
                        <div key={item.id} className="flex gap-3 items-start">
                          <div className="flex-1">
                            <DealSearchableSelect
                              language={language}
                              dir={dir}
                              value={item.product_id}
                              onChange={(val) => handleProductSelect(val, item.id)}
                              onSearch={searchProducts}
                              options={products.map((p) => ({
                                value: p.id,
                                label: p.label,
                                unit_price: p.unit_price,
                              }))}
                              placeholder={text("Search products...")}
                              labelKey="label"
                              valueKey="value"
                            />
                          </div>
                          <div className="w-24">
                            <Input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) =>
                                updateLineItem(item.id, "quantity", parseInt(e.target.value, 10) || 1)
                              }
                              className="h-10 text-center bg-background border-border focus:ring-1 focus:ring-primary focus:border-primary transition-all rounded-xs"
                            />
                          </div>
                          <div className="w-24 h-10 flex items-center text-[13px] text-muted-foreground">
                            ${((item.unit_price || 0) * (item.quantity || 0)).toFixed(2)}
                          </div>
                          <button
                            type="button"
                            aria-label={text("Remove line item")}
                            onClick={() => removeLineItem(item.id)}
                            className="h-10 flex items-center text-muted-foreground hover:text-destructive"
                          >
                            <svg
                              width="16"
                              height="16"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              aria-hidden="true"
                            >
                              <path d="M18 6L6 18M6 6l12 12" />
                            </svg>
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={addLineItem}
                        className="text-[13px] text-muted-foreground hover:text-foreground font-bold flex items-center gap-1"
                      >
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          aria-hidden="true"
                        >
                          <path d="M12 5v14M5 12h14" />
                        </svg>
                        {text("Add line item")}
                      </button>
                    </div>
                  )}
                </div>
              </CreateFormLayoutGate>
            </div>

            <div className="shrink-0 px-6 py-4 border-t border-border bg-background flex flex-wrap items-center gap-2">
              {layout.canManage && (
                <Link
                  href="/deals/settings/form"
                  className="text-[12px] font-semibold text-primary hover:underline flex items-center gap-1 me-auto"
                >
                  {text("Edit form")} <ExternalLink className="h-3 w-3" />
                </Link>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="h-9 text-[13px] font-semibold border-border text-foreground hover:bg-muted/50"
              >
                {text("Cancel")}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!canSubmit}
                onClick={() => void submitDeal("create-another")}
                className="h-9 text-[13px] font-semibold border-border text-foreground hover:bg-muted/50 disabled:opacity-50"
              >
                {text("Create and add another")}
              </Button>
              <Button
                type="submit"
                disabled={!canSubmit}
                onClick={() => setSubmitMode("create")}
                className="h-9 text-[13px] font-semibold bg-primary text-primary-foreground hover:bg-primary/90 border-0 shadow-sm disabled:opacity-50"
              >
                {text("Create")}
              </Button>
            </div>
          </form>
        </div>
      </SheetContent>
    </Sheet>
  )
}
