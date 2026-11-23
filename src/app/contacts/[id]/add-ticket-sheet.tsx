"use client"

import React from "react"
import { Search, CheckSquare, Square, Loader2, TicketCheck } from "lucide-react"
import { ticketsService } from "@/services/tickets"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { authService } from "@/services/auth"
import type { Profile } from "@/lib/types/crm"
import { TICKET_PIPELINE_OPTIONS } from "@/lib/field-configs/tickets"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { ConfiguredTicketFields } from "@/components/crm/ConfiguredTicketFields"
import {
  formatRequiredLayoutFieldError,
  useConfiguredLayoutState,
} from "@/components/crm/ConfiguredLayoutCommonFields"
import { CreateFormLayoutAlerts, CreateFormLayoutGate } from "@/components/crm/CreateFormLayoutBanner"
import { buildLayoutCreatePayload } from "@/components/crm/form-layout-utils"
import { displayLanguage, displayText, type CrmDisplayProps, type TranslationParams } from "@/lib/application-i18n"
import { serviceErrorText } from "@/lib/service-error"

type Tab = "create" | "existing"

interface TicketResult {
  id: string
  subject: string
  status: string
  priority: string
  contact_id: string | null
  version?: string | null
}

interface AddTicketSheetProps extends CrmDisplayProps {
  open: boolean
  onClose: () => void
  contactId: string
  contactName?: string
  companyId?: string
  workspaceId?: string
  onSuccess: () => void
}

