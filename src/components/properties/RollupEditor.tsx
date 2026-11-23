"use client";

import { propertyObjectLabel } from '@/components/properties/property-labels';
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider";
import React, { useState, useRef } from "react";
import { ChevronDown } from "lucide-react";
import { PropertyFormState } from "./CreatePropertyFormState";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface RollupEditorProps {
  form: PropertyFormState;
  setForm: React.Dispatch<React.SetStateAction<PropertyFormState>>;
}

const RECORD_TYPES = [
  'Call', 'Campaign', 'Cart', 'Company', 'Contact',
  'Credit memo', 'Deal', 'Invoice', 'Meeting', 'Order',
  'Payment', 'Quote', 'Subscription', 'Ticket'
];



export function RollupEditor({ form, setForm }: RollupEditorProps) {
  const { dir, t } = useSettingsLanguage();

  const ROLLUP_DESCRIPTIONS: Record<string, string> = {
    min: t("props.rollupMinHint"),
    max: t("props.rollupMaxHint"),
    count: t("props.rollupCountHint"),
    sum: t("props.rollupSumHint"),
    average: t("props.rollupAverageHint"),
    earliest_date: t("props.rollupEarliestHint"),
    latest_date: t("props.rollupLatestHint"),
  };

  const [rollupRecordOpen, setRollupRecordOpen] = useState(false);
  const [rollupNumberFormatOpen, setRollupNumberFormatOpen] = useState(false);
  const rollupNumberFormatRef = useRef<HTMLDivElement>(null);

  return (
    <div className="space-y-6">
      <p className="text-sm">
        <a href="#" className="text-status-success underline font-medium">{t("props.learnMore")}</a>
        {' '}{t("props.rollupLearnMore")}
      </p>

      {/* Rollup type */}
      <div className="space-y-1">
        <label className="text-sm font-medium">{t("props.rollupType")}</label>
        <p className="text-xs text-muted-foreground">
          {ROLLUP_DESCRIPTIONS[form.rollup_type] || ''}
        </p>
        <Select dir={dir} value={form.rollup_type} onValueChange={(v) => setForm(p => ({ ...p, rollup_type: v as any }))}>
          <SelectTrigger className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="min">{t("props.min")}</SelectItem>
            <SelectItem value="max">{t("props.max")}</SelectItem>
            <SelectItem value="count">{t("props.count")}</SelectItem>
            <SelectItem value="sum">{t("props.sum")}</SelectItem>
            <SelectItem value="average">{t("props.average")}</SelectItem>
            <SelectItem value="earliest_date">{t("props.earliestDate")}</SelectItem>
            <SelectItem value="latest_date">{t("props.latestDate")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Number format — only for numeric rollup types */}
      {['min', 'max', 'count', 'sum', 'average'].includes(form.rollup_type) && (
        <div className="space-y-1">
          <label className="text-sm font-medium">{t("props.numberFormatRequired")}</label>
          {(() => {
            const ROLLUP_NUMBER_FORMATS = [
              { value: 'formatted', label: t("props.formattedNumber"), description: t("props.formatAsNumber") },
              { value: 'unformatted', label: t("props.unformattedNumber"), description: t("props.removeFormatting") },
              { value: 'currency', label: t("defaults.tab.currency"), description: t("props.formatAsCurrency") },
              { value: 'percentage', label: t("props.percentage"), description: t("props.formatAsPercentage") },
              { value: 'duration', label: t("props.duration"), description: t("props.formatAsDuration") },
            ];
            return (
              <div className="relative" ref={rollupNumberFormatRef}>
                <button
                  type="button"
                  onClick={() => setRollupNumberFormatOpen(!rollupNumberFormatOpen)}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm flex justify-between items-center focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <span>{ROLLUP_NUMBER_FORMATS.find(f => f.value === form.rollup_number_format)?.label}</span>
                  <ChevronDown className="w-4 h-4 shrink-0 opacity-50" />
                </button>
                {rollupNumberFormatOpen && (
                  <div className="absolute z-[200] w-full border rounded-md bg-background shadow-md mt-1">
                    {ROLLUP_NUMBER_FORMATS.map(opt => (
                      <div
                        key={opt.value}
                        onClick={() => {
                          setForm(p => ({ ...p, rollup_number_format: opt.value }));
                          setRollupNumberFormatOpen(false);
                        }}
                        className={`px-3 py-2 cursor-pointer hover:bg-muted ${form.rollup_number_format === opt.value ? 'bg-muted/50' : ''}`}
                      >
                        <p className="text-sm font-medium">{opt.label}</p>
                        <p className="text-xs text-muted-foreground">{opt.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* Date display format — only for date rollup types */}
      {['earliest_date', 'latest_date'].includes(form.rollup_type) && (
        <div className="space-y-3">
          <p className="font-medium text-sm">{t("props.dateAppearance")}</p>

          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="radio"
              name="rollup_date_format"
              value="date_only"
              checked={form.rollup_date_format === 'date_only'}
              onChange={() => setForm(p => ({ ...p, rollup_date_format: 'date_only' }))}
              className="mt-1"
            />
            <div>
              <p className="text-sm font-medium">{t("props.showDate")}</p>
              <p className="text-xs text-muted-foreground">
                {t("props.examplesCaption")} {new Date().toLocaleDateString('en-US', { month:'2-digit', day:'2-digit', year:'numeric' }).replace(/\//g, '-')}
              </p>
            </div>
          </label>

          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="radio"
              name="rollup_date_format"
              value="date_relative"
              checked={form.rollup_date_format === 'date_relative'}
              onChange={() => setForm(p => ({ ...p, rollup_date_format: 'date_relative' }))}
              className="mt-1"
            />
            <div>
              <p className="text-sm font-medium">{t("props.showDateRelative")}</p>
              <p className="text-xs text-muted-foreground">
                {t("props.examplesCaption")} {new Date().toLocaleDateString('en-US', { month:'2-digit', day:'2-digit', year:'numeric' }).replace(/\//g, '-')} {t("props.daysAgoExample")}
              </p>
            </div>
          </label>
        </div>
      )}

      {/* Associated record type — always shown */}
      <div className="space-y-1">
        <label className="text-sm font-medium">{t("props.associatedRecordType")}</label>
        <div className="relative">
          <button
            type="button"
            onClick={() => setRollupRecordOpen(o => !o)}
            className="w-full border rounded-md px-3 py-2 flex justify-between items-center text-sm bg-background"
          >
            {(form.rollup_associated_record_type && propertyObjectLabel(t, form.rollup_associated_record_type)) || <span className="text-muted-foreground">{t("psets.search")}</span>}
            <ChevronDown className="w-4 h-4 ms-2 shrink-0" />
          </button>
          {rollupRecordOpen && (
            <div className="absolute z-50 w-full border rounded-md bg-background shadow-md mt-1">
              <div className="p-2 border-b">
                <input
                  autoFocus
                  placeholder={t("psets.search")}
                  value={form.rollup_record_search}
                  onChange={e => setForm(p => ({ ...p, rollup_record_search: e.target.value }))}
                  className="w-full outline-none text-sm px-2 py-1 border rounded-full"
                />
              </div>
              <div className="max-h-48 overflow-y-auto">
                {RECORD_TYPES
                  .filter(r => propertyObjectLabel(t, r).toLowerCase().includes(form.rollup_record_search.toLowerCase()) || r.toLowerCase().includes(form.rollup_record_search.toLowerCase()))
                  .map(r => (
                    <div
                      key={r}
                      onClick={() => {
                        setForm(p => ({ ...p, rollup_associated_record_type: r, rollup_record_search: '' }));
                        setRollupRecordOpen(false);
                      }}
                      className="px-3 py-2 text-sm hover:bg-muted cursor-pointer"
                    >
                      {propertyObjectLabel(t, r)}
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
