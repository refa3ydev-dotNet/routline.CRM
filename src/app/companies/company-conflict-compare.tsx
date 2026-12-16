"use client"

import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { companiesService } from "@/services/companies"
import type { PropertyHistoryEntry } from "@/services/propertyHistory"
import { serviceErrorText } from "@/lib/service-error"
import { displayDir, displayText, type CrmDisplayProps } from "@/lib/application-i18n"

/** One refused company save to compare: the unsaved value against what is stored now. */
export interface CompanyCompareRequest {
  companyId: string
  workspaceId: string
  /** The company field or custom-field key the save tried to change. */
  field: string
  /** The field's caption as the page shows it (already in the user's language). */
  label: string
  draft: string | number | boolean | null | undefined
  /** Reads the company again on the page that refused the save; its editor keeps the draft. */
  onReload: () => void
}

type Listener = (request: CompanyCompareRequest) => void
const listeners = new Set<Listener>()

/** True while a company page has mounted the dialog that answers `openCompanyCompare`. */
export function canCompareCompany(): boolean {
  return listeners.size > 0
}

/** Opens the comparison on the mounted host; does nothing on a page without one. */
export function openCompanyCompare(request: CompanyCompareRequest): void {
  for (const listener of listeners) listener(request)
}

const SYSTEM_FIELDS = new Set(["name", "domain", "industry", "size", "phone", "lifecycle_stage", "owner_id",
  "city", "state", "country", "postal_code", "employee_count", "annual_revenue", "time_zone", "linkedin_url",
  "description", "website", "address"])

/** Captions the company pages already translate; other fields read as their key, spaced. */
const CAPTIONS: Record<string, string> = {
  name: "Company name", domain: "Company domain name", industry: "Industry", size: "Size", phone: "Phone number",
  lifecycle_stage: "Lifecycle stage", owner_id: "Company owner", city: "City", postal_code: "Postal code",
  description: "Description", employee_count: "Number of employees",
}

/** The caption to name `field` by in the comparison, in the user's language where one exists. */
export function companyFieldCaption(text: (value: string) => string, field: string): string {
  const caption = CAPTIONS[field]
  return caption ? text(caption) : field.replace(/_/g, " ")
}

/**
 * The one field a refused patch tried to change and the value it carried. A custom field is sent
 * inside the whole `custom_fields` object, so the field is the key whose value differs from the
 * company as the page showed it.
 */
export function companyCompareTarget(patch: Record<string, unknown>, current?: Record<string, unknown> | null):
  { field: string; draft: string | number | boolean | null | undefined } | null {
  const first = Object.entries(patch)[0]
  if (!first) return null
  const [key, value] = first
  const plain = (v: unknown) => v === null || ["string", "number", "boolean"].includes(typeof v) ? v as string | number | boolean | null : undefined
  if (key !== "custom_fields" || !value || typeof value !== "object") return { field: key, draft: plain(value) }
  const before = (current?.custom_fields ?? {}) as Record<string, unknown>
  const changed = Object.entries(value as Record<string, unknown>).find(([k, v]) => JSON.stringify(before[k]) !== JSON.stringify(v))
  return changed ? { field: changed[0], draft: plain(changed[1]) } : null
}

function shown(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null
  return typeof value === "object" ? JSON.stringify(value) : String(value)
}

/** The stored value of `field`: a column of the company, else one of its custom fields. */
function storedValue(company: Record<string, unknown>, field: string): unknown {
  if (SYSTEM_FIELDS.has(field) || field in company) return company[field]
  const custom = company.custom_fields
  return custom && typeof custom === "object" ? (custom as Record<string, unknown>)[field] : undefined
}

/** The newest history entry that changed `field`; custom fields are recorded inside one `custom_fields` entry. */
function latestChange(entries: PropertyHistoryEntry[], field: string): PropertyHistoryEntry | null {
  for (const entry of entries) {
    if (entry.property_key === field) return entry
    if (entry.property_key !== "custom_fields" || SYSTEM_FIELDS.has(field)) continue
    try {
      const after = JSON.parse(entry.changed_to) as Record<string, unknown> | null
      if (after && typeof after === "object" && field in after) return { ...entry, changed_to_display: shown(after[field]) ?? "" }
    } catch {
      // A value that is not a JSON object cannot hold this field.
    }
  }
  return null
}

type Loaded =
  | { state: "loading" }
  | { state: "failed"; message: string }
  | { state: "ready"; saved: string | null; newest: PropertyHistoryEntry | null; newestFields: string; change: PropertyHistoryEntry | null }

/**
 * The comparison a version conflict offers (C3): the value the user tried to save beside the value
 * stored now, and who saved it and when. Nothing is written from here; Reload adopts the newer
 * version so the draft, still in its field, can be saved on purpose.
 */
