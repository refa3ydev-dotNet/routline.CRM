"use client"

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import type { ContactFilterMetadata, ContactFilterNode, ContactFilterRule } from '@/services/contacts'
import type { ServiceError } from '@/lib/types/crm'
import { serviceErrorText } from '@/lib/service-error'
import { contactFilterCatalog, countContactRules } from '@/lib/contact-query-filters'
import type { ContactFilterCatalogEntry } from '@/lib/contact-query-filters'
import { displayText, type CrmDisplayProps } from '@/lib/application-i18n'
import { datePresetLabel, filterFieldLabel, filterGroupLabel, filterOperatorLabel, filterUnavailableReason } from '@/lib/crm-filter-labels'

interface Props extends CrmDisplayProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  metadata: ContactFilterMetadata | null
  error: ServiceError | null
  onRetry: () => void
  value: ContactFilterNode | null
  onApply: (value: ContactFilterNode | null) => void
  onClearAll: () => void
  quickFilterCount: number
}

const noOperand = (operator: string) => ['is_empty', 'is_not_empty', 'is_true', 'is_false', 'is_unknown'].includes(operator)

export function ContactFilterSidebar({ open, onOpenChange, metadata, error, onRetry, value, onApply, onClearAll, quickFilterCount, language, dir }: Props) {
  const [draft, setDraft] = React.useState<ContactFilterNode | null>(value)
  const [search, setSearch] = React.useState('')
  const [validationError, setValidationError] = React.useState<string | null>(null)
  const fields = React.useMemo(() => metadata ? contactFilterCatalog(metadata) : [], [metadata])
  const available = fields.filter(field => field.available)
  const defaultRule = (): ContactFilterRule => ({ field: available[0]?.key ?? '', operator: available[0]?.operators[0] ?? '' })
  // Only the visible label is translated; the value of every option stays the server code.
  const text = (value: string, params?: Record<string, string | number>) => displayText({ language }, value, params)
  const fieldLabel = (item: { key: string, label: string }) => filterFieldLabel(language ?? 'en', item.key, item.label)
  const groupLabel = (group: string) => filterGroupLabel(language ?? 'en', group)
  // The catalog's sentence is English; Arabic comes from the group key the reason was written for.
  const unavailableReason = (field: ContactFilterCatalogEntry) =>
    filterUnavailableReason(language ?? 'en', field.reasonKey, field.reason ?? '')

  function editor(node: ContactFilterNode, update: (next: ContactFilterNode) => void, depth: number): React.ReactNode {
    if ('rules' in node) return <fieldset className="space-y-3 rounded-md border p-3" aria-label={text('Filter group')}>
      <div className="flex gap-2 items-center">
        <select aria-label={text('Group operator')} value={node.op} onChange={event => update({ ...node, op: event.target.value as 'and' | 'or' })} className="rounded border p-2 bg-background">
          <option value="and">{text('Match all (AND)')}</option><option value="or">{text('Match any (OR)')}</option>
        </select>
        <Button size="sm" variant="outline" disabled={countContactRules(draft) >= 50} onClick={() => update({ ...node, rules: [...node.rules, defaultRule()] })}>{text('Add rule')}</Button>
        {depth < (quickFilterCount ? 2 : 3) && <Button size="sm" variant="outline" disabled={countContactRules(draft) >= 50} onClick={() => update({ ...node, rules: [...node.rules, { op: 'and', rules: [defaultRule()] }] })}>{text('Add group')}</Button>}
      </div>
      {node.rules.map((child, index) => <div key={index} className="space-y-1">
        {editor(child, next => update({ ...node, rules: node.rules.map((rule, i) => i === index ? next : rule) }), depth + ('rules' in child ? 1 : 0))}
        <Button size="sm" variant="ghost" aria-label={text('Remove filter {index}', { index: index + 1 })} onClick={() => update({ ...node, rules: node.rules.filter((_, i) => i !== index) })}>{text('Remove')}</Button>
      </div>)}
    </fieldset>
    const field = available.find(item => item.key === node.field)
    const isSet = ['in', 'not_in', 'contains_any', 'contains_all', 'contains_none'].includes(node.operator)
    const textValue = node.values ? node.values.join('\n') : typeof node.value === 'object' ? '' : String(node.value ?? '')
    return <div className="grid gap-2 rounded-md border p-3" aria-label={text('Filter rule')}>
      <label className="grid gap-1 text-sm">{text('Field')}
        <select aria-label={text('Filter field')} className="rounded border p-2 bg-background" value={node.field} onChange={event => {
          const next = available.find(item => item.key === event.target.value)!
          update({ field: next.key, operator: next.operators[0] })
        }}>
          {!field && <option value={node.field} disabled>{node.field}{text('(unavailable)')}</option>}
          {[...new Set(available.map(item => item.group))].map(group => <optgroup key={group} label={groupLabel(group)}>
            {available.filter(item => item.group === group).map(item => <option key={item.key} value={item.key}>{fieldLabel(item)}</option>)}
          </optgroup>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm">{text('Operator')}
        <select aria-label={text('Filter operator')} className="rounded border p-2 bg-background" value={node.operator} onChange={event => update({ field: node.field, operator: event.target.value })}>
          {(field?.operators ?? []).map(operator => <option key={operator} value={operator}>{filterOperatorLabel(language ?? 'en', operator)}</option>)}
        </select>
      </label>
      {!noOperand(node.operator) && (node.operator === 'relative'
        ? <select aria-label={text('Date preset')} className="rounded border p-2 bg-background" value={textValue} onChange={event => update({ field: node.field, operator: node.operator, value: event.target.value })}>
            <option value="">{text('Choose a period')}</option>{metadata?.date_presets.map(preset => <option key={preset} value={preset}>{datePresetLabel(language ?? 'en', preset)}</option>)}
          </select>
        : node.operator === 'between'
          ? <div className="flex gap-2">{[0, 1].map(index => <Input key={index} aria-label={index === 0 ? text('Range start') : text('Range end')}
              type={field?.type === 'date' ? 'date' : 'number'} value={String(node.values?.[index] ?? '')} onChange={event => {
                const values = [...(node.values ?? ['', ''])]; values[index] = event.target.value
                update({ field: node.field, operator: node.operator, values })
              }} />)}</div>
          : field?.options?.length
            ? <select aria-label={text('Filter value')} className="rounded border p-2 bg-background" multiple={isSet} value={isSet ? (node.values ?? []).map(String) : textValue}
                onChange={event => update({ field: node.field, operator: node.operator,
                  ...(isSet ? { values: Array.from(event.target.selectedOptions, option => option.value) } : { value: event.target.value }) })}>
                {!isSet && <option value="">{text('Choose a value')}</option>}{field.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            : isSet ? <textarea aria-label={text('Filter values')} className="rounded border p-2 bg-background" placeholder={text('One value per line; IDs must be workspace member/company IDs')} value={textValue}
                onChange={event => update({ field: node.field, operator: node.operator, values: event.target.value.split('\n') })} />
              : <Input aria-label={text('Filter value')} type={field?.type === 'date' ? 'date' : field?.type === 'number' ? 'number' : 'text'} value={textValue}
                  onChange={event => update({ field: node.field, operator: node.operator, value: event.target.value })} />)}
    </div>
  }

  function apply() {
    try {
      function validate(node: ContactFilterNode): void {
        if ('rules' in node) {
          if (!node.rules.length) throw new Error('Remove the empty group or add a rule.')
          node.rules.forEach(validate); return
        }
        const field = available.find(item => item.key === node.field)
        if (!field || !field.operators.includes(node.operator)) throw new Error('Choose an available field and operator.')
        if (!noOperand(node.operator) && (!node.values?.length && !String(node.value ?? '').trim() || node.values?.some(value => !String(value).trim())))
          throw new Error('Complete each filter value before applying.')
      }
      if (draft) validate(draft)
      if (countContactRules(draft) > 50) throw new Error('At most 50 rules are allowed.')
      onApply(draft); onOpenChange(false)
    } catch (err) { setValidationError(err instanceof Error ? err.message : 'Invalid filters.') }
  }

  return <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent dir={dir} side={dir === 'rtl' ? 'left' : 'right'} className="w-full sm:max-w-[640px] flex flex-col overflow-hidden">
      <SheetHeader><SheetTitle>{text('Advanced filters')}</SheetTitle><SheetDescription>
        {text('Filters run on the server. {count} quick filters also apply. Dates use {time_zone}.', {
          count: quickFilterCount,
          time_zone: metadata?.time_zone ?? text('the workspace time zone'),
        })}
      </SheetDescription></SheetHeader>
      {error ? <div role="alert">{serviceErrorText(language ?? 'en', error)}<Button onClick={onRetry}>{text('Retry')}</Button></div> : !metadata ? <p role="status">{text('Loading filter metadata…')}</p> : <>
        <div className="flex-1 overflow-auto space-y-4 p-1">
          {draft ? editor(draft, setDraft, 1) : <Button variant="outline" disabled={!available.length} onClick={() => setDraft({ op: 'and', rules: [defaultRule()] })}>{text('Add filter')}</Button>}
          {validationError && <p role="alert" className="text-destructive">{text(validationError)}</p>}
          <details><summary>{text('Filter catalog and unavailable fields')}</summary>
            <Input aria-label={text('Search filter catalog')} placeholder={text('Search all filters…')} value={search} onChange={event => setSearch(event.target.value)} />
            <ul className="space-y-2 text-sm mt-2">{fields
              .filter(field => `${fieldLabel(field)} ${groupLabel(field.group)}`.toLowerCase().includes(search.toLowerCase()))
              .map(field =>
                <li key={field.key}><strong>{fieldLabel(field)}</strong> — {field.available
                  ? text('{group} · available', { group: groupLabel(field.group) })
                  : text('Unavailable: {reason}', { reason: unavailableReason(field) })}</li>)}
            </ul>
          </details>
        </div>
        <div className="flex gap-2 border-t pt-3">
          <Button variant="outline" onClick={() => { setDraft(null); setValidationError(null); onClearAll() }}>{text('Clear all filters')}</Button>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{text('Cancel')}</Button>
          <Button onClick={apply}>{text('Apply filters')}</Button>
        </div>
      </>}
    </SheetContent>
  </Sheet>
}
