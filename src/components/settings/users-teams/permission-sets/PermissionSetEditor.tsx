"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { AlertTriangle, ChevronLeft, Loader2, RefreshCw, ShieldAlert, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { useEffectivePermissions } from "@/hooks/use-effective-permissions"
import { settingsFill, type SettingsKey } from "@/lib/settings-i18n"
import {
  PermissionSetApiError, permissionSetsService, ruleKey, toRuleList,
  type AssignMembersInput, type CreatePermissionSetInput, type PermissionCatalog,
  type PermissionPreview, type PermissionRule, type PermissionSetDetail, type PermissionSetMember,
  type UpdatePermissionSetInput,
} from "@/services/permission-sets"
import { PermissionSetAccessTab } from "./PermissionSetAccessTab"
import { PermissionSetReviewTab, type ReviewRequest } from "./PermissionSetReviewTab"
import { PermissionSetUsersTab, type PendingAddition } from "./PermissionSetUsersTab"

type TabKey = "access" | "review" | "users"

const TABS: { key: TabKey; labelKey: SettingsKey }[] = [
  { key: "access", labelKey: "pset.tab.access" },
  { key: "review", labelKey: "pset.tab.review" },
  { key: "users", labelKey: "pset.tab.users" },
]

const ASSIGNED_PAGE_SIZE = 25

interface Snapshot {
  /** Serialized draft requests, so a changed draft can never be saved as reviewed. */
  key: string
  revision: number
  requests: ReviewRequest[]
  preview: PermissionPreview | null
}

interface Props {
  setId?: string
  onBack: () => void
  onCreated?: (id: string) => void
}