export function CompanyConflictCompareHost({ language, dir }: CrmDisplayProps) {
  const display: CrmDisplayProps = { language, dir }
  const text = (value: string, params?: Record<string, string | number>) => displayText(display, value, params)
  const [request, setRequest] = React.useState<CompanyCompareRequest | null>(null)
  const [loaded, setLoaded] = React.useState<Loaded>({ state: "loading" })
  const [attempt, setAttempt] = React.useState(0)

  React.useEffect(() => {
    // Each opening starts from "loading", so a previous comparison is never shown for this one.
    const listener: Listener = (next) => { setRequest(next); setLoaded({ state: "loading" }); setAttempt(a => a + 1) }
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  }, [])

  React.useEffect(() => {
    if (!request) return
    const controller = new AbortController()
    ;(async () => {
      const [record, history] = await Promise.all([
        companiesService.getById(request.companyId, request.workspaceId),
        companiesService.history(request.companyId, { limit: 20, signal: controller.signal }),
      ])
      if (controller.signal.aborted) return
      const failure = record.error ?? (record.data ? null : { message: "" })
      if (failure) {
        setLoaded({ state: "failed", message: serviceErrorText(language ?? "en", record.error, text("Could not read the saved value.")) ?? text("Could not read the saved value.") })
        return
      }
      const company = record.data as unknown as Record<string, unknown>
      setLoaded({
        state: "ready",
        saved: shown(storedValue(company, request.field)),
        // History is a courtesy here: without it the saved value is still shown, just without who/when.
        newest: history.error ? null : history.data?.entries[0] ?? null,
        // One save yields one entry per changed field, all with the save's id.
        newestFields: history.error ? "" : (history.data?.entries ?? [])
          .filter((entry, _i, all) => entry.id === all[0].id)
          .map(entry => entry.property_label || entry.property_key).join(", "),
        change: history.error ? null : latestChange(history.data?.entries ?? [], request.field),
      })
    })().catch(() => {
      if (!controller.signal.aborted) setLoaded({ state: "failed", message: text("Could not read the saved value.") })
    })
    return () => controller.abort()
    // `attempt` re-reads on Retry and on a second comparison of the same field.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request, attempt])

  const close = () => setRequest(null)
  const draft = shown(request?.draft)
  const dateLocale = language === "ar" ? "ar-EG-u-nu-latn" : undefined

  return (
    <Dialog open={request !== null} onOpenChange={(open) => { if (!open) close() }}>
      <DialogContent className="max-w-[520px]" dir={displayDir(display)}>
        <DialogHeader>
          <DialogTitle>{text("Compare with the saved value")}</DialogTitle>
          <DialogDescription>
            {text("This company was saved by someone else after you started editing. Your value for {field} has not been saved.", { field: request?.label ?? "" })}
          </DialogDescription>
        </DialogHeader>
        {loaded.state === "loading" ? (
          <p className="text-[13px] text-muted-foreground py-4 text-center" role="status">{text("Loading...")}</p>
        ) : loaded.state === "failed" ? (
          <div className="py-4 text-center space-y-3" role="alert">
            <p className="text-[13px] text-destructive">{loaded.message}</p>
            <Button variant="outline" size="sm" onClick={() => { setLoaded({ state: "loading" }); setAttempt(a => a + 1) }}>{text("Retry")}</Button>
          </div>
        ) : (
          <dl className="grid grid-cols-2 gap-3 text-[13px]" data-testid="company-conflict-compare">
            <div className="rounded border border-destructive/40 p-3">
              <dt className="text-muted-foreground">{text("Your unsaved value")}</dt>
              <dd className="mt-1 font-medium break-words"><bdi>{draft ?? text("(empty)")}</bdi></dd>
            </div>
            <div className="rounded border border-border p-3">
              <dt className="text-muted-foreground">{text("Saved value now")}</dt>
              <dd className="mt-1 font-medium break-words"><bdi>{loaded.saved ?? text("(empty)")}</bdi></dd>
              <dd className="mt-2 text-[12px] text-muted-foreground">
                {loaded.change
                  ? text("Changed by {name} on {date}", {
                      name: loaded.change.changed_by || text("System"),
                      date: new Date(loaded.change.changed_at).toLocaleString(dateLocale),
                    })
                  : text("Not changed in the recent saves.")}
              </dd>
            </div>
          </dl>
        )}
        {loaded.state === "ready" && loaded.newest && loaded.newest.id !== loaded.change?.id && (
          // The version belongs to the whole company: the newer save may have changed other fields only.
          <p className="text-[12px] text-muted-foreground" data-testid="company-conflict-newest">
            {text("The newer save by {name} on {date} changed {fields}.", {
              name: loaded.newest.changed_by || text("System"),
              date: new Date(loaded.newest.changed_at).toLocaleString(dateLocale),
              fields: loaded.newestFields,
            })}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={close}>{text("Close")}</Button>
          <Button onClick={() => { request?.onReload(); close() }} disabled={loaded.state === "loading"}>
            {text("Reload")}
          </Button>
        </DialogFooter>
        <p className="text-[12px] text-muted-foreground">
          {text("Reload keeps your value in its field. Press Enter there to save it over the newer value, or Esc to keep the saved one.")}
        </p>
      </DialogContent>
    </Dialog>
  )
}
