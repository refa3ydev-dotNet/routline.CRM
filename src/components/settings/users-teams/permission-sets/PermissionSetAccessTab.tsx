"use client"

import { useMemo, useState } from "react"
import { Check, Eraser } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { settingsFill } from "@/lib/settings-i18n"
import { cn } from "@/lib/utils"
import { ruleKey, type CatalogResource, type PermissionCatalog } from "@/services/permission-sets"
import { usePermissionSetLabels } from "./permission-set-labels"

const ALL_GROUPS = "all"

interface Props {
  catalog: PermissionCatalog
  draft: Record<string, string>
  readOnly: boolean
  onChange: (next: Record<string, string>) => void
}

function scopeOptions(resource: CatalogResource, action: string, scopes: string[]): string[] {
  const kind = resource.actions.find(x => x.action === action)?.scope_kind
  // A flag is on or off; a scoped action carries one of the catalog scopes.
  return kind === "flag" ? scopes.filter(scope => scope === "none" || scope === "all") : scopes
}

export function PermissionSetAccessTab({ catalog, draft, readOnly, onChange }: Props) {
  const { t, dir } = useSettingsLanguage()
  const labels = usePermissionSetLabels()
  const groups = useMemo(() => {
    const seen: string[] = []
    for (const resource of catalog.resources)
      if (!seen.includes(resource.group)) seen.push(resource.group)
    return seen
  }, [catalog])

  const [group, setGroup] = useState<string>(ALL_GROUPS)
  const granted = Object.values(draft).filter(scope => scope && scope !== "none").length
  const visible = catalog.resources.filter(resource => group === ALL_GROUPS || resource.group === group)

  const setScope = (resource: string, action: string, scope: string) => {
    const next = { ...draft }
    if (!scope || scope === "none") delete next[ruleKey(resource, action)]
    else next[ruleKey(resource, action)] = scope
    onChange(next)
  }

  const applyTemplate = (key: string) => {
    const template = catalog.templates.find(x => x.key === key)
    if (!template) return
    const next: Record<string, string> = {}
    for (const rule of template.rules) next[ruleKey(rule.resource, rule.action)] = rule.scope
    onChange(next)
  }

  return (
    <div className="flex items-start">
      <div className="w-[220px] border-e py-4 flex-shrink-0 sticky top-[188px]">
        <div className="px-4 pb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide">{t('pset.access.sections')}</div>
        {[ALL_GROUPS, ...groups].map(key => (
          <button
            key={key}
            onClick={() => setGroup(key)}
            className={cn(
              "w-full text-start px-6 py-1.5 text-sm transition-colors",
              group === key
                ? "bg-muted font-medium text-foreground border-s-2 border-primary"
                : "text-muted-foreground hover:bg-muted/50",
            )}
          >
            {key === ALL_GROUPS ? t('pset.access.allSections') : labels.group(key)}
          </button>
        ))}
        <div className="px-4 pt-4 mt-4 border-t text-sm text-muted-foreground">
          {settingsFill(t('pset.access.granted'), { count: String(granted) })}
        </div>
      </div>

      <div className="flex-1 min-w-0 p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">{t('pset.access.template')}</span>
            <Select onValueChange={applyTemplate} disabled={readOnly} dir={dir}>
              <SelectTrigger className="w-[220px]" aria-label={t('pset.access.template')}>
                <SelectValue placeholder={t('pset.access.templatePlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {catalog.templates.map(template => (
                  <SelectItem key={template.key} value={template.key}>
                    {labels.templateName(template.key, template.name)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button variant="outline" size="sm" disabled={readOnly || granted === 0}
            onClick={() => onChange({})}>
            <Eraser className="h-4 w-4 me-1" /> {t('pset.access.clearAll')}
          </Button>
        </div>

        {visible.map(resource => (
          <div key={resource.resource} className="border rounded-lg overflow-hidden">
            <div className="flex items-center justify-between bg-muted/40 px-4 py-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{labels.resource(resource.resource)}</span>
                {resource.group === "locked" && <Badge variant="secondary">{t('pset.access.locked')}</Badge>}
              </div>
              <span className="text-xs text-muted-foreground uppercase tracking-wide">
                {labels.group(resource.group)}
              </span>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('pset.access.col.action')}</TableHead>
                  <TableHead className="w-[260px]">{t('pset.access.col.access')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {resource.actions.map(action => {
                  const key = ruleKey(resource.resource, action.action)
                  const scope = draft[key] ?? "none"
                  return (
                    <TableRow key={key}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="text-sm">{labels.action(action.action)}</span>
                          {action.scope_kind === "flag" && <span className="text-xs text-muted-foreground">{t('pset.access.flagHint')}</span>}
                          {scope !== "none" && <Check className="h-3.5 w-3.5 text-emerald-600" aria-label={t('pset.access.grantedMark')} />}
                        </div>
                        {action.locked_reason && (
                          <p className="text-xs text-muted-foreground">
                            {labels.lockedReason(resource.resource, action.action, action.locked_reason)}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        {action.supported ? (
                          <Select value={scope} disabled={readOnly} dir={dir}
                            onValueChange={value => setScope(resource.resource, action.action, value)}>
                            <SelectTrigger className="w-[200px]"
                              aria-label={settingsFill(t('pset.access.selector'), {
                                resource: labels.resource(resource.resource),
                                action: labels.action(action.action),
                              })}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {scopeOptions(resource, action.action, catalog.scopes).map(option => (
                                <SelectItem key={option} value={option}>{labels.scope(option)}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <span className="text-sm text-muted-foreground">{t('pset.access.unavailable')}</span>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        ))}
      </div>
    </div>
  )
}