export function PermissionSetEditor({ setId, onBack, onCreated }: Props) {
  const { t, dir } = useSettingsLanguage()
  const { canManage, loaded: permissionsLoaded, memberId } = useEffectivePermissions()
  const readOnly = !canManage

  const [tab, setTab] = useState<TabKey>("access")
  const [catalog, setCatalog] = useState<PermissionCatalog | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [detail, setDetail] = useState<PermissionSetDetail | null>(null)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [setVersion, setSetVersion] = useState<string | null>(null)
  const [assigned, setAssigned] = useState<PermissionSetMember[]>([])
  const [assignedTotal, setAssignedTotal] = useState(0)
  // Paging lives here so a removal picked on one page survives moving to the next.
  const [assignedQuery, setAssignedQuery] = useState({ search: "", page: 0 })
  const [assignedLoading, setAssignedLoading] = useState(!!setId)
  const [assignedError, setAssignedError] = useState<string | null>(null)
  const [removals, setRemovals] = useState<PermissionSetMember[]>([])
  const [additions, setAdditions] = useState<PendingAddition[]>([])
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [reviewing, setReviewing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [conflict, setConflict] = useState<{ message: string; code: string | null } | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const loadAssigned = useCallback(async () => {
    if (!setId) return
    setAssignedLoading(true)
    try {
      const result = await permissionSetsService.members(setId, {
        search: assignedQuery.search || undefined, sort: "name", order: "asc",
        page: assignedQuery.page, page_size: ASSIGNED_PAGE_SIZE,
      })
      setAssigned(result.data)
      setAssignedTotal(result.total)
      setAssignedError(null)
      // A save can empty the page that was open; fall back instead of showing nothing.
      if (result.data.length === 0 && result.total > 0 && assignedQuery.page > 0)
        setAssignedQuery(previous => ({ ...previous, page: 0 }))
    } catch (failure) {
      setAssigned([])
      setAssignedTotal(0)
      setAssignedError(failure instanceof Error ? failure.message : t("pset.err.assigned"))
    } finally {
      setAssignedLoading(false)
    }
  }, [setId, assignedQuery, t])

  const searchAssigned = useCallback((term: string) => {
    setAssignedQuery(previous =>
      previous.search === term && previous.page === 0 ? previous : { search: term, page: 0 })
  }, [])

  const pageAssigned = useCallback((page: number) => {
    setAssignedQuery(previous => previous.page === page ? previous : { ...previous, page })
  }, [])

  // The whole member row is kept, not just its id: the removal request needs the policy version
  // that was reviewed, and the row may not be on the page anymore when the review happens.
  const toggleRemove = useCallback((member: PermissionSetMember) => {
    setRemovals(previous => previous.some(entry => entry.member_id === member.member_id)
      ? previous.filter(entry => entry.member_id !== member.member_id)
      : [...previous, member])
  }, [])

  const loadSet = useCallback(async () => {
    if (!setId) return
    try {
      const set = await permissionSetsService.get(setId)
      setDetail(set)
      setSetVersion(set.version)
      setName(set.name)
      setDescription(set.description)
      setDraft(Object.fromEntries(set.rules.map(rule => [ruleKey(rule.resource, rule.action), rule.scope])))
      setLoadError(null)
    } catch (failure) {
      setLoadError(failure instanceof Error ? failure.message : t("pset.err.set"))
    }
  }, [setId, t])

  useEffect(() => {
    let active = true
    permissionSetsService.catalog()
      .then(value => { if (active) setCatalog(value) })
      .catch((failure: unknown) => {
        if (active) setLoadError(failure instanceof Error ? failure.message : t("pset.err.catalog"))
      })
    return () => { active = false }
  }, [t])

  useEffect(() => { loadSet() }, [loadSet])
  useEffect(() => { loadAssigned() }, [loadAssigned])

  const memberNames = useMemo(() => {
    const names: Record<string, string> = {}
    for (const member of assigned) names[member.member_id] = member.name
    for (const removal of removals) names[removal.member_id] = removal.name
    for (const addition of additions) names[addition.member.member_id] = addition.member.name
    return names
  }, [assigned, removals, additions])

  const removedIds = useMemo(() => removals.map(member => member.member_id), [removals])

  // Every write (set update or assignment) bumps the workspace authorization revision, so a
  // second request could only succeed with a revision the reviewer never saw. Each save therefore
  // carries exactly one reviewed request.
  const rulesChanged = useMemo(() => {
    if (!setId) return true
    if (!detail) return false
    const ordered = (list: { resource: string; action: string; scope: string }[]) =>
      [...list].sort((a, b) => `${a.resource}:${a.action}`.localeCompare(`${b.resource}:${b.action}`))
    return JSON.stringify(ordered(detail.rules)) !== JSON.stringify(ordered(toRuleList(draft))) ||
      name.trim() !== detail.name || description.trim() !== detail.description
  }, [detail, draft, name, description, setId])

  const assignmentChanged = setId !== undefined && removals.length + additions.length > 0

  const buildRequests = useCallback((revision: number, version: string | null): ReviewRequest[] => {
    if (!catalog) return []
    const rules = toRuleList(draft)
    const cleanName = name.trim()
    const cleanDescription = description.trim()
    const changes = [
      ...removals.map(member => ({
        member_id: member.member_id,
        expected_permission_version: member.permission_version,
        add: false,
      })),
      ...additions.map(addition => ({
        member_id: addition.member.member_id,
        expected_permission_version: addition.policy.permission_version,
        add: true,
      })),
    ]

    if (!setId) {
      const body: CreatePermissionSetInput = {
        name: cleanName,
        description: cleanDescription,
        catalog_version: catalog.catalog_version,
        rules,
        members: additions.map(addition => ({
          member_id: addition.member.member_id,
          expected_permission_version: addition.policy.permission_version,
        })),
        expected_authorization_revision: revision,
      }
      return [{ method: "POST", path: "/settings/permission-sets", ifMatch: null, body }]
    }

    const tag = version === null ? null : `"${version}"`
    // The assignment is reviewed against the version and revision it will send; when the rules
    // also changed those values move on save, so the member changes wait for their own review.
    if (rulesChanged) {
      const body: UpdatePermissionSetInput = {
        name: cleanName,
        description: cleanDescription,
        catalog_version: catalog.catalog_version,
        rules,
        expected_authorization_revision: revision,
      }
      return [{ method: "PUT", path: `/settings/permission-sets/${setId}`, ifMatch: tag, body }]
    }
    if (changes.length > 0) {
      const assignment: AssignMembersInput = { expected_authorization_revision: revision, changes }
      return [{
        method: "POST",
        path: `/settings/permission-sets/${setId}/assignments`,
        ifMatch: tag,
        body: assignment,
      }]
    }
    return []
  }, [catalog, draft, name, description, removals, additions, setId, rulesChanged])

  const reviewedMatchesDraft = snapshot !== null &&
    JSON.stringify(buildRequests(snapshot.revision, setVersion)) === snapshot.key
  const canSave = canManage && snapshot !== null && reviewedMatchesDraft &&
    name.trim().length > 0 && snapshot.requests.length > 0

  const openReview = async () => {
    setTab("review")
    if (!catalog) return
    setReviewing(true)
    try {
      const rules = toRuleList(draft)
      // Preview only what this save does. A rules update leaves the assignments exactly as they
      // are, so it applies to the members already assigned - never to the pending additions or
      // removals, which a later save owns.
      const plans: { memberIds: string[]; rules: PermissionRule[] }[] = []
      if (!setId) {
        if (additions.length > 0)
          plans.push({ memberIds: additions.map(addition => addition.member.member_id), rules })
      } else if (rulesChanged) {
        if (assigned.length > 0)
          plans.push({ memberIds: assigned.map(member => member.member_id), rules })
      } else {
        if (additions.length > 0)
          plans.push({ memberIds: additions.map(addition => addition.member.member_id), rules })
        // Members being removed are evaluated without this set, so the review shows the denial
        // this request produces instead of hiding them.
        if (removals.length > 0)
          plans.push({ memberIds: removedIds, rules: [] })
      }
      const results = await Promise.all(plans.map(plan => permissionSetsService.preview({
        catalog_version: catalog.catalog_version,
        permission_set_id: setId ?? null,
        rules: plan.rules,
        member_ids: plan.memberIds,
      })))
      // Two halves evaluated against different revisions would show a decision nobody saves.
      if (new Set(results.map(result => result.authorization_revision)).size > 1) {
        setSnapshot(null)
        setConflict({ message: t("pset.stale"), code: "review_stale" })
        return
      }
      const preview = results.length > 0
        ? {
          authorization_revision: results[0].authorization_revision,
          members: results.flatMap(result => result.members),
        }
        : null
      // The preview reports the revision it was computed against; that is the one the reviewer
      // is looking at. Nothing re-reads it afterwards.
      const revision = preview
        ? preview.authorization_revision
        : (await permissionSetsService.currentPermissions()).authorization_revision
      const requests = buildRequests(revision, setVersion)
      setSnapshot({ key: JSON.stringify(requests), revision, requests, preview })
      setConflict(null)
    } catch (failure) {
      if (failure instanceof PermissionSetApiError && (failure.isStale || failure.status === 428))
        setConflict({ message: failure.message, code: failure.code })
      else toast.error(failure instanceof Error ? failure.message : t("pset.err.prepare"))
    } finally {
      setReviewing(false)
    }
  }

  /**
   * Adopts the server state after a 409/412. The reviewed tag and revision are dropped, never
   * refreshed in place, so the next save needs a new review.
   */
  const reload = async () => {
    setConflict(null)
    setSnapshot(null)
    setRemovals([])
    setAdditions([])
    await Promise.all([loadSet(), loadAssigned()])
  }

  const applyDetail = (updated: PermissionSetDetail) => {
    setDetail(updated)
    setSetVersion(updated.version)
    setName(updated.name)
    setDescription(updated.description)
    setDraft(Object.fromEntries(updated.rules.map(rule => [ruleKey(rule.resource, rule.action), rule.scope])))
  }

  const save = async () => {
    if (!snapshot || !canSave) return
    setSaving(true)
    setConflict(null)
    try {
      const requests = buildRequests(snapshot.revision, setVersion)
      if (JSON.stringify(requests) !== snapshot.key) {
        toast.error(t("pset.draftChangedSave"))
        return
      }
      const request = requests[0]
      if (!setId) {
        const created = await permissionSetsService.create(request.body as CreatePermissionSetInput)
        toast.success(settingsFill(t("pset.created"), { name: created.name }))
        setSnapshot(null)
        if (onCreated) onCreated(created.id)
        else await loadSet()
        return
      }
      if (request.method === "PUT") {
        const updated = await permissionSetsService.update(setId,
          request.body as UpdatePermissionSetInput, request.ifMatch!)
        applyDetail(updated)
        if (assignmentChanged) {
          // The update moved the version and the revision, so the member changes need the new
          // values and a review of their own; nothing is silently re-tagged here. Every assigned
          // member's policy version moved too, so the removal targets are re-read before the next
          // review sends them.
          const refreshed = await Promise.all(removals.map(async target => {
            try {
              const policy = await permissionSetsService.memberPolicy(target.member_id)
              return { ...target, permission_version: policy.permission_version }
            } catch {
              return target
            }
          }))
          setRemovals(refreshed)
          setSnapshot(null)
          setTab("users")
          toast.success(t("pset.rulesSaved"))
          await loadAssigned()
          return
        }
        setSnapshot(null)
        setRemovals([])
        setAdditions([])
        toast.success(t("pset.saved"))
        return
      }
      const saved = await permissionSetsService.assign(setId,
        request.body as AssignMembersInput, request.ifMatch!)
      applyDetail(saved)
      setSnapshot(null)
      setRemovals([])
      setAdditions([])
      toast.success(t("pset.membersSaved"))
      setTab("users")
      await loadAssigned()
    } catch (failure) {
      if (failure instanceof PermissionSetApiError && (failure.isStale || failure.status === 428))
        setConflict({ message: failure.message, code: failure.code })
      else toast.error(failure instanceof Error ? failure.message : t("pset.err.save"))
    } finally {
      setSaving(false)
    }
  }

  const removeSet = async () => {
    if (!setId || setVersion === null) return
    setSaving(true)
    try {
      await permissionSetsService.remove(setId, `"${setVersion}"`)
      toast.success(t("pset.deleted"))
      onBack()
    } catch (failure) {
      if (failure instanceof PermissionSetApiError && (failure.isStale || failure.status === 428))
        setConflict({ message: failure.message, code: failure.code })
      else toast.error(failure instanceof Error ? failure.message : t("pset.err.delete"))
    } finally {
      setSaving(false)
      setDeleteOpen(false)
    }
  }

  if (loadError) {
    return (
      <div className="p-8">
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-6">
          <p className="font-medium text-destructive">{t('pset.openFailedTitle')}</p>
          <p className="mt-1 text-sm">{loadError}</p>
          <Button variant="outline" className="mt-4" onClick={onBack}>{t('pset.backToSets')}</Button>
        </div>
      </div>
    )
  }

  if (!catalog || !permissionsLoaded || (setId && !detail)) {
    return (
      <div className="p-8 space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  const warnings: string[] = []
  if (rulesChanged && toRuleList(draft).length === 0)
    warnings.push(t('pset.warn.nothingGranted'))
  if (!setId && additions.length === 0)
    warnings.push(t('pset.warn.noMembers'))
  if (setId && removals.length > 0)
    warnings.push(t('pset.warn.removingLast'))
  const pendingAssignment = rulesChanged && assignmentChanged
  // A rules-only save does not send the member changes on screen; they get their own review.
  const deferredRemovalIds = setId && rulesChanged ? removedIds : []
  // Only the assignment request removes people. A rules-only request keeps them assigned, so it
  // must not label them as denied by this save.
  const reviewedRemovalIds = setId && rulesChanged ? [] : removedIds
  const previewNote = setId && rulesChanged && assignedTotal > 0
    ? settingsFill(t('pset.previewNote'), {
      shown: String(assigned.length), total: String(assignedTotal),
    })
    : null

  return (
    <div className="bg-background min-h-full">
      <div className="sticky top-0 z-10 bg-background border-b">
        <div className="flex items-center justify-between gap-4 px-6 py-3">
          <button onClick={onBack} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" /> {t('pset.back')}
          </button>
          <div className="flex-1 max-w-[520px]">
            <Label htmlFor="permission-set-name" className="sr-only">{t('pset.name')}</Label>
            <Input
              id="permission-set-name"
              aria-label={t('pset.name')}
              placeholder={t('pset.name')}
              value={name}
              disabled={readOnly}
              onChange={event => setName(event.target.value)}
              className="font-medium"
            />
          </div>
          <div className="flex items-center gap-2">
            {setId && !readOnly && (
              <Button variant="outline" size="sm" onClick={() => setDeleteOpen(true)} disabled={saving}>
                <Trash2 className="h-4 w-4 me-1" /> {t('pset.delete')}
              </Button>
            )}
            <Button
              size="sm"
              onClick={save}
              disabled={!canSave || saving}
              title={snapshot && !reviewedMatchesDraft ? t('pset.reviewFirst') : undefined}
            >
              {saving && <Loader2 className="h-4 w-4 me-1 animate-spin" />}
              {t(setId ? 'pset.saveChanges' : 'pset.create')}
            </Button>
          </div>
        </div>
        <div className="px-6 pb-3">
          <Label htmlFor="permission-set-description" className="sr-only">{t('pset.descriptionLabel')}</Label>
          <Input
            id="permission-set-description"
            aria-label={t('pset.descriptionLabel')}
            placeholder={t('pset.descriptionPlaceholder')}
            value={description}
            disabled={readOnly}
            onChange={event => setDescription(event.target.value)}
          />
        </div>
        <div className="flex border-t">
          {TABS.map(entry => (
            <button
              key={entry.key}
              onClick={() => entry.key === "review" ? openReview() : setTab(entry.key)}
              className={`px-6 py-3 text-sm font-medium border-b-2 transition-colors ${
                tab === entry.key ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground/80"
              }`}
            >
              {t(entry.labelKey)}
              {entry.key === "users" && (removals.length + additions.length > 0) && (
                <span className="ms-1 text-xs text-primary">({removals.length + additions.length})</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {readOnly && (
        <div className="flex items-start gap-2 border-b border-amber-300 bg-amber-50 px-6 py-3 text-sm text-amber-900">
          <ShieldAlert className="h-4 w-4 mt-0.5" />
          <span>{t('pset.readOnly')}</span>
        </div>
      )}

      {conflict && (
        <div role="alert" data-testid="conflict-banner"
          className="flex flex-wrap items-center gap-3 border-b border-destructive/40 bg-destructive/5 px-6 py-3 text-sm">
          <AlertTriangle className="h-4 w-4 text-destructive" />
          <span className="flex-1">
            {conflict.message}
            {conflict.code && <span className="ms-2 text-xs text-muted-foreground">({conflict.code})</span>}
          </span>
          <Button variant="outline" size="sm" onClick={reload}>
            <RefreshCw className="h-4 w-4 me-1" /> {t('pset.reload')}
          </Button>
        </div>
      )}

      {tab === "access" && (
        <PermissionSetAccessTab catalog={catalog} draft={draft} readOnly={readOnly} onChange={setDraft} />
      )}

      {tab === "users" && (
        <PermissionSetUsersTab
          setId={setId}
          readOnly={readOnly}
          currentMemberId={memberId}
          assigned={assigned}
          assignedTotal={assignedTotal}
          assignedLoading={assignedLoading}
          assignedError={assignedError}
          assignedSearch={assignedQuery.search}
          assignedPage={assignedQuery.page}
          assignedPageSize={ASSIGNED_PAGE_SIZE}
          removals={removals}
          additions={additions}
          onReloadAssigned={loadAssigned}
          onSearchAssigned={searchAssigned}
          onPageAssigned={pageAssigned}
          onToggleRemove={toggleRemove}
          onAdd={addition => setAdditions(previous => previous.some(x => x.member.member_id === addition.member.member_id) ? previous : [...previous, addition])}
          onRemoveAddition={id => setAdditions(previous => previous.filter(x => x.member.member_id !== id))}
        />
      )}

      {tab === "review" && (
        reviewing ? (
          <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> {t('pset.evaluating')}
          </div>
        ) : snapshot ? (
          <>
            {!reviewedMatchesDraft && (
              <div className="mx-6 mt-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {t('pset.draftChanged')}
              </div>
            )}
            <PermissionSetReviewTab
              requests={snapshot.requests}
              preview={snapshot.preview}
              memberNames={memberNames}
              removedIds={reviewedRemovalIds}
              deferredRemovalIds={deferredRemovalIds}
              previewNote={previewNote}
              warnings={warnings}
              pendingAssignment={pendingAssignment}
            />
          </>
        ) : (
          <div className="p-8 text-sm text-muted-foreground">
            {t('pset.reviewNotPrepared')}{" "}
            <button className="underline" onClick={openReview}>{t('pset.tryAgain')}</button>
          </div>
        )
      )}

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent dir={dir}>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('pset.deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('pset.deleteBody')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={removeSet}>{t('pset.delete')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
