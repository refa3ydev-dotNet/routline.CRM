"use client"

import { useEffect, useState } from "react"
import { ChevronLeft, ChevronRight, Loader2, Plus, Search, Undo2, UserMinus, Users } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  permissionSetsService, type MemberLookupItem, type MemberPolicy, type PermissionSetMember,
} from "@/services/permission-sets"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { settingsFill } from "@/lib/settings-i18n"
import { usePermissionSetLabels } from "./permission-set-labels"

export interface PendingAddition {
  member: MemberLookupItem
  /** The member policy the reviewer saw; its version is what the assignment sends. */
  policy: MemberPolicy
}

const LOOKUP_PAGE_SIZE = 10

interface Props {
  setId?: string
  readOnly: boolean
  currentMemberId: string | null
  assigned: PermissionSetMember[]
  assignedTotal: number
  assignedLoading: boolean
  assignedError: string | null
  assignedSearch: string
  assignedPage: number
  assignedPageSize: number
  removals: PermissionSetMember[]
  additions: PendingAddition[]
  onReloadAssigned: () => void
  onSearchAssigned: (term: string) => void
  onPageAssigned: (page: number) => void
  onToggleRemove: (member: PermissionSetMember) => void
  onAdd: (addition: PendingAddition) => void
  onRemoveAddition: (memberId: string) => void
}

