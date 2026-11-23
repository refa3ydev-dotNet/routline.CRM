"use client"

import { AlertTriangle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { settingsFill } from "@/lib/settings-i18n"
import type { PermissionPreview } from "@/services/permission-sets"
import { usePermissionSetLabels } from "./permission-set-labels"

export interface ReviewRequest {
  method: "POST" | "PUT"
  path: string
  /** The exact tag this request will send; null only when the call creates the set. */
  ifMatch: string | null
  body: unknown
}

interface Props {
  requests: ReviewRequest[]
  preview: PermissionPreview | null
  memberNames: Record<string, string>
  /** Removals this request sends, so the row shows the denial it produces. */
  removedIds: string[]
  /** Removals that wait for their own review because the rules update lands first. */
  deferredRemovalIds: string[]
  /** Which members the preview covers when the request touches more than the draft's members. */
  previewNote: string | null
  warnings: string[]
  /** True when member changes stay unsaved because the rules update has to land first. */
  pendingAssignment: boolean
}

export function PermissionSetReviewTab({ requests, preview, memberNames, removedIds, deferredRemovalIds,
  previewNote, warnings, pendingAssignment }: Props) {
  const { t } = useSettingsLanguage()
  const labels = usePermissionSetLabels()
  const removals = new Set(removedIds)
  const deferred = new Set(deferredRemovalIds)
  return (
    <div className="p-6">
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-center text-foreground">{t('pset.review.title')}</h2>
          <p className="text-sm text-muted-foreground text-center mt-1">
            {t('pset.review.intro')}
          </p>
        </div>

        {warnings.map(warning => (
          <div key={warning} className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <AlertTriangle className="h-4 w-4 mt-0.5" />
            <span>{warning}</span>
          </div>
        ))}

        {pendingAssignment && (
          <div role="note" data-testid="pending-assignment"
            className="flex items-start gap-2 rounded-lg border border-sky-300 bg-sky-50 px-4 py-3 text-sm text-sky-900">
            <AlertTriangle className="h-4 w-4 mt-0.5" />
            <span>
              {t('pset.review.pendingAssignment')}
            </span>
          </div>
        )}

        {requests.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground">
            {t('pset.review.nothing')}
          </p>
        ) : requests.map((request, index) => (
          <section key={`${request.method}-${request.path}-${index}`} className="border rounded-lg overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 bg-muted/50 px-4 py-2">
              <Badge>{request.method}</Badge>
              <code className="text-sm">{request.path}</code>
              <span className="text-xs text-muted-foreground ms-auto">
                {request.ifMatch
                  ? <>If-Match: <code>{request.ifMatch}</code></>
                  : t('pset.review.noIfMatch')}
              </span>
            </div>
            <pre data-testid={`review-payload-${index}`} className="overflow-x-auto p-4 text-xs leading-relaxed bg-background">
              {JSON.stringify(request.body, null, 2)}
            </pre>
          </section>
        ))}

        <section className="space-y-2">
          <h3 className="text-base font-semibold">{t('pset.review.effective')}</h3>
          {previewNote && (
            <p className="text-xs text-muted-foreground">{previewNote}</p>
          )}
          {!preview || preview.members.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t('pset.review.noImpact')}
            </p>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>{t('pset.review.col.member')}</TableHead>
                    <TableHead>{t('pset.review.col.role')}</TableHead>
                    <TableHead>{t('pset.review.col.mode')}</TableHead>
                    <TableHead className="w-[120px]">{t('pset.review.col.grants')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.members.map(member => (
                    <TableRow key={member.member_id}>
                      <TableCell className="text-sm">
                        {memberNames[member.member_id] || member.member_id}
                        {!member.is_active && <Badge variant="secondary" className="ms-2">{t('pset.review.inactive')}</Badge>}
                        {removals.has(member.member_id) &&
                          <Badge variant="secondary" className="ms-2">{t('pset.review.removing')}</Badge>}
                        {!removals.has(member.member_id) && deferred.has(member.member_id) &&
                          <Badge variant="secondary" className="ms-2">{t('pset.review.deferred')}</Badge>}
                      </TableCell>
                      <TableCell className="text-sm">{labels.role(member.role)}</TableCell>
                      <TableCell className="text-sm">
                        {t(member.mode === "sets" ? 'pset.review.mode.sets' : 'pset.review.mode.legacy')}
                      </TableCell>
                      <TableCell className="text-sm">
                        {member.effective.length === 0
                          ? <span className="text-destructive">{t('pset.review.denied')}</span>
                          : member.effective.length}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            {settingsFill(t('pset.review.revision'), {
              revision: preview ? String(preview.authorization_revision) : "—",
            })}
          </p>
        </section>

        {preview && preview.members.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-base font-semibold">{t('pset.review.scopes')}</h3>
            <div className="border rounded-lg divide-y">
              {preview.members.map(member => (
                <div key={member.member_id} className="px-4 py-3">
                  <div className="text-sm font-medium mb-1">
                    {memberNames[member.member_id] || member.member_id}
                  </div>
                  {member.effective.length === 0 ? (
                    <p className="text-xs text-destructive">{t('pset.review.noGrants')}</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {member.effective.map(entry => (
                        <Badge key={`${entry.resource}:${entry.action}`} variant="secondary">
                          {labels.resource(entry.resource)}.{labels.action(entry.action)}: {labels.scope(entry.scope)}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
