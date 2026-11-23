'use client'

import { useMemo } from 'react'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'

export interface FilterChip {
  id: string
  label: string
  value: string
  onRemove: () => void
}
import {
  formatReportDate,
  REPORT_GROUP_BY_LABELS,
  REPORT_PRESET_LABELS,
  reportEnumLabel,
  reportText,
} from '@/lib/reports-i18n'
import { useReportsFilters } from './reports-filters'

export function useReportsActiveFilters() {
  const { language } = useSettingsLanguage()
  const { filters, activeTab, setFilters, metadata } = useReportsFilters()

  const ownerNames = useMemo(
    () => new Map((metadata?.owners ?? []).map((o) => [o.id, o.name])),
    [metadata?.owners]
  )
  const teamNames = useMemo(
    () => new Map((metadata?.teams ?? []).map((t) => [t.id, t.name])),
    [metadata?.teams]
  )
  const pipelineNames = useMemo(
    () => new Map((metadata?.pipelines ?? []).map((p) => [p.id, p.name])),
    [metadata?.pipelines]
  )
  const stageNames = useMemo(
    () => new Map((metadata?.stages ?? []).map((s) => [s.id, s.name])),
    [metadata?.stages]
  )
  const productNames = useMemo(
    () => new Map((metadata?.products ?? []).map((p) => [p.id, p.name])),
    [metadata?.products]
  )

  const chips = useMemo<FilterChip[]>(() => {
    const result: FilterChip[] = []
    const current = filters[activeTab]

    if (current.preset !== 'this_month') {
      const valueText =
        current.preset === 'custom' && (current.fromDate || current.toDate)
          ? `${current.fromDate ? formatReportDate(language, current.fromDate) : '...'} - ${current.toDate ? formatReportDate(language, current.toDate) : '...'}`
          : reportText(language, REPORT_PRESET_LABELS[current.preset])
      result.push({
        id: `${activeTab}-preset`,
        label: reportText(language, 'Date Range'),
        value: valueText,
        onRemove: () =>
          setFilters(activeTab, {
            preset: 'this_month',
            fromDate: undefined,
            toDate: undefined,
          }),
      })
    }

    if (current.groupBy !== 'auto') {
      result.push({
        id: `${activeTab}-groupby`,
        label: reportText(language, 'Granularity'),
        value: reportText(language, REPORT_GROUP_BY_LABELS[current.groupBy]),
        onRemove: () => setFilters(activeTab, { groupBy: 'auto' }),
      })
    }

    if (current.ownerIds.length > 0) {
      result.push({
        id: `${activeTab}-owners`,
        label: reportText(language, 'Owner'),
        value: current.ownerIds.map((id) => ownerNames.get(id) ?? id).join(', '),
        onRemove: () => setFilters(activeTab, { ownerIds: [] }),
      })
    }

    if (current.teamIds.length > 0) {
      result.push({
        id: `${activeTab}-teams`,
        label: reportText(language, 'Team'),
        value: current.teamIds.map((id) => teamNames.get(id) ?? id).join(', '),
        onRemove: () => setFilters(activeTab, { teamIds: [] }),
      })
    }

    if (current.currencies.length > 0) {
      result.push({
        id: `${activeTab}-currencies`,
        label: reportText(language, 'Currency'),
        value: current.currencies.join(', '),
        onRemove: () => setFilters(activeTab, { currencies: [] }),
      })
    }

    switch (activeTab) {
      case 'sales': {
        const s = filters.sales
        if (s.pipelineId) {
          result.push({
            id: 'sales-pipeline',
            label: reportText(language, 'Pipeline'),
            value: pipelineNames.get(s.pipelineId) ?? s.pipelineId,
            onRemove: () => setFilters('sales', { pipelineId: null, stageIds: [] }),
          })
        }
        if (s.stageIds.length > 0) {
          result.push({
            id: 'sales-stages',
            label: reportText(language, 'Stage'),
            value: s.stageIds.map((id) => stageNames.get(id) ?? id).join(', '),
            onRemove: () => setFilters('sales', { stageIds: [] }),
          })
        }
        break
      }
      case 'customers': {
        const c = filters.customers
        if (c.sources.length > 0) {
          result.push({
            id: 'customers-sources',
            label: reportText(language, 'Lead Source'),
            value: c.sources.join(', '),
            onRemove: () => setFilters('customers', { sources: [] }),
          })
        }
        break
      }
      case 'orders-products': {
        const o = filters['orders-products']
        if (o.orderStatuses.length > 0) {
          result.push({
            id: 'orders-statuses',
            label: reportText(language, 'Order Status'),
            value: o.orderStatuses.map((v) => reportEnumLabel(language, v)).join(', '),
            onRemove: () => setFilters('orders-products', { orderStatuses: [] }),
          })
        }
        if (o.productIds.length > 0) {
          result.push({
            id: 'orders-products',
            label: reportText(language, 'Product'),
            value: o.productIds.map((id) => productNames.get(id) ?? id).join(', '),
            onRemove: () => setFilters('orders-products', { productIds: [] }),
          })
        }
        break
      }
      case 'support': {
        const sp = filters.support
        if (sp.ticketStatuses.length > 0) {
          result.push({
            id: 'support-statuses',
            label: reportText(language, 'Ticket Status'),
            value: sp.ticketStatuses.map((v) => reportEnumLabel(language, v)).join(', '),
            onRemove: () => setFilters('support', { ticketStatuses: [] }),
          })
        }
        if (sp.ticketPriorities.length > 0) {
          result.push({
            id: 'support-priorities',
            label: reportText(language, 'Priority'),
            value: sp.ticketPriorities.map((v) => reportEnumLabel(language, v)).join(', '),
            onRemove: () => setFilters('support', { ticketPriorities: [] }),
          })
        }
        if (sp.ticketCategories.length > 0) {
          result.push({
            id: 'support-categories',
            label: reportText(language, 'Category'),
            value: sp.ticketCategories.join(', '),
            onRemove: () => setFilters('support', { ticketCategories: [] }),
          })
        }
        break
      }
      case 'productivity': {
        const p = filters.productivity
        if (p.taskStatuses.length > 0) {
          result.push({
            id: 'productivity-statuses',
            label: reportText(language, 'Task Status'),
            value: p.taskStatuses.map((v) => reportEnumLabel(language, v)).join(', '),
            onRemove: () => setFilters('productivity', { taskStatuses: [] }),
          })
        }
        if (p.taskPriorities.length > 0) {
          result.push({
            id: 'productivity-priorities',
            label: reportText(language, 'Priority'),
            value: p.taskPriorities.map((v) => reportEnumLabel(language, v)).join(', '),
            onRemove: () => setFilters('productivity', { taskPriorities: [] }),
          })
        }
        break
      }
      case 'calls-log': {
        const cl = filters['calls-log']
        if (cl.callDirections.length > 0) {
          result.push({
            id: 'calls-directions',
            label: reportText(language, 'Direction'),
            value: cl.callDirections.map((v) => reportEnumLabel(language, v)).join(', '),
            onRemove: () => setFilters('calls-log', { callDirections: [] }),
          })
        }
        if (cl.callOutcomes.length > 0) {
          result.push({
            id: 'calls-outcomes',
            label: reportText(language, 'Outcome'),
            value: cl.callOutcomes.map((v) => reportEnumLabel(language, v)).join(', '),
            onRemove: () => setFilters('calls-log', { callOutcomes: [] }),
          })
        }
        break
      }
    }

    return result
  }, [
    filters,
    activeTab,
    language,
    setFilters,
    ownerNames,
    teamNames,
    pipelineNames,
    stageNames,
    productNames,
  ])

  return { chips }
}
