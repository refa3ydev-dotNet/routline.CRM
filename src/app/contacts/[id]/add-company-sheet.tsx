"use client"

import React from "react"
import { X, Search, CheckSquare, Square, ChevronDown, ChevronUp, Loader2 } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { companiesService } from "@/services/companies"
import { contactsService } from "@/services/contacts"
import { ConfiguredAssociationCreateForm } from "@/components/crm/ConfiguredAssociationCreateForm"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { displayText, type CrmDisplayProps, type TranslationParams } from "@/lib/application-i18n"

type Tab = "create" | "existing"

interface CompanyResult {
  id: string
  name: string
  domain: string | null
}

interface AddCompanySheetProps extends CrmDisplayProps {
  open: boolean
  onClose: () => void
  contactId: string
  contactName?: string
  workspaceId?: string
  onSuccess: () => void
}

export function AddCompanySheet({
  open,
  onClose,
  contactId,
  contactName,
  workspaceId,
  onSuccess,
  language,
  dir,
}: AddCompanySheetProps) {
  // Optional so every other caller keeps the English/LTR sheet it had before this one was localized.
  const text = (value: string, params?: TranslationParams) => displayText({ language }, value, params)
  const [tab, setTab] = React.useState<Tab>("create")
  const [search, setSearch] = React.useState("")
  const [companies, setCompanies] = React.useState<CompanyResult[]>([])
  const [loading, setLoading] = React.useState(false)
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [showAll, setShowAll] = React.useState(false)

  // Fetch companies when on "existing" tab
  React.useEffect(() => {
    if (tab !== "existing" || !open) return
    const load = async () => {
      if (!workspaceId) return
      setLoading(true)
      const { data } = await companiesService.getAll({ 
        search: "", 
        workspace_id: workspaceId,
        limit: 100 
      })
      setCompanies((data as CompanyResult[]) || [])
      setLoading(false)
    }
    load()
  }, [tab, open, workspaceId])

  // Live search filter
  const filtered = React.useMemo(() => {
    if (!search.trim()) return companies
    return companies.filter(c =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.domain?.toLowerCase().includes(search.toLowerCase())
    )
  }, [companies, search])

  const visibleCompanies = showAll ? filtered : filtered.slice(0, 10)

  const handleSaveExisting = async () => {
    if (!selectedId) return
    setSaving(true)
    try {
      const { error } = await contactsService.update(contactId, {
        company_id: selectedId
      }, workspaceId!)
      if (error) throw error
      toast.success(text("Company associated successfully"))
      onSuccess()
      onClose()
    } catch {
      toast.error(text("Failed to associate company"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <AnimatePresence mode="wait">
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
                {tab === "create" ? text("Create Company") : text("Add existing Company")}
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
              <ConfiguredAssociationCreateForm
                objectType="company"
                workspaceId={workspaceId}
                language={language}
                dir={dir}
                createButtonLabel={text("Create Company")}
                createFailureMessage={text("Failed to create company")}
                associateFailureMessage={text("Company created but failed to associate with contact")}
                successMessage={text("Company created and associated")}
                companyNamePlaceholder="e.g. Acme Corp"
                onAssociate={(createdId) =>
                  contactsService.update(contactId, { company_id: createdId }, workspaceId!)
                }
                onSuccess={onSuccess}
                onCancel={onClose}
              />
            ) : (
              <>
                {/* Search */}
                <div className="px-5 pt-4 pb-2">
                  <div className="relative">
                    <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                      autoFocus
                      type="text"
                      placeholder={text("Search Companies")}
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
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
                      <div>
                        <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wide mb-2 mt-2">
                          {search ? text("Results") : text("Recent Companies")}
                        </p>
                        {visibleCompanies.map((company) => (
                          <CompanyRow
                            key={company.id}
                            company={company}
                            selected={selectedId === company.id}
                            onToggle={() => setSelectedId(company.id)}
                          />
                        ))}

                        {filtered.length > 10 && (
                          <button
                            onClick={() => setShowAll((v) => !v)}
                            className="mt-2 flex items-center gap-1 text-[13px] font-bold text-foreground hover:text-primary transition-colors"
                          >
                            {showAll ? (
                              <>
                                <ChevronUp className="w-3.5 h-3.5" /> {text("Show less")}
                              </>
                            ) : (
                              <>
                                <ChevronDown className="w-3.5 h-3.5" /> {text("{count} items", { count: filtered.length })}
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      {!loading && filtered.length === 0 && (
                        <p className="text-[13px] text-muted-foreground text-center py-10">
                          {search ? text("No companies match your search.") : text("No companies found.")}
                        </p>
                      )}
                    </>
                  )}
                </div>

                {/* Footer */}
                <div className="px-5 py-4 border-t border-border flex items-center gap-3">
                  <button
                    onClick={handleSaveExisting}
                    disabled={!selectedId || saving}
                    className={cn(
                      "px-5 py-2 rounded text-[13px] font-semibold transition-colors",
                      selectedId && !saving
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

function CompanyRow({
  company,
  selected,
  onToggle,
}: {
  company: CompanyResult
  selected: boolean
  onToggle: () => void
}) {
  return (
    <div
      onClick={onToggle}
      className={cn(
        "flex items-center gap-3 py-2.5 px-2 rounded-md cursor-pointer transition-colors hover:bg-accent",
        selected && "bg-muted/50"
      )}
    >
      <div className="shrink-0 text-muted-foreground/60">
        {selected ? (
          <CheckSquare className="w-4 h-4 text-primary" />
        ) : (
          <Square className="w-4 h-4" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-semibold text-foreground truncate">{company.name}</p>
        {company.domain && (
          <p className="text-[11px] text-muted-foreground truncate">{company.domain}</p>
        )}
      </div>
    </div>
  )
}