function formatDate(value: string | null): string {
  if (!value) return "—"
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

export function PermissionSetUsersTab({
  setId, readOnly, currentMemberId, assigned, assignedTotal, assignedLoading, assignedError,
  assignedSearch, assignedPage, assignedPageSize, removals, additions,
  onReloadAssigned, onSearchAssigned, onPageAssigned, onToggleRemove, onAdd, onRemoveAddition,
}: Props) {
  const { t } = useSettingsLanguage()
  const labels = usePermissionSetLabels()
  const rangeLabel = (page: number, size: number, count: number, total: number) => count === 0
    ? settingsFill(t('pset.users.rangeEmpty'), { total: String(total) })
    : settingsFill(t('pset.users.range'), {
      from: String(page * size + 1), to: String(page * size + count), total: String(total),
    })
  const [assignedSearchInput, setAssignedSearchInput] = useState(assignedSearch)
  const [search, setSearch] = useState("")
  const [members, setMembers] = useState<MemberLookupItem[]>([])
  const [lookupTotal, setLookupTotal] = useState(0)
  const [lookupPage, setLookupPage] = useState(0)
  const [searching, setSearching] = useState(true)
  const [listError, setListError] = useState<string | null>(null)
  const [addingId, setAddingId] = useState<string | null>(null)

  // The assigned list is paged by the server; the parent owns the page so a selection made on one
  // page survives moving to another.
  useEffect(() => {
    const term = assignedSearchInput.trim()
    if (term === assignedSearch) return
    const timer = setTimeout(() => onSearchAssigned(term), 300)
    return () => clearTimeout(timer)
  }, [assignedSearchInput, assignedSearch, onSearchAssigned])

  // Candidates come from the set's own picker, which follows the permission-set manage key.
  useEffect(() => {
    if (readOnly) return
    let active = true
    const timer = setTimeout(async () => {
      setSearching(true)
      try {
        const result = await permissionSetsService.memberLookup({
          search: search.trim() || undefined, permission_set_id: setId,
          page: lookupPage, page_size: LOOKUP_PAGE_SIZE,
        })
        if (!active) return
        setMembers(result.data)
        setLookupTotal(result.total)
        setListError(null)
        if (result.data.length === 0 && result.total > 0 && lookupPage > 0) setLookupPage(0)
      } catch (failure) {
        if (!active) return
        setMembers([])
        setLookupTotal(0)
        setListError(failure instanceof Error ? failure.message : t('pset.users.listFailedShort'))
      } finally {
        if (active) setSearching(false)
      }
    }, 300)
    return () => { active = false; clearTimeout(timer) }
  }, [search, lookupPage, setId, readOnly, t])

  const add = async (member: MemberLookupItem) => {
    setAddingId(member.member_id)
    try {
      // Read the policy first: the preview and the assignment must send the version the
      // reviewer saw, not whichever version the server holds at save time.
      const policy = await permissionSetsService.memberPolicy(member.member_id)
      onAdd({ member, policy })
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : t('pset.users.policyFailed'))
    } finally {
      setAddingId(null)
    }
  }

  const blockedReason = (member: MemberLookupItem): string | null => {
    if (member.member_id === currentMemberId) return t('pset.users.blockedSelf')
    if (member.role === "owner") return t('pset.users.blockedOwner')
    if (member.status === "inactive") return t('pset.users.blockedInactive')
    if (removals.some(x => x.member_id === member.member_id)) return t('pset.users.blockedRemoval')
    if (member.assigned || assigned.some(x => x.member_id === member.member_id)) return t('pset.users.blockedAssigned')
    if (additions.some(x => x.member.member_id === member.member_id)) return t('pset.users.blockedSelected')
    return null
  }

  // Removals chosen on another page stay visible and undoable here.
  const offPageRemovals = removals.filter(removal =>
    !assigned.some(member => member.member_id === removal.member_id))
  const lookupPages = Math.ceil(lookupTotal / LOOKUP_PAGE_SIZE)
  const assignedPages = Math.ceil(assignedTotal / assignedPageSize)

  return (
    <div className="p-6 space-y-8">
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">{t('pset.users.assignedTitle')}</h2>
            <p className="text-sm text-muted-foreground">
              {t('pset.users.assignedIntro')}
            </p>
          </div>
          {setId && (
            <div className="relative w-[260px]">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder={t('pset.users.searchAssigned')} aria-label={t('pset.users.searchAssigned')}
                className="ps-9"
                value={assignedSearchInput} onChange={event => setAssignedSearchInput(event.target.value)} />
            </div>
          )}
        </div>

        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>{t('pset.users.col.name')}</TableHead>
                <TableHead>{t('pset.users.col.role')}</TableHead>
                <TableHead>{t('pset.users.col.assigned')}</TableHead>
                <TableHead className="w-[140px]">{t('pset.users.col.policyVersion')}</TableHead>
                <TableHead className="w-[140px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {assignedLoading && (
                <TableRow><TableCell colSpan={5} className="py-6"><Skeleton className="h-4 w-full" /></TableCell></TableRow>
              )}
              {!assignedLoading && assignedError && (
                <TableRow>
                  <TableCell colSpan={5} className="py-6 text-center text-sm text-destructive">
                    {assignedError}{" "}
                    <button className="underline" onClick={onReloadAssigned}>{t('pset.tryAgain')}</button>
                  </TableCell>
                </TableRow>
              )}
              {!assignedLoading && !assignedError && assigned.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-6 text-center text-sm text-muted-foreground">
                    {assignedSearch ? t('pset.users.emptyMatch') : t('pset.users.empty')}
                  </TableCell>
                </TableRow>
              )}
              {assigned.map(member => {
                const pendingRemoval = removals.some(x => x.member_id === member.member_id)
                return (
                  <TableRow key={member.member_id} className={pendingRemoval ? "opacity-60" : undefined}>
                    <TableCell>
                      <div className="text-sm font-medium">{member.name}</div>
                      <div className="text-xs text-muted-foreground">{member.email}</div>
                    </TableCell>
                    <TableCell className="text-sm">
                      {labels.role(member.role)}
                      {member.status === "inactive" && <Badge variant="secondary" className="ms-2">{t('pset.users.inactive')}</Badge>}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(member.assigned_at)}</TableCell>
                    <TableCell className="text-sm">{member.permission_version}</TableCell>
                    <TableCell>
                      {!readOnly && (
                        <Button variant="ghost" size="sm"
                          onClick={() => onToggleRemove(member)}>
                          {pendingRemoval ? <Undo2 className="h-4 w-4 me-1" /> : <UserMinus className="h-4 w-4 me-1" />}
                          {pendingRemoval ? t('pset.users.undo') : t('pset.users.remove')}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>

        {setId && assignedTotal > 0 && (
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{rangeLabel(assignedPage, assignedPageSize, assigned.length, assignedTotal)}</span>
            {assignedPages > 1 && (
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" aria-label={t('pset.users.prevPage')}
                  disabled={assignedPage === 0 || assignedLoading}
                  onClick={() => onPageAssigned(assignedPage - 1)}>
                  <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
                </Button>
                <span>{settingsFill(t('pset.users.pageOf'), {
                  page: String(assignedPage + 1), pages: String(assignedPages),
                })}</span>
                <Button variant="outline" size="sm" aria-label={t('pset.users.nextPage')}
                  disabled={assignedPage + 1 >= assignedPages || assignedLoading}
                  onClick={() => onPageAssigned(assignedPage + 1)}>
                  <ChevronRight className="h-4 w-4 rtl:rotate-180" />
                </Button>
              </div>
            )}
          </div>
        )}
      </section>

      {offPageRemovals.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold">{t('pset.users.offPageTitle')}</h2>
          <div className="border rounded-lg divide-y">
            {offPageRemovals.map(member => (
              <div key={member.member_id} className="flex items-center justify-between px-4 py-2">
                <div>
                  <div className="text-sm font-medium">{member.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {member.email} · {settingsFill(t('pset.users.policySuffix'), {
                      version: String(member.permission_version),
                    })}
                  </div>
                </div>
                {!readOnly && (
                  <Button variant="ghost" size="sm" onClick={() => onToggleRemove(member)}>
                    <Undo2 className="h-4 w-4 me-1" /> {t('pset.users.undo')}
                  </Button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {additions.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold">{t('pset.users.additionsTitle')}</h2>
          <div className="border rounded-lg divide-y">
            {additions.map(({ member, policy }) => (
              <div key={member.member_id} className="flex items-center justify-between px-4 py-2">
                <div>
                  <div className="text-sm font-medium">{member.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {member.email} · {
                      policy.mode === "sets"
                        ? settingsFill(t('pset.users.currentlySets'), { count: String(policy.set_ids.length) })
                        : t('pset.users.currentlyLegacy')
                    }
                    {" "}· {settingsFill(t('pset.users.policySuffix'), {
                      version: String(policy.permission_version),
                    })}
                  </div>
                </div>
                {!readOnly && (
                  <Button variant="ghost" size="sm" onClick={() => onRemoveAddition(member.member_id)}>
                    <Undo2 className="h-4 w-4 me-1" /> {t('pset.users.undo')}
                  </Button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {!readOnly && (
        <section className="space-y-3">
          <div>
            <h2 className="text-base font-semibold">{t('pset.users.addTitle')}</h2>
            <p className="text-sm text-muted-foreground">
              {t('pset.users.addIntro')}
            </p>
          </div>

          <div className="relative w-[320px]">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder={t('pset.users.searchMembers')} aria-label={t('pset.users.searchMembers')}
              className="ps-9"
              value={search} onChange={event => { setSearch(event.target.value); setLookupPage(0) }} />
          </div>

          {listError ? (
            <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground flex items-start gap-2">
              <Users className="h-4 w-4 mt-0.5" />
              <span>{settingsFill(t('pset.users.listFailed'), { error: listError })}</span>
            </div>
          ) : (
            <>
              <div className="border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead>{t('pset.users.col.name')}</TableHead>
                      <TableHead>{t('pset.users.col.role')}</TableHead>
                      <TableHead>{t('pset.users.col.team')}</TableHead>
                      <TableHead className="w-[180px]" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {searching && (
                      <TableRow><TableCell colSpan={4} className="py-6 text-center text-sm text-muted-foreground">{t('pset.users.searching')}</TableCell></TableRow>
                    )}
                    {!searching && members.length === 0 && (
                      <TableRow><TableCell colSpan={4} className="py-6 text-center text-sm text-muted-foreground">{t('pset.users.noMatch')}</TableCell></TableRow>
                    )}
                    {!searching && members.map(member => {
                      const reason = blockedReason(member)
                      return (
                        <TableRow key={member.member_id}>
                          <TableCell>
                            <div className="text-sm font-medium">{member.name}</div>
                            <div className="text-xs text-muted-foreground">{member.email}</div>
                          </TableCell>
                          <TableCell className="text-sm">{labels.role(member.role)}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{member.team_name || "—"}</TableCell>
                          <TableCell>
                            <div className="flex items-center justify-end gap-2">
                              {reason && <span className="text-xs text-muted-foreground text-end">{reason}</span>}
                              <Button size="sm" variant="outline" disabled={!!reason || addingId === member.member_id}
                                onClick={() => add(member)}>
                                {addingId === member.member_id
                                  ? <Loader2 className="h-4 w-4 animate-spin" />
                                  : <><Plus className="h-4 w-4 me-1" /> {t('pset.users.add')}</>}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{rangeLabel(lookupPage, LOOKUP_PAGE_SIZE, members.length, lookupTotal)}</span>
                {lookupPages > 1 && (
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" aria-label={t('pset.users.prevMemberPage')}
                      disabled={lookupPage === 0 || searching}
                      onClick={() => setLookupPage(page => Math.max(0, page - 1))}>
                      <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
                    </Button>
                    <span>{settingsFill(t('pset.users.pageOf'), {
                      page: String(lookupPage + 1), pages: String(lookupPages),
                    })}</span>
                    <Button variant="outline" size="sm" aria-label={t('pset.users.nextMemberPage')}
                      disabled={lookupPage + 1 >= lookupPages || searching}
                      onClick={() => setLookupPage(page => page + 1)}>
                      <ChevronRight className="h-4 w-4 rtl:rotate-180" />
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      )}
    </div>
  )
}
