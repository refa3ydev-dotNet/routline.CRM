'use client'

import React from 'react'
import { SlidersHorizontal, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { reportEnumLabel, reportText } from '@/lib/reports-i18n'
import { useReportsFilters } from './reports-filters'
import { ReportsDateRange } from './reports-date-range'
import { ReportsMultiSelect } from './reports-multi-select'
import { useReportsActiveFilters } from './use-reports-active-filters'

export function ReportsFilterBar() {
  const { language, dir } = useSettingsLanguage()
  const { filters, activeTab, setFilters, resetFilters, activeFilterCount, metadata } =
    useReportsFilters()
  const { chips } = useReportsActiveFilters()
  const [moreOpen, setMoreOpen] = React.useState(false)

  const current = filters[activeTab]

  const ownerOptions = React.useMemo(
    () => (metadata?.owners ?? []).map((o) => ({ value: o.id, label: o.name })),
    [metadata?.owners]
  )
  const teamOptions = React.useMemo(
    () => (metadata?.teams ?? []).map((t) => ({ value: t.id, label: t.name })),
    [metadata?.teams]
  )
  const currencyOptions = React.useMemo(
    () => (metadata?.currencies ?? []).map((c) => ({ value: c, label: c })),
    [metadata?.currencies]
  )
  const productOptions = React.useMemo(
    () => (metadata?.products ?? []).map((p) => ({ value: p.id, label: p.name })),
    [metadata?.products]
  )

  const stageOptions = React.useMemo(() => {
    const pid = filters.sales.pipelineId
    return (metadata?.stages ?? [])
      .filter((s) => !pid || s.pipeline_id === pid)
      .map((s) => ({ value: s.id, label: s.name }))
  }, [metadata?.stages, filters.sales.pipelineId])

  const supportsCurrencyFilter =
    activeTab === 'executive' ||
    activeTab === 'sales' ||
    activeTab === 'customers' ||
    activeTab === 'orders-products'

  return (
    <div className="mb-6 space-y-2.5" dir={dir}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <ReportsDateRange
            preset={current.preset}
            fromDate={current.fromDate}
            toDate={current.toDate}
            groupBy={current.groupBy}
            onChange={(next) => setFilters(activeTab, next)}
          />

          <Popover open={moreOpen} onOpenChange={setMoreOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="h-9 gap-2 text-[13px] cursor-pointer">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{reportText(language, 'More Filters')}</span>
                {activeFilterCount > 0 && (
                  <Badge variant="secondary" className="h-5 px-1.5 text-[11px] font-semibold">
                    {activeFilterCount}
                  </Badge>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[340px] p-4" align="start" dir={dir}>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold">{reportText(language, 'Filters')}</span>
                  {activeFilterCount > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => resetFilters(activeTab)}
                    >
                      {reportText(language, 'Reset Filters')}
                    </Button>
                  )}
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-[12px] font-medium text-muted-foreground mb-1 block">
                      {reportText(language, 'Owner')}
                    </label>
                    <ReportsMultiSelect
                      label={reportText(language, 'All Owners')}
                      options={ownerOptions}
                      selected={current.ownerIds}
                      onChange={(vals) => setFilters(activeTab, { ownerIds: vals })}
                    />
                  </div>

                  {teamOptions.length > 0 && (
                    <div>
                      <label className="text-[12px] font-medium text-muted-foreground mb-1 block">
                        {reportText(language, 'Team')}
                      </label>
                      <ReportsMultiSelect
                        label={reportText(language, 'All Teams')}
                        options={teamOptions}
                        selected={current.teamIds}
                        onChange={(vals) => setFilters(activeTab, { teamIds: vals })}
                      />
                    </div>
                  )}

                  {supportsCurrencyFilter && currencyOptions.length > 0 && (
                    <div>
                      <label className="text-[12px] font-medium text-muted-foreground mb-1 block">
                        {reportText(language, 'Currency')}
                      </label>
                      <ReportsMultiSelect
                        label={reportText(language, 'All Currencies')}
                        options={currencyOptions}
                        selected={current.currencies}
                        onChange={(vals) => setFilters(activeTab, { currencies: vals })}
                      />
                    </div>
                  )}

                  {activeTab === 'sales' && (
                    <>
                      <div>
                        <label className="text-[12px] font-medium text-muted-foreground mb-1 block">
                          {reportText(language, 'Pipeline')}
                        </label>
                        <Select
                          value={filters.sales.pipelineId ?? '__all__'}
                          onValueChange={(v) =>
                            setFilters('sales', { pipelineId: v === '__all__' ? null : v })
                          }
                          dir={dir}
                        >
                          <SelectTrigger className="h-9 text-[13px] cursor-pointer">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent dir={dir}>
                            <SelectItem value="__all__" className="cursor-pointer">
                              {reportText(language, 'All Pipelines')}
                            </SelectItem>
                            {(metadata?.pipelines ?? []).map((p) => (
                              <SelectItem key={p.id} value={p.id} className="cursor-pointer">
                                {p.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <label className="text-[12px] font-medium text-muted-foreground mb-1 block">
                          {reportText(language, 'Stage')}
                        </label>
                        <ReportsMultiSelect
                          label={reportText(language, 'All Stages')}
                          options={stageOptions}
                          selected={filters.sales.stageIds}
                          onChange={(vals) => setFilters('sales', { stageIds: vals })}
                        />
                      </div>
                    </>
                  )}

                  {activeTab === 'customers' && (
                    <div>
                      <label className="text-[12px] font-medium text-muted-foreground mb-1 block">
                        {reportText(language, 'Lead Source')}
                      </label>
                      <ReportsMultiSelect
                        label={reportText(language, 'All Sources')}
                        options={metadata?.contact_sources ?? []}
                        selected={filters.customers.sources}
                        onChange={(vals) => setFilters('customers', { sources: vals })}
                      />
                    </div>
                  )}

                  {activeTab === 'orders-products' && (
                    <>
                      <div>
                        <label className="text-[12px] font-medium text-muted-foreground mb-1 block">
                          {reportText(language, 'Order Status')}
                        </label>
                        <ReportsMultiSelect
                          label={reportText(language, 'All Statuses')}
                          options={(metadata?.order_statuses ?? []).map((s) => ({
                            value: s,
                            label: reportEnumLabel(language, s),
                          }))}
                          selected={filters['orders-products'].orderStatuses}
                          onChange={(vals) =>
                            setFilters('orders-products', { orderStatuses: vals })
                          }
                        />
                      </div>
                      <div>
                        <label className="text-[12px] font-medium text-muted-foreground mb-1 block">
                          {reportText(language, 'Product')}
                        </label>
                        <ReportsMultiSelect
                          label={reportText(language, 'All Products')}
                          options={productOptions}
                          selected={filters['orders-products'].productIds}
                          onChange={(vals) => setFilters('orders-products', { productIds: vals })}
                        />
                      </div>
                    </>
                  )}

                  {activeTab === 'support' && (
                    <>
                      <div>
                        <label className="text-[12px] font-medium text-muted-foreground mb-1 block">
                          {reportText(language, 'Ticket Status')}
                        </label>
                        <ReportsMultiSelect
                          label={reportText(language, 'All Statuses')}
                          options={(metadata?.ticket_statuses ?? []).map((s) => ({
                            value: s,
                            label: reportEnumLabel(language, s),
                          }))}
                          selected={filters.support.ticketStatuses}
                          onChange={(vals) => setFilters('support', { ticketStatuses: vals })}
                        />
                      </div>
                      <div>
                        <label className="text-[12px] font-medium text-muted-foreground mb-1 block">
                          {reportText(language, 'Priority')}
                        </label>
                        <ReportsMultiSelect
                          label={reportText(language, 'All Priorities')}
                          options={(metadata?.ticket_priorities ?? []).map((s) => ({
                            value: s,
                            label: reportEnumLabel(language, s),
                          }))}
                          selected={filters.support.ticketPriorities}
                          onChange={(vals) => setFilters('support', { ticketPriorities: vals })}
                        />
                      </div>
                      {(metadata?.ticket_categories ?? []).length > 0 && (
                        <div>
                          <label className="text-[12px] font-medium text-muted-foreground mb-1 block">
                            {reportText(language, 'Category')}
                          </label>
                          <ReportsMultiSelect
                            label={reportText(language, 'All Categories')}
                            options={metadata?.ticket_categories ?? []}
                            selected={filters.support.ticketCategories}
                            onChange={(vals) => setFilters('support', { ticketCategories: vals })}
                          />
                        </div>
                      )}
                    </>
                  )}

                  {activeTab === 'productivity' && (
                    <>
                      <div>
                        <label className="text-[12px] font-medium text-muted-foreground mb-1 block">
                          {reportText(language, 'Task Status')}
                        </label>
                        <ReportsMultiSelect
                          label={reportText(language, 'All Statuses')}
                          options={(metadata?.task_statuses ?? []).map((s) => ({
                            value: s,
                            label: reportEnumLabel(language, s),
                          }))}
                          selected={filters.productivity.taskStatuses}
                          onChange={(vals) => setFilters('productivity', { taskStatuses: vals })}
                        />
                      </div>
                      <div>
                        <label className="text-[12px] font-medium text-muted-foreground mb-1 block">
                          {reportText(language, 'Priority')}
                        </label>
                        <ReportsMultiSelect
                          label={reportText(language, 'All Priorities')}
                          options={(metadata?.task_priorities ?? []).map((s) => ({
                            value: s,
                            label: reportEnumLabel(language, s),
                          }))}
                          selected={filters.productivity.taskPriorities}
                          onChange={(vals) => setFilters('productivity', { taskPriorities: vals })}
                        />
                      </div>
                    </>
                  )}

                  {activeTab === 'calls-log' && (
                    <>
                      <div>
                        <label className="text-[12px] font-medium text-muted-foreground mb-1 block">
                          {reportText(language, 'Direction')}
                        </label>
                        <ReportsMultiSelect
                          label={reportText(language, 'All Directions')}
                          options={(metadata?.call_directions ?? []).map((s) => ({
                            value: s,
                            label: reportEnumLabel(language, s),
                          }))}
                          selected={filters['calls-log'].callDirections}
                          onChange={(vals) => setFilters('calls-log', { callDirections: vals })}
                        />
                      </div>
                      <div>
                        <label className="text-[12px] font-medium text-muted-foreground mb-1 block">
                          {reportText(language, 'Outcome')}
                        </label>
                        <ReportsMultiSelect
                          label={reportText(language, 'All Outcomes')}
                          options={(metadata?.call_outcomes ?? []).map((s) => ({
                            value: s,
                            label: reportEnumLabel(language, s),
                          }))}
                          selected={filters['calls-log'].callOutcomes}
                          onChange={(vals) => setFilters('calls-log', { callOutcomes: vals })}
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <Badge
              key={chip.id}
              variant="secondary"
              className="gap-1.5 px-2.5 py-1 text-xs font-normal"
            >
              <span className="text-muted-foreground">{chip.label}:</span>
              <span className="font-medium max-w-[200px] truncate">{chip.value}</span>
              <button
                type="button"
                aria-label={chip.label}
                onClick={chip.onRemove}
                className="ms-0.5 hover:text-foreground text-muted-foreground cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs text-muted-foreground cursor-pointer"
            onClick={() => resetFilters(activeTab)}
          >
            {reportText(language, 'Reset Filters')}
          </Button>
        </div>
      )}
    </div>
  )
}
