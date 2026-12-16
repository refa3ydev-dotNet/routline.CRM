"use client"

import React from "react"
import { X, Search, CheckSquare, Square, ChevronDown, ChevronUp, Loader2, ExternalLink } from "lucide-react"
import Link from "next/link"
import { motion, AnimatePresence } from "framer-motion"
import { dealsService } from "@/services/deals"
import { api } from "@/lib/api"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import {
  ConfiguredDealFields,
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
import { serviceErrorText } from "@/lib/service-error"
import type { Profile } from "@/lib/types/crm"
import { dealStageLabel, displayDir, displayLanguage, displayText, type CrmDisplayProps, type TranslationParams } from "@/lib/application-i18n"

type Tab = "create" | "existing"

interface DealResult {
  id: string
  title: string
  stage: string | null
  amount: number | null
  contact_id: string | null
}

interface AddDealSheetProps extends CrmDisplayProps {
  open: boolean
  onClose: () => void
  contactId?: string
  contactName?: string
  companyId?: string
  companyName?: string
  workspaceId?: string
  onSuccess: () => void
}

const STAGE_LABELS: Record<string, string> = {
  new: "New",
  qualified: "Qualified",
  proposal: "Proposal",
  negotiation: "Negotiation",
  closed_won: "Closed Won",
  closed_lost: "Closed Lost",
  appointment_scheduled: "Appointment Scheduled",
}

const STAGE_COLORS: Record<string, string> = {
  new: "bg-status-info-light text-status-info",
  qualified: "bg-status-info-light text-status-info",
  proposal: "bg-status-warning-light text-status-warning",
  negotiation: "bg-status-warning-light text-status-warning",
  closed_won: "bg-status-success-light text-status-success",
  closed_lost: "bg-status-danger-light text-status-danger",
  appointment_scheduled: "bg-status-purple-light text-status-purple",
}

export function AddDealSheet({
  open,
  onClose,
  contactId,
  contactName,
  companyId,
  workspaceId,
  onSuccess,
  language,
  dir,
}: AddDealSheetProps) {
  // Optional so the Deals module can keep mounting this sheet without passing either prop.
  const text = (value: string, params?: TranslationParams) => displayText({ language }, value, params)
  const [tab, setTab] = React.useState<Tab>("create")
  const [search, setSearch] = React.useState("")
  const [deals, setDeals] = React.useState<DealResult[]>([])
  const [loading, setLoading] = React.useState(false)
  const [selectedIds, setSelectedIds] = React.useState<string[]>([])
  const [saving, setSaving] = React.useState(false)
  const [showAll, setShowAll] = React.useState(false)

  // Fetch deals when on "existing" tab
  React.useEffect(() => {
    if (tab !== "existing" || !open) return
    const load = async () => {
      setLoading(true)
      const { data } = await dealsService.searchAll("", workspaceId)
      setDeals((data as DealResult[]) || [])
      setLoading(false)
    }
    load()
  }, [tab, open, workspaceId])

  // Live search filter
  const filtered = React.useMemo(() => {
    if (!search.trim()) return deals
    return deals.filter(d =>
      d.title.toLowerCase().includes(search.toLowerCase())
    )
  }, [deals, search])

  // Already-associated deals (already linked to THIS contact)
  const alreadyLinked = filtered.filter(d => d.contact_id === contactId)
  const recommendations = filtered.filter(d => d.contact_id !== contactId)
  const visibleRecommendations = showAll ? recommendations : recommendations.slice(0, 10)

  const toggleSelect = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  const handleSave = async () => {
    if (selectedIds.length === 0) return
    setSaving(true)
    try {
      await Promise.all(
        selectedIds.filter(id => contactId).map(dealId => dealsService.associateContact(dealId, contactId!, workspaceId!))
      )
      toast.success(
        selectedIds.length === 1
          ? text("Deal associated successfully")
          : text("{count} deals associated", { count: selectedIds.length })
      )
      onSuccess()
      onClose()
    } catch {
      toast.error(text("Failed to associate deal(s)"))
    } finally {
      setSaving(false)
    }
  }

  // For "Create new" tab — delegate entirely to CreateDealSheet
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            dir={dir}
            initial={{ x: dir === "rtl" ? "-100%" : "100%" }}
            animate={{ x: 0 }}
            exit={{ x: dir === "rtl" ? "-100%" : "100%" }}
            transition={{ type: "spring", bounce: 0, duration: 0.3 }}
            className="fixed inset-y-0 end-0 z-50 w-full sm:w-[480px] bg-background shadow-2xl flex flex-col"
          >
            {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="text-[16px] font-bold text-foreground">
            {tab === "create" ? text("Create Deal") : text("Add existing Deal")}
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded hover:bg-muted text-muted-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-border">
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
          <div className="flex-1 overflow-auto">
            <InlineCreateDealForm
              contactId={contactId}
              contactName={contactName}
              companyId={companyId}
              workspaceId={workspaceId}
              language={language}
              dir={dir}
              onSuccess={() => { onSuccess(); onClose() }}
              onCancel={onClose}
            />
          </div>
        ) : (
          <>
            {/* Search */}
            <div className="px-5 pt-4 pb-2">
              <div className="relative">
                <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  autoFocus
                  type="text"
                  placeholder={text("Search Deals")}
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-full ps-9 pe-4 py-2.5 text-[13px] border border-border rounded-full bg-muted/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
                />
              </div>
            </div>

            {/* Results */}
            <div className="flex-1 overflow-y-auto px-5 pb-4">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                   <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              ) : (
                <>
                  {alreadyLinked.length > 0 && (
                    <div className="mb-4">
                      <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wide mb-2">
                        {text("Already associated")}
                      </p>
                      {alreadyLinked.map(deal => (
                        <DealRow
                          key={deal.id}
                          deal={deal}
                          selected={false}
                          disabled
                          language={language}
                          onToggle={() => {}}
                        />
                      ))}
                    </div>
                  )}

                  {recommendations.length > 0 && (
                    <div>
                      <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wide mb-2">
                        {search ? text("Results") : text("Recommendations")}
                      </p>
                      {visibleRecommendations.map(deal => (
                        <DealRow
                          key={deal.id}
                          deal={deal}
                          selected={selectedIds.includes(deal.id)}
                          disabled={false}
                          language={language}
                          onToggle={() => toggleSelect(deal.id)}
                        />
                      ))}

                      {recommendations.length > 10 && (
                        <button
                          onClick={() => setShowAll(v => !v)}
                          className="mt-2 flex items-center gap-1 text-[13px] font-bold text-foreground hover:text-primary transition-colors"
                        >
                          {showAll ? (
                            <><ChevronUp className="w-3.5 h-3.5" /> {text("Show less")}</>
                          ) : (
                            <><ChevronDown className="w-3.5 h-3.5" /> {text("{count} items", { count: recommendations.length })}</>
                          )}
                        </button>
                      )}
                    </div>
                  )}

                  {!loading && recommendations.length === 0 && alreadyLinked.length === 0 && (
                    <p className="text-[13px] text-muted-foreground text-center py-10">
                      {search ? text("No deals match your search.") : text("No deals found.")}
                    </p>
                  )}
                </>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-4 border-t border-border flex items-center gap-3">
              <button
                onClick={handleSave}
                disabled={selectedIds.length === 0 || saving}
                className={cn(
                  "px-5 py-2 rounded text-[13px] font-semibold transition-colors",
                  selectedIds.length > 0 && !saving
                    ? "bg-accent text-primary-foreground hover:bg-destructive"
                    : "bg-muted text-muted-foreground cursor-not-allowed"
                )}
              >
                {saving ? text("Saving…") : text("Save")}
              </button>
              <button
                onClick={onClose}
                className="px-5 py-2 rounded text-[13px] font-semibold border border-border text-foreground hover:bg-accent transition-colors"
              >
                {text("Cancel")}
              </button>
            </div>
          </>
        )}
      </motion.div>
    </>
  )}
