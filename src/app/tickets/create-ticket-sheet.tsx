"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Loader2, TicketCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ConfiguredTicketFields } from "@/components/crm/ConfiguredTicketFields"
import {
  formatRequiredLayoutFieldError,
  useConfiguredLayoutState,
} from "@/components/crm/ConfiguredLayoutCommonFields"
import { CreateFormLayoutAlerts, CreateFormLayoutGate } from "@/components/crm/CreateFormLayoutBanner"
import { buildLayoutCreatePayload } from "@/components/crm/form-layout-utils"
import { ticketsService } from "@/services/tickets"
import { authService } from "@/services/auth"
import { contactsService } from "@/services/contacts"
import { companiesService } from "@/services/companies"
import { dealsService } from "@/services/deals"
import { useAuth } from "@/hooks/use-auth"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { displayText } from "@/lib/application-i18n"
import { serviceErrorText } from "@/lib/service-error"
import type { Company, Contact, Deal, Profile, Ticket } from "@/lib/types/crm"

interface CreateTicketSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: (ticket?: Ticket) => void
  defaultContactId?: string
  defaultCompanyId?: string
  defaultDealId?: string
  ownerId?: string
}

export function CreateTicketSheet({
  open,
  onOpenChange,
  onSuccess,
  defaultContactId,
  defaultCompanyId,
  defaultDealId,
  ownerId: defaultOwnerId,
}: CreateTicketSheetProps) {
  const { workspaceId, user } = useAuth()
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback(
    (value: string, params?: Record<string, string | number>) =>
      displayText({ language }, value, params),
    [language]
  )

  const getInitialValues = React.useCallback(
    () => ({
      pipeline: "Support Pipeline",
      ticket_status: "open",
      priority: "medium",
      ticket_owner: defaultOwnerId || user?.profileId || "",
      owner_id: defaultOwnerId || user?.profileId || "",
    }),
    [defaultOwnerId, user?.profileId]
  )

  const {
    layout,
    values,
    setFieldValue,
    fieldErrors,
    submitError,
    setSubmitError,
    resetFormState,
    validateFields,
  } = useConfiguredLayoutState("ticket", getInitialValues())

  const [contactId, setContactId] = React.useState(defaultContactId || "")
  const [companyId, setCompanyId] = React.useState(defaultCompanyId || "")
  const [dealId, setDealId] = React.useState(defaultDealId || "")
  const [submitting, setSubmitting] = React.useState(false)

  const [members, setMembers] = React.useState<Profile[]>([])
  const [contacts, setContacts] = React.useState<Contact[]>([])
  const [companies, setCompanies] = React.useState<Company[]>([])
  const [deals, setDeals] = React.useState<Deal[]>([])

  React.useEffect(() => {
    if (!open || !workspaceId) return
    let active = true

    Promise.resolve().then(() => {
      if (!active) return
      setContactId((prev) => prev || defaultContactId || "")
      setCompanyId((prev) => prev || defaultCompanyId || "")
      setDealId((prev) => prev || defaultDealId || "")
    })

    Promise.all([
      authService.listProfiles(workspaceId).catch(() => ({ data: null })),
      contactsService.getAll({ workspace_id: workspaceId, limit: 100 }).catch(() => ({ data: null })),
      companiesService.getAll({ workspace_id: workspaceId, limit: 100 }).catch(() => ({ data: null })),
      dealsService.getAll({}, { limit: 100 }).catch(() => ({ data: null })),
    ]).then(([profilesRes, contactsRes, companiesRes, dealsRes]) => {
      if (!active) return
      setMembers(profilesRes.data ?? [])
      setContacts(contactsRes.data ?? [])
      setCompanies(companiesRes.data ?? [])
      setDeals(dealsRes.data ?? [])
    })

    return () => {
      active = false
    }
  }, [open, workspaceId, defaultContactId, defaultCompanyId, defaultDealId])

  const resetForm = () => {
    resetFormState(getInitialValues())
    setContactId(defaultContactId || "")
    setCompanyId(defaultCompanyId || "")
    setDealId(defaultDealId || "")
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!workspaceId || layout.loading || layout.loadError) return

    const ok = validateFields((field) => {
      if (field.id === "ticket_name" || field.payload_key === "subject") {
        return text("Ticket title is required")
      }
      return formatRequiredLayoutFieldError("ticket", field, language)
    })
    if (!ok) {
      const subjectVal = String(values.ticket_name ?? "").trim()
      if (!subjectVal) {
        toast.error(text("Ticket title is required"))
      }
      return
    }

    setSubmitting(true)
    setSubmitError(null)
    try {
      const payload = buildLayoutCreatePayload(
        layout.formFields,
        (field) => values[field.id],
        {
          contact_id: contactId && contactId !== "none" ? contactId : null,
          company_id: companyId && companyId !== "none" ? companyId : null,
          deal_id: dealId && dealId !== "none" ? dealId : null,
          form_layout_version: layout.version ?? undefined,
        }
      )

      const res = await ticketsService.create(
        payload as unknown as Parameters<typeof ticketsService.create>[0],
        workspaceId
      )
      if (res.error) {
        if (res.error.code === "form_layout_changed") {
          layout.applyLatestLayout()
          setSubmitError(res.error)
          return
        }
        setSubmitError(res.error)
        toast.error(serviceErrorText(language, res.error, text("Failed to create ticket")))
        return
      }

      const subjectTitle = String(payload.subject ?? values.ticket_name ?? "").trim()
      toast.success(text('Ticket "{title}" created', { title: subjectTitle }))
      resetForm()
      onOpenChange(false)
      onSuccess?.(res.data ?? undefined)
    } catch {
      toast.error(text("Failed to create ticket"))
    } finally {
      setSubmitting(false)
    }
  }

  const rawSubject = typeof values.ticket_name === "string" ? values.ticket_name : ""
  const submitDisabled =
    submitting || layout.loading || Boolean(layout.loadError) || !rawSubject.length

  return (
    <Sheet open={open} onOpenChange={(next) => { if (!submitting) onOpenChange(next) }}>
      <SheetContent
        dir={dir}
        lang={language}
        className="w-full sm:max-w-[540px] flex flex-col p-0 gap-0"
      >
        <SheetHeader className="px-6 py-4 border-b border-border flex flex-row items-center justify-between space-y-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <TicketCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <SheetTitle className="text-[15px] font-bold">{text("Create ticket")}</SheetTitle>
              <SheetDescription className="text-[12px] truncate">
                {text("Configure create ticket form")}
              </SheetDescription>
            </div>
          </div>
          {layout.canManage && (
            <Link
              href="/tickets/settings/form"
              className="text-[12px] font-medium text-primary hover:underline shrink-0"
            >
              {text("Edit this form ↗")}
            </Link>
          )}
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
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

              <ConfiguredTicketFields
                fields={layout.formFields}
                values={values}
                onChange={setFieldValue}
                errors={fieldErrors}
                profiles={members}
                language={language}
                dir={dir}
              />

              <div className="pt-2 border-t border-border space-y-3">
                <div className="text-[12px] font-semibold text-muted-foreground">
                  {text("Customer & deal")}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-[12px]">{text("Contact")}</Label>
                    <Select
                      dir={dir}
                      value={contactId || "none"}
                      onValueChange={(v) => setContactId(v === "none" ? "" : v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={text("Optional")} />
                      </SelectTrigger>
                      <SelectContent dir={dir}>
                        <SelectItem value="none">{text("No contact")}</SelectItem>
                        {contacts.map((c) => {
                          const label =
                            `${c.first_name || ""} ${c.last_name || ""}`.trim() || c.email || c.id
                          return (
                            <SelectItem key={c.id} value={c.id}>
                              {label}
                            </SelectItem>
                          )
                        })}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-[12px]">{text("Company")}</Label>
                    <Select
                      dir={dir}
                      value={companyId || "none"}
                      onValueChange={(v) => setCompanyId(v === "none" ? "" : v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={text("Optional")} />
                      </SelectTrigger>
                      <SelectContent dir={dir}>
                        <SelectItem value="none">{text("No company")}</SelectItem>
                        {companies.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-[12px]">{text("Deal")}</Label>
                    <Select
                      dir={dir}
                      value={dealId || "none"}
                      onValueChange={(v) => setDealId(v === "none" ? "" : v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={text("Optional")} />
                      </SelectTrigger>
                      <SelectContent dir={dir}>
                        <SelectItem value="none">{text("No deal")}</SelectItem>
                        {deals.map((d) => (
                          <SelectItem key={d.id} value={d.id}>
                            {d.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </CreateFormLayoutGate>
          </div>

          <SheetFooter className="px-6 py-4 border-t border-border bg-muted/20 flex flex-row justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              {text("Cancel")}
            </Button>
            <Button type="submit" disabled={submitDisabled}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 me-2 animate-spin" />
                  {text("Creating…")}
                </>
              ) : (
                text("Create ticket")
              )}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