export function AddTicketSheet({
  open,
  onClose,
  contactId,
  contactName,
  companyId,
  workspaceId,
  onSuccess,
  language,
  dir,
}: AddTicketSheetProps) {
  // Optional so the Deals module — the other caller of this sheet — keeps its English/LTR output.
  const text = (value: string, params?: TranslationParams) => displayText({ language }, value, params)
  const [tab, setTab] = React.useState<Tab>("create")
  const [search, setSearch] = React.useState("")
  const [tickets, setTickets] = React.useState<TicketResult[]>([])
  const [loading, setLoading] = React.useState(false)
  const [selectedIds, setSelectedIds] = React.useState<string[]>([])
  const [saving, setSaving] = React.useState(false)
  const [showAll, setShowAll] = React.useState(false)

  React.useEffect(() => {
    if (tab !== "existing" || !open) return
    const load = async () => {
      if (!workspaceId) return
      setLoading(true)
      const { data } = await ticketsService.getAll({ workspace_id: workspaceId })
      setTickets((data as unknown as TicketResult[]) || [])
      setLoading(false)
    }
    load()
  }, [tab, open, workspaceId])

  const filtered = React.useMemo(() => {
    if (!search.trim()) return tickets
    return tickets.filter((t) => t.subject.toLowerCase().includes(search.toLowerCase()))
  }, [tickets, search])

  const alreadyLinked = filtered.filter((t) => t.contact_id === contactId)
  const recommendations = filtered.filter((t) => t.contact_id !== contactId)
  const visibleRecommendations = showAll ? recommendations : recommendations.slice(0, 10)

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const handleSave = async () => {
    if (selectedIds.length === 0) return
    setSaving(true)
    try {
      const results = await Promise.all(
        selectedIds.map((ticketId) => {
          const matched = tickets.find((t) => t.id === ticketId)
          return ticketsService.update(
            ticketId,
            { contact_id: contactId },
            workspaceId!,
            matched?.version ?? undefined
          )
        })
      )
      const failed = results.find((r) => r.error)
      if (failed?.error) throw failed.error
      toast.success(
        selectedIds.length === 1
          ? text("Ticket associated successfully")
          : text("{count} tickets associated", { count: selectedIds.length })
      )
      onSuccess()
      onClose()
    } catch {
      toast.error(text("Failed to associate ticket(s)"))
    } finally {
      setSaving(false)
    }
  }

  const now = new Date()
  const locale = displayLanguage({ language }) === "ar" ? "ar-EG-u-nu-latn" : "en-GB"
  const dateStr = now.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" })
  const timeStr = now.toLocaleTimeString(locale, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        if (!v) onClose()
      }}
    >
      <SheetContent
        dir={dir}
        side={dir === "rtl" ? "left" : "right"}
        closeLabel={text("Close")}
        className="sm:max-w-lg flex flex-col gap-0 p-0"
      >
        <SheetHeader className="shrink-0 border-b border-border pe-12">
          <SheetTitle className="flex items-center gap-2 text-sm font-semibold">
            <TicketCheck className="w-4 h-4 text-muted-foreground" />
            {text("Ticket")}
          </SheetTitle>
        </SheetHeader>

        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4">
            <div className="flex flex-col gap-4">
              {/* Tabs */}
              <div className="flex border-b border-border -mx-4 px-4">
                <button
                  onClick={() => setTab("create")}
                  className={cn(
                    "flex-1 py-3 text-[13px] font-semibold border-b-2 transition-colors",
                    tab === "create"
                      ? "border-foreground text-foreground"
                      : "border-transparent text-muted-foreground/60 hover:text-foreground"
                  )}
                >
                  {text("Create new")}
                </button>
                <button
                  onClick={() => setTab("existing")}
                  className={cn(
                    "flex-1 py-3 text-[13px] font-semibold border-b-2 transition-colors",
                    tab === "existing"
                      ? "border-foreground text-foreground"
                      : "border-transparent text-muted-foreground/60 hover:text-foreground"
                  )}
                >
                  {text("Add existing")}
                </button>
              </div>

              {tab === "create" ? (
                <InlineCreateTicketForm
                  contactId={contactId}
                  contactName={contactName}
                  companyId={companyId}
                  workspaceId={workspaceId}
                  language={language}
                  dir={dir}
                  onSuccess={() => {
                    onSuccess()
                    onClose()
                  }}
                  onCancel={onClose}
                />
              ) : (
                <ExistingTicketsTab
                  search={search}
                  setSearch={setSearch}
                  loading={loading}
                  alreadyLinked={alreadyLinked}
                  visibleRecommendations={visibleRecommendations}
                  recommendations={recommendations}
                  showAll={showAll}
                  setShowAll={setShowAll}
                  selectedIds={selectedIds}
                  toggleSelect={toggleSelect}
                  filtered={filtered}
                  language={language}
                />
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="shrink-0 px-4 py-3 border-t border-border bg-muted/30">
            {tab === "create" ? (
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  {text("{date} at {time}", { date: dateStr, time: timeStr })} GMT+2
                </span>
                <span />
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <span className="text-[13px] text-muted-foreground">
                  {text("{count} selected", { count: selectedIds.length })}
                </span>
                <Button
                  onClick={handleSave}
                  disabled={selectedIds.length === 0 || saving}
                  className="bg-teal-600 hover:bg-teal-700 text-white rounded-lg px-5"
                >
                  {saving ? text("Saving...") : text("Save")}
                </Button>
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

function ExistingTicketsTab({
  search,
  setSearch,
  loading,
  alreadyLinked,
  visibleRecommendations,
  recommendations,
  showAll,
  setShowAll,
  selectedIds,
  toggleSelect,
  filtered,
  language,
}: {
  search: string
  setSearch: (v: string) => void
  loading: boolean
  alreadyLinked: TicketResult[]
  visibleRecommendations: TicketResult[]
  recommendations: TicketResult[]
  showAll: boolean
  setShowAll: (v: boolean) => void
  selectedIds: string[]
  toggleSelect: (id: string) => void
  filtered: TicketResult[]
  language?: string
}) {
  const text = (value: string, params?: TranslationParams) => displayText({ language }, value, params)
  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <Search className="w-4 h-4 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder={text("Search tickets...")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full ps-9 pe-4 py-2 bg-muted text-muted-foreground rounded text-[13px] focus:outline-none focus:ring-1 focus:ring-primary focus:bg-background"
        />
      </div>

      <div className="space-y-4">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : (
          <>
            {alreadyLinked.length > 0 && (
              <div>
                <h3 className="text-[12px] font-bold text-muted-foreground uppercase tracking-wider mb-2">
                  {text("Already associated ({count})", { count: alreadyLinked.length })}
                </h3>
                <div className="bg-background border border-border rounded-md shadow-sm divide-y divide-border">
                  {alreadyLinked.map((t) => (
                    <div key={t.id} className="p-3 flex items-start gap-3">
                      <CheckSquare className="w-4 h-4 text-muted-foreground/50 mt-0.5" />
                      <div>
                        <div className="text-[14px] font-bold text-foreground">{t.subject}</div>
                        <div className="text-[12px] text-muted-foreground mt-0.5">
                          {text("Status")}:{" "}
                          <span className="uppercase font-semibold">{text(t.status)}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {visibleRecommendations.length > 0 && (
              <div>
                <h3 className="text-[12px] font-bold text-muted-foreground uppercase tracking-wider mb-2">
                  {text("Tickets ({count})", { count: recommendations.length })}
                </h3>
                <div className="bg-background border border-border rounded-md shadow-sm divide-y divide-border">
                  {visibleRecommendations.map((t) => {
                    const isSelected = selectedIds.includes(t.id)
                    return (
                      <div
                        key={t.id}
                        className="p-3 flex items-start gap-3 hover:bg-muted/50 cursor-pointer transition-colors"
                        onClick={() => toggleSelect(t.id)}
                      >
                        <div className="mt-0.5">
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-primary" />
                          ) : (
                            <Square className="w-4 h-4 text-muted-foreground/50" />
                          )}
                        </div>
                        <div>
                          <div className="text-[14px] font-bold text-foreground">{t.subject}</div>
                          <div className="text-[12px] text-muted-foreground mt-0.5">
                            {text("Status")}:{" "}
                            <span className="uppercase font-semibold">{text(t.status)}</span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
                {!showAll && recommendations.length > 10 && (
                  <button
                    onClick={() => setShowAll(true)}
                    className="mt-3 w-full py-2 bg-background border border-border rounded text-[13px] font-bold text-foreground hover:bg-muted/50 transition-colors"
                  >
                    {text("Show {count} more", { count: recommendations.length - 10 })}
                  </button>
                )}
              </div>
            )}

            {filtered.length === 0 && (
              <div className="text-center py-8 text-muted-foreground text-[13px]">
                {text("No tickets found.")}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function InlineCreateTicketForm({
  contactId,
  contactName,
  companyId,
  workspaceId,
  language,
  dir,
  onSuccess,
  onCancel,
}: {
  contactId: string
  contactName?: string
  companyId?: string
  workspaceId?: string
  language?: string
  dir?: "ltr" | "rtl"
  onSuccess: () => void
  onCancel: () => void
}) {
  const resolvedLanguage = language ?? "en"
  const text = (value: string, params?: TranslationParams) => displayText({ language }, value, params)

  const {
    layout,
    values,
    setFieldValue,
    fieldErrors,
    submitError,
    setSubmitError,
    validateFields,
  } = useConfiguredLayoutState(
    "ticket",
    {
      pipeline: TICKET_PIPELINE_OPTIONS[0].value,
      ticket_status: "open",
      priority: "medium",
    },
    workspaceId || null
  )

  const [profiles, setProfiles] = React.useState<Profile[]>([])
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  React.useEffect(() => {
    if (!workspaceId) return
    let active = true
    authService
      .listProfiles(workspaceId)
      .then((res) => {
        if (active && res.data) setProfiles(res.data)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [workspaceId])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!workspaceId || layout.loading || layout.loadError) return

    const ok = validateFields((field) =>
      formatRequiredLayoutFieldError("ticket", field, resolvedLanguage)
    )
    if (!ok) return

    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const payload = buildLayoutCreatePayload(
        layout.formFields,
        (field) => values[field.id],
        {
          contact_id: contactId,
          company_id: companyId || null,
          workspace_id: workspaceId,
          form_layout_version: layout.version ?? undefined,
        }
      )

      const { error } = await ticketsService.create(
        payload as unknown as Parameters<typeof ticketsService.create>[0]
      )
      if (error) {
        if (error.code === "form_layout_changed") {
          layout.applyLatestLayout()
          setSubmitError(error)
          return
        }
        setSubmitError(error)
        toast.error(serviceErrorText(resolvedLanguage, error, text("Failed to create ticket")))
        return
      }

      const subjectTitle = String(payload.subject ?? values.ticket_name ?? "").trim()
      toast.success(text('Ticket "{title}" created', { title: subjectTitle }))
      onSuccess()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : text("Failed to create ticket"))
    } finally {
      setIsSubmitting(false)
    }
  }

  const subjectVal = String(values.ticket_name ?? "").trim()
  const submitDisabled =
    !subjectVal || layout.loading || Boolean(layout.loadError) || isSubmitting

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="p-3 bg-muted/50 border border-border rounded text-[13px]">
        {text("Associated with contact:")}{" "}
        <span className="font-bold text-foreground">{contactName || text("Unknown")}</span>
      </div>

      <CreateFormLayoutGate
        loading={layout.loading}
        loadError={layout.loadError}
        onRetry={layout.retry}
        language={resolvedLanguage}
      >
        <CreateFormLayoutAlerts
          layoutChanged={layout.layoutChanged}
          submitError={submitError}
          onReviewChanges={() => {
            layout.applyLatestLayout()
            setSubmitError(null)
          }}
          language={resolvedLanguage}
        />

        <ConfiguredTicketFields
          fields={layout.formFields}
          values={values}
          onChange={setFieldValue}
          errors={fieldErrors}
          profiles={profiles}
          language={resolvedLanguage}
          dir={dir}
          subjectInputId="subject"
        />
      </CreateFormLayoutGate>

      <div className="flex justify-end gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          className="border-border text-foreground"
        >
          {text("Cancel")}
        </Button>
        <Button
          type="submit"
          disabled={submitDisabled}
          className="bg-teal-600 hover:bg-teal-700 text-white rounded-lg px-5"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin me-2" />
              {text("Saving...")}
            </>
          ) : (
            text("Create")
          )}
        </Button>
      </div>
    </form>
  )
}
