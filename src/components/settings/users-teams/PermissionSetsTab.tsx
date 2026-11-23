"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowUpDown, ChevronLeft, ChevronRight, Plus, Search, ShieldCheck } from "lucide-react"

import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { useEffectivePermissions } from "@/hooks/use-effective-permissions"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { settingsFill } from "@/lib/settings-i18n"
import { permissionSetsService, type PermissionSetSummary } from "@/services/permission-sets"

const PAGE_SIZE = 50

function formatDate(value: string): string {
  if (!value) return "—"
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

type SortKey = "name" | "updated_at" | "user_count"

export function PermissionSetsTab() {
  const router = useRouter()
  const { t } = useSettingsLanguage()
  const { canView, canManage, loaded, error: permissionError } = useEffectivePermissions()

  const [sets, setSets] = useState<PermissionSetSummary[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState<SortKey>("name")
  const [order, setOrder] = useState<"asc" | "desc">("asc")
  const [page, setPage] = useState(0)

  useEffect(() => {
    const timer = setTimeout(() => { setQuery(search.trim()); setPage(0) }, 350)
    return () => clearTimeout(timer)
  }, [search])

  // The API applies search, sort and paging; the client only renders the returned page.
  const load = useCallback(async () => {
    if (!canView) return
    try {
      const result = await permissionSetsService.list({
        search: query || undefined, sort, order, page, page_size: PAGE_SIZE,
      })
      setSets(result.data)
      setTotal(result.total)
      setError(null)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t('psets.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [canView, query, sort, order, page, t])

  useEffect(() => { load() }, [load])

  const applySort = (key: SortKey) => {
    if (sort === key) setOrder(current => current === "asc" ? "desc" : "asc")
    else { setSort(key); setOrder("asc") }
    setPage(0)
  }

  const openSet = (id: string) => {
    router.push(`/settings/users-teams/permission-sets/${id}`)
  }

  if (!loaded) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  if (!canView) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <ShieldCheck className="h-8 w-8 mx-auto text-muted-foreground" />
        <p className="mt-3 font-medium">{t('psets.denied')}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {permissionError || t('psets.deniedHint')}
        </p>
      </div>
    )
  }

  const lastPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1)

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {t('psets.intro')}
      </p>

      {!canManage && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {t('psets.readOnly')}
        </div>
      )}

      <div className="flex items-center justify-between gap-4">
        <div className="relative w-[300px]">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t('psets.search')}
            aria-label={t('psets.searchLabel')}
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="ps-9"
          />
        </div>
        {canManage && (
          <Button onClick={() => router.push("/settings/users-teams/permission-sets/new")}
            className="bg-primary text-primary-foreground hover:bg-primary/90">
            <Plus className="h-4 w-4 me-1" /> {t('psets.create')}
          </Button>
        )}
      </div>

      <div className="border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>
                <button className="flex items-center gap-1" onClick={() => applySort("name")}>
                  {t('psets.col.name')} <ArrowUpDown className="h-3 w-3" />
                </button>
              </TableHead>
              <TableHead>{t('psets.col.description')}</TableHead>
              <TableHead>
                <button className="flex items-center gap-1" onClick={() => applySort("user_count")}>
                  {t('psets.col.users')} <ArrowUpDown className="h-3 w-3" />
                </button>
              </TableHead>
              <TableHead>
                <button className="flex items-center gap-1" onClick={() => applySort("updated_at")}>
                  {t('psets.col.updated')} <ArrowUpDown className="h-3 w-3" />
                </button>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && sets.length === 0 && (
              <TableRow><TableCell colSpan={4} className="py-10 text-center text-sm text-muted-foreground">{t('psets.loading')}</TableCell></TableRow>
            )}
            {!loading && error && (
              <TableRow>
                <TableCell colSpan={4} className="py-10 text-center text-sm text-destructive">
                  {error}{" "}
                  <button className="underline" onClick={() => { setLoading(true); load() }}>{t('psets.retry')}</button>
                </TableCell>
              </TableRow>
            )}
            {!loading && !error && sets.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="py-10 text-center text-sm text-muted-foreground">
                  {query ? settingsFill(t('psets.emptyMatch'), { query }) : t('psets.empty')}
                </TableCell>
              </TableRow>
            )}
            {sets.map(set => (
              <TableRow key={set.id} className="cursor-pointer" onClick={() => openSet(set.id)}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <button
                      className="text-primary hover:underline font-medium text-sm text-start"
                      onClick={event => { event.stopPropagation(); openSet(set.id) }}
                    >
                      {set.name}
                    </button>
                    {set.user_count === 0 && <Badge variant="secondary">{t('psets.unassigned')}</Badge>}
                  </div>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground max-w-[360px] truncate">
                  {set.description || "—"}
                </TableCell>
                <TableCell className="text-sm">{set.user_count}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{formatDate(set.updated_at)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{total === 0 ? t('psets.noResults') : settingsFill(t('psets.showing'), {
          from: String(page * PAGE_SIZE + 1),
          to: String(Math.min(total, (page + 1) * PAGE_SIZE)),
          total: String(total),
        })}</span>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" aria-label={t('users.previous')} disabled={page === 0} onClick={() => setPage(p => Math.max(0, p - 1))}>
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
          </Button>
          <Button variant="outline" size="sm" aria-label={t('users.next')} disabled={page >= lastPage} onClick={() => setPage(p => p + 1)}>
            <ChevronRight className="h-4 w-4 rtl:rotate-180" />
          </Button>
        </div>
      </div>
    </div>
  )
}