</AnimatePresence>
  )
}

// ─── Deal row ────────────────────────────────────────────────────────────────
function DealRow({
  deal,
  selected,
  disabled,
  language,
  onToggle,
}: {
  deal: DealResult
  selected: boolean
  disabled: boolean
  language?: string
  onToggle: () => void
}) {
  const stageKey = deal.stage?.toLowerCase().replace(/ /g, "_") || ""
  // The stage stays a code; only the badge prints a label, and an unknown stage prints as it arrived.
  // A built-in stage uses its deal-stage key (`stage.new` is feminine for a deal); the generic word
  // "New" serves other records.
  const stageLabel = STAGE_LABELS[stageKey]
    ? dealStageLabel(language ?? "en", stageKey, STAGE_LABELS[stageKey])
    : displayText({ language }, deal.stage ?? "—")
  const stageColor = STAGE_COLORS[stageKey] ?? "bg-muted text-foreground/70"

  return (
    <div
      onClick={disabled ? undefined : onToggle}
      className={cn(
        "flex items-center gap-3 py-2.5 px-2 rounded-md transition-colors",
        disabled
          ? "opacity-50 cursor-not-allowed"
          : "cursor-pointer hover:bg-accent"
      )}
    >
      <div className="shrink-0 text-muted-foreground/60">
        {disabled ? (
          <CheckSquare className="w-4 h-4 text-primary" />
        ) : selected ? (
          <CheckSquare className="w-4 h-4 text-primary" />
        ) : (
          <Square className="w-4 h-4" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-semibold text-foreground truncate">{deal.title}</p>
        <div className="flex items-center gap-2 mt-0.5">
          {deal.amount != null && (
            <span className="text-[11px] text-muted-foreground font-bold">
              ${deal.amount.toLocaleString(displayLanguage({ language }) === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US')}
            </span>
          )}
          <span className={cn("text-[10px] font-bold px-1.5 py-0.5 rounded", stageColor)}>
            {stageLabel}
          </span>
        </div>
      </div>
    </div>
  )
}

// ─── Inline create form ──────────────────────────────────────────────────────
// Embeds a configured create-deal form inline (avoids a second Sheet portal)
function InlineCreateDealForm({
  contactId,
  contactName,
  companyId,
  workspaceId,
  language,
  dir,
  onSuccess,
  onCancel,
}: {
  contactId?: string
  contactName?: string
  companyId?: string
  workspaceId?: string
  language?: string
  dir?: "ltr" | "rtl"
  onSuccess: () => void
  onCancel: () => void
}) {
  const resolvedLanguage = language ?? "en"
  const resolvedDir = displayDir({ language: resolvedLanguage, dir })
  const text = (value: string, params?: TranslationParams) => displayText({ language }, value, params)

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
  } = useConfiguredLayoutState("deal", undefined, workspaceId || null)

  const pipelineFieldId =
    layout.formFields.find((f) => f.id === "pipeline" || f.payload_key === "pipeline_id")?.id ??
    "pipeline"
  const stageFieldId =
    layout.formFields.find((f) => f.id === "deal_stage" || f.payload_key === "stage_id")?.id ??
    "deal_stage"

  const [pipelines, setPipelines] = React.useState<DealPipelineOption[]>([])
  const [stages, setStages] = React.useState<DealStageOption[]>([])
  const [owners, setOwners] = React.useState<DealOwnerOption[]>([])
  const [saving, setSaving] = React.useState(false)

  const fetchStages = React.useCallback(async (pipelineId: string) => {
    if (!pipelineId) return
    try {
      const { data } = await api.get<{ stages: DealStageOption[] }>("/pipeline-stages", {
        pipeline_id: pipelineId,
      })
      if (data?.stages) setStages(data.stages)
    } catch {
      // keep empty options if backend fails
    }
  }, [])

  React.useEffect(() => {
    if (!workspaceId) return
    let active = true
    Promise.all([
      api.get<{ pipelines: DealPipelineOption[] }>("/pipelines").catch(() => ({ data: null })),
      api.get<{ data: Profile[]; members?: Profile[] }>("/workspace/members").catch(() => ({ data: null })),
    ]).then(([pipelinesRes, membersRes]) => {
      if (!active) return
      const loadedPipelines = pipelinesRes.data?.pipelines ?? []
      setPipelines(loadedPipelines)
      if (loadedPipelines.length > 0) {
        const def = loadedPipelines.find((p) => p.is_default) || loadedPipelines[0]
        setValues((prev) =>
          prev[pipelineFieldId] ? prev : { ...prev, [pipelineFieldId]: def.id }
        )
        void fetchStages(def.id)
      }
      const list = membersRes.data?.members ?? membersRes.data?.data ?? []
      setOwners(
        list.map((m) => ({
          id: m.id,
          label: `${m.first_name || ""} ${m.last_name || ""}`.trim() || m.id,
        }))
      )
    })
    return () => {
      active = false
    }
  }, [workspaceId, fetchStages, setValues])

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
        if (typeof next === "string" && next) void fetchStages(next)
        setSubmitError(null)
        return
      }
      setFieldValue(fieldId, next)
    },
    [fetchStages, pipelineFieldId, setFieldErrors, setFieldValue, setSubmitError, setValues, stageFieldId]
  )

  const handleCreate = async (addAnother = false) => {
    if (!workspaceId || layout.loading || layout.loadError) return
    const ok = validateFields((field) =>
      formatRequiredLayoutFieldError("deal", field, resolvedLanguage)
    )
    if (!ok) return

    setSaving(true)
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
          probability: selectedStage?.probability ?? undefined,
          contact_id: contactId,
          company_id: companyId,
          workspace_id: workspaceId,
          form_layout_version: layout.version ?? undefined,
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
        toast.error(serviceErrorText(resolvedLanguage, error, text("Failed to create deal")))
        return
      }

      toast.success(text("Deal created"))
      if (addAnother) {
        const def = pipelines.find((p) => p.is_default) || pipelines[0]
        resetFormState({ [pipelineFieldId]: def?.id ?? "" })
        if (def) void fetchStages(def.id)
      } else {
        onSuccess()
      }
    } finally {
      setSaving(false)
    }
  }

  const canSubmit = Boolean(workspaceId) && !layout.loading && !layout.loadError && !saving

  return (
    <div className="p-6 space-y-5">
      {layout.canManage && (
        <div className="flex justify-end">
          <Link
            href="/deals/settings/form"
            className="text-[12px] text-primary hover:underline flex items-center gap-1"
          >
            {text("Edit this form")} <ExternalLink className="w-3 h-3" />
          </Link>
        </div>
      )}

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

        <ConfiguredDealFields
          fields={layout.formFields}
          values={values}
          onChange={handleFieldChange}
          errors={fieldErrors}
          pipelines={pipelines}
          stages={stages}
          owners={owners}
          language={resolvedLanguage}
          dir={resolvedDir}
        />
      </CreateFormLayoutGate>

      {contactName && (
        <div>
          <label className="block text-[13px] font-bold text-foreground mb-1">{text("Contact")}</label>
          <div className="px-3 py-2 text-[13px] border border-border rounded bg-muted/50 text-foreground">
            {contactName}
          </div>
        </div>
      )}

      <div className="pt-2 flex items-center gap-3 border-t border-border">
        <button
          type="button"
          onClick={() => void handleCreate(false)}
          disabled={!canSubmit}
          className={cn(
            "px-4 py-2 rounded text-[13px] font-semibold transition-colors",
            canSubmit
              ? "bg-primary text-primary-foreground hover:bg-primary/90"
              : "bg-muted text-muted-foreground cursor-not-allowed"
          )}
        >
          {saving ? text("Creating…") : text("Create")}
        </button>
        <button
          type="button"
          onClick={() => void handleCreate(true)}
          disabled={!canSubmit}
          className="px-4 py-2 rounded text-[13px] font-semibold border border-border text-foreground hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {text("Create and add another")}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded text-[13px] font-semibold border border-border text-foreground hover:bg-accent"
        >
          {text("Cancel")}
        </button>
      </div>
    </div>
  )
}
