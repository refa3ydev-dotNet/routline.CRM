"use client"

import React from "react"
import { X, Search, CheckSquare, Square, ChevronDown, ChevronUp, Loader2 } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { contactsService } from "@/services/contacts"
import { ConfiguredAssociationCreateForm } from "@/components/crm/ConfiguredAssociationCreateForm"
import { toast } from "sonner"
import { serviceErrorText } from "@/lib/service-error"
import { cn } from "@/lib/utils"
import { displayText, type CrmDisplayProps, type TranslationParams } from "@/lib/application-i18n"

type Tab = "create" | "existing"

interface ContactResult {
  id: string
  first_name: string
  last_name: string
  email: string | null
  /** Version of the contact as listed; the link is written to the contact with it as If-Match. */
  version?: string
}

interface AddContactSheetProps extends CrmDisplayProps {
  open: boolean
  onClose: () => void
  companyId: string
  companyName?: string
  workspaceId?: string
  onSuccess: () => void
}

export function AddContactSheet({
  open,
  onClose,
  companyId,
  companyName,
  workspaceId,
  onSuccess,
  language,
  dir,
}: AddContactSheetProps) {
  // Optional so every other caller keeps the English/LTR sheet it had before this one was localized.
  const text = (value: string, params?: TranslationParams) => displayText({ language }, value, params)
  const [tab, setTab] = React.useState<Tab>("create")
  const [search, setSearch] = React.useState("")
  const [contacts, setContacts] = React.useState<ContactResult[]>([])
  const [loading, setLoading] = React.useState(false)
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [showAll, setShowAll] = React.useState(false)

  // Fetch contacts when on "existing" tab
  React.useEffect(() => {
    if (tab !== "existing" || !open) return
    const load = async () => {
      if (!workspaceId) return
      setLoading(true)
      const { data } = await contactsService.getAll({
        search: "",
        workspace_id: workspaceId,
        limit: 100
      })
      setContacts((data as ContactResult[]) || [])
      setLoading(false)
    }
    load()
  }, [tab, open, workspaceId])

  // Live search filter
  const filtered = React.useMemo(() => {
    if (!search.trim()) return contacts
    return contacts.filter(c =>
      `${c.first_name} ${c.last_name}`.toLowerCase().includes(search.toLowerCase()) ||
      c.email?.toLowerCase().includes(search.toLowerCase())
    )
  }, [contacts, search])

  const visibleContacts = showAll ? filtered : filtered.slice(0, 10)

  // The company link lives on the contact (company_id): it is written to the contact with the version
  // the user picked, so a newer change to that contact answers 412 instead of being overwritten.
  const linkContact = (contactId: string, version: string | undefined) =>
    contactsService.update(contactId, { company_id: companyId }, workspaceId,
      { ifMatch: version ? `"${version}"` : undefined })

  const handleSaveExisting = async () => {
    const selected = contacts.find(c => c.id === selectedId)
    if (!selected) return
    setSaving(true)
    try {
      const { error } = await linkContact(selected.id, selected.version)
      if (error) {
        toast.error(serviceErrorText(language ?? "en", error, text("Failed to associate contact")))
        return
      }
      toast.success(text("Contact associated successfully"))
      onSuccess()
      onClose()
    } catch {
      toast.error(text("Failed to associate contact"))
    } finally {
      setSaving(false)
    }
  }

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
                {tab === "create" ? text("Create Contact") : text("Add existing Contact")}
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
                objectType="contact"
                workspaceId={workspaceId}
                language={language}
                dir={dir}
                createButtonLabel={text("Create Contact")}
                createFailureMessage={text("Failed to create contact")}
                associateFailureMessage={text("Contact created but failed to associate with company")}
                successMessage={text("Contact created and associated")}
                onAssociate={async (createdId) => {
                  // A new contact's version comes from reading it back, then the link is written with it.
                  const created = await contactsService.getById(createdId, workspaceId)
                  if (created.error || !created.data) return { error: created.error ?? new Error("Contact not found") }
                  return linkContact(createdId, created.data.version)
                }}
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
                      placeholder={text("Search Contacts")}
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
                      <div>
                        <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wide mb-2 mt-2">
                          {search ? text("Results") : text("Recent Contacts")}
                        </p>
                        {visibleContacts.map(contact => (
                          <ContactRow
                            key={contact.id}
                            contact={contact}
                            selected={selectedId === contact.id}
                            onToggle={() => setSelectedId(contact.id)}
                          />
                        ))}

                        {filtered.length > 10 && (
                          <button
                            onClick={() => setShowAll(v => !v)}
                            className="mt-2 flex items-center gap-1 text-[13px] font-bold text-foreground hover:text-primary transition-colors"
                          >
                            {showAll ? (
                              <><ChevronUp className="w-3.5 h-3.5" /> {text("Show less")}</>
                            ) : (
                              <><ChevronDown className="w-3.5 h-3.5" /> {text("{count} items", { count: filtered.length })}</>
                            )}
                          </button>
                        )}
                      </div>

                      {!loading && filtered.length === 0 && (
                        <p className="text-[13px] text-muted-foreground text-center py-10">
                          {search ? text("No contacts match your search.") : text("No contacts found.")}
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

function ContactRow({
  contact,
  selected,
  onToggle,
}: {
  contact: ContactResult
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
        <p className="text-[13px] font-semibold text-foreground truncate">{contact.first_name} {contact.last_name}</p>
        {contact.email && (
          <p className="text-[11px] text-muted-foreground truncate">{contact.email}</p>
        )}
      </div>
    </div>
  )
}
