"use client";

import * as React from "react";
import { Search, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { displayText, type CrmDisplayProps } from "@/lib/application-i18n";
import { datePresetLabel } from "@/lib/crm-filter-labels";

interface SearchablePropertyFilterProps extends CrmDisplayProps {
  label: string;
  options: (string | { value: string, label: string, color?: string, badgeColor?: string })[];
  selected: string[];
  onToggle: (values: string[]) => void;
  children: React.ReactNode;
}

export function SearchablePropertyFilter({
  label,
  options,
  selected,
  onToggle,
  children,
  language,
  dir,
}: SearchablePropertyFilterProps) {
  const text = (value: string, params?: Record<string, string | number>) => displayText({ language }, value, params);
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");

  const filteredOptions = options.filter((opt) => {
    const label = typeof opt === "string" ? opt : opt.label;
    return label.toLowerCase().includes(search.toLowerCase());
  });

  const toggleOption = (opt: string) => {
    const newSelected = selected.includes(opt)
      ? selected.filter((s) => s !== opt)
      : [...selected, opt];
    onToggle(newSelected);
  };

  return (
    <Popover open={open} onOpenChange={(v) => { setOpen(v); if (!v) setSearch("") }}>
      <PopoverTrigger asChild>
        {children}
      </PopoverTrigger>
      <PopoverContent dir={dir} className="w-[280px] p-0" align="start">
        <div className="flex flex-col h-[400px]">
          <div className="p-2 border-b">
            <div className="relative">
              <Search className="absolute start-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={text('Search {label}...', { label })}
                className="ps-8 h-9 text-sm border-none focus-visible:ring-0"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto max-h-[300px]">
            <div className="p-1">
              {filteredOptions.length === 0 ? (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  {text('No options found')}
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const val = typeof opt === "string" ? opt : opt.value;
                  const labelStr = typeof opt === "string" ? opt : opt.label;
                  const badgeColor = typeof opt === "string" ? undefined : opt.badgeColor;
                  const optColor = typeof opt === "string" ? undefined : opt.color;
                  const isSelected = selected.includes(val);

                  return (
                    <div
                      key={val}
                      className={cn(
                        "flex items-center gap-2 px-2 py-1.5 rounded-sm cursor-pointer hover:bg-muted text-[13px] group",
                        isSelected && "bg-muted"
                      )}
                      onClick={() => toggleOption(val)}
                    >
                      <Checkbox
                        checked={isSelected}
                        className="h-3.5 w-3.5 border-input data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                      />
                      <div className="flex items-center gap-2 flex-1 truncate">
                        {optColor ? (
                          <Badge className="font-bold rounded-full px-3 py-0.5 border-0 shadow-sm whitespace-nowrap" style={{ backgroundColor: optColor, color: "#fff" }}>
                            {labelStr}
                          </Badge>
                        ) : badgeColor ? (
                          <Badge className={cn("font-bold rounded-full px-3 py-0.5 border-0 shadow-sm whitespace-nowrap", badgeColor)}>
                            {labelStr}
                          </Badge>
                        ) : (
                          <span className={cn(
                            "truncate",
                            isSelected ? "font-medium text-foreground" : "text-foreground/80"
                          )}>
                            {labelStr}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
          {selected.length > 0 && (
            <div className="p-2 border-t bg-muted/50 flex items-center justify-between">
              <span className="text-[11px] text-muted-foreground font-medium">
                {text('{count} selected', { count: selected.length })}
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-[11px] px-2 text-primary hover:text-primary/80 hover:bg-transparent p-0"
                onClick={() => onToggle([])}
              >
                {text('Clear all')}
              </Button>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

interface SimplePropertyFilterProps extends CrmDisplayProps {
  label: string;
  options: (string | { value: string, label: string, color?: string, badgeColor?: string })[];
  selected: string[];
  onToggle: (values: string[]) => void;
  children: React.ReactNode;
}

export function SimplePropertyFilter({
  options,
  selected,
  onToggle,
  children,
  language,
  dir,
}: SimplePropertyFilterProps) {
  const text = (value: string, params?: Record<string, string | number>) => displayText({ language }, value, params);
  const [open, setOpen] = React.useState(false);

  const toggleOption = (opt: string) => {
    const newSelected = selected.includes(opt)
      ? selected.filter((s) => s !== opt)
      : [...selected, opt];
    onToggle(newSelected);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {children}
      </PopoverTrigger>
      <PopoverContent dir={dir} className="w-[240px] p-0" align="start">
        <div className="flex flex-col flex-1 overflow-y-auto py-1">
          {options.map((opt, idx) => {
            const val = typeof opt === "string" ? opt : opt.value;
            const labelStr = typeof opt === "string" ? opt : opt.label;
            const badgeColor = typeof opt === "string" ? undefined : opt.badgeColor;
            const optColor = typeof opt === "string" ? undefined : opt.color;
            const isSelected = selected.includes(val);

            return (
              <label
                key={`${val}-${idx}`}
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 cursor-pointer hover:bg-muted text-[13px]",
                  isSelected && "bg-muted"
                )}
              >
                <Checkbox
                  checked={isSelected}
                  onCheckedChange={() => toggleOption(val)}
                  className="h-3.5 w-3.5 border-input data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                />
                <div className="flex items-center gap-2 flex-1 truncate text-left">
                  {optColor ? (
                    <Badge className="font-bold rounded-full px-3 py-0.5 border-0 shadow-sm whitespace-nowrap" style={{ backgroundColor: optColor, color: "#fff" }}>
                      {labelStr}
                    </Badge>
                  ) : badgeColor ? (
                    <Badge className={cn("font-bold rounded-full px-3 py-0.5 border-0 shadow-sm whitespace-nowrap", badgeColor)}>
                      {labelStr}
                    </Badge>
                  ) : (
                    <span className="text-foreground/80 truncate">{labelStr}</span>
                  )}
                </div>
              </label>
            );
          })}
        </div>
        {selected.length > 0 && (
          <div className="p-2 border-t bg-muted/50 flex items-center justify-between">
            <span className="text-[11px] text-muted-foreground font-medium">
              {text('{count} selected', { count: selected.length })}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-[11px] px-2 text-primary hover:text-primary/80 hover:bg-transparent p-0"
              onClick={() => onToggle([])}
            >
              {text('Clear all')}
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

interface TextPropertyFilterProps extends CrmDisplayProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  children: React.ReactNode;
}

export function TextPropertyFilter({
  label,
  value,
  onChange,
  children,
  language,
  dir,
}: TextPropertyFilterProps) {
  const text = (value: string, params?: Record<string, string | number>) => displayText({ language }, value, params);
  const [open, setOpen] = React.useState(false);
  const [localValue, setLocalValue] = React.useState(value);

  React.useEffect(() => {
    setLocalValue(value);
  }, [value]);

  const handleApply = () => {
    onChange(localValue);
    setOpen(false);
  };

  const handleClear = () => {
    setLocalValue("");
    onChange("");
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {children}
      </PopoverTrigger>
      <PopoverContent dir={dir} className="w-[280px] p-3" align="start">
        <div className="space-y-3">
          <div className="space-y-1.5">
            <h4 className="text-[13px] font-semibold text-foreground">{label}</h4>
            <div className="relative">
              <Input
                placeholder={text('Filter by {label}...', { label: label.toLowerCase() })}
                className="h-9 text-[13px] pe-8"
                value={localValue}
                onChange={(e) => setLocalValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleApply();
                }}
              />
              {localValue && (
                <button
                  onClick={() => setLocalValue("")}
                  className="absolute end-2 top-2.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-[12px] px-2 text-muted-foreground hover:text-foreground"
              onClick={handleClear}
            >
              {text('Clear')}
            </Button>
            <Button
              size="sm"
              className="h-8 text-[12px] px-3 bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={handleApply}
            >
              {text('Apply')}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

interface DateQuickFilterProps extends CrmDisplayProps {
  selected: string;
  onSelect: (val: string) => void;
  children: React.ReactNode;
}

export function DateQuickFilter({
  selected,
  onSelect,
  children,
  language,
  dir,
}: DateQuickFilterProps) {
  const text = (value: string, params?: Record<string, string | number>) => displayText({ language }, value, params);
  const [open, setOpen] = React.useState(false);

  // The value is the preset code the server resolves; only the label is display text. English keeps
  // the label this picker has always shown, and Arabic is looked up by the code itself.
  const preset = (code: string, english: string) => datePresetLabel(language ?? 'en', code, english);
  const dateOptions = [
    { label: text("All time"), value: "" },
    { label: preset("today", "Today"), value: "today" },
    { label: preset("yesterday", "Yesterday"), value: "yesterday" },
    { label: preset("last_7_days", "Last 7 days"), value: "last_7_days" },
    { label: preset("last_30_days", "Last 30 days"), value: "last_30_days" },
    { label: preset("last_90_days", "Last 90 days"), value: "last_90_days" },
    { label: preset("this_month", "This month"), value: "this_month" },
    { label: preset("last_month", "Last month"), value: "last_month" },
    { label: text("Custom range..."), value: "custom" },
  ];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {children}
      </PopoverTrigger>
      <PopoverContent dir={dir} className="w-[200px] p-0" align="start">
        <div className="py-1">
          {dateOptions.map((opt) => (
            <div
              key={opt.value}
              className={cn(
                "flex items-center justify-between px-3 py-1.5 cursor-pointer hover:bg-muted text-[13px]",
                selected === opt.value && "bg-muted"
              )}
              onClick={() => {
                onSelect(opt.value);
                setOpen(false);
              }}
            >
              <span className={cn(
                selected === opt.value ? "text-foreground font-medium" : "text-muted-foreground"
              )}>
                {opt.label}
              </span>
              {selected === opt.value && (
                <Check className="h-3.5 w-3.5 text-primary" />
              )}
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

interface NumberPropertyFilterProps extends CrmDisplayProps {
  label: string;
  value: string | { min?: number; max?: number };
  onChange: (val: { min?: number; max?: number } | undefined) => void;
  children: React.ReactNode;
}

export function NumberPropertyFilter({
  label,
  value,
  onChange,
  children,
  language,
  dir,
}: NumberPropertyFilterProps) {
  const text = (value: string, params?: Record<string, string | number>) => displayText({ language }, value, params);
  const [open, setOpen] = React.useState(false);
  const min = typeof value === 'object' ? value.min : undefined;
  const max = typeof value === 'object' ? value.max : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {children}
      </PopoverTrigger>
      <PopoverContent dir={dir} className="w-[280px] p-3" align="start">
        <div className="space-y-3">
          <h4 className="text-[13px] font-semibold text-foreground">{label}</h4>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] text-muted-foreground uppercase font-bold">{text('Min')}</label>
              <Input
                type="number"
                placeholder={text('Min')}
                className="h-9 text-[13px]"
                value={min ?? ""}
                onChange={(e) => onChange({ ... (typeof value === 'object' ? value : {}), min: e.target.value ? Number(e.target.value) : undefined })}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-muted-foreground uppercase font-bold">{text('Max')}</label>
              <Input
                type="number"
                placeholder={text('Max')}
                className="h-9 text-[13px]"
                value={max ?? ""}
                onChange={(e) => onChange({ ... (typeof value === 'object' ? value : {}), max: e.target.value ? Number(e.target.value) : undefined })}
              />
            </div>
          </div>
          <div className="flex items-center justify-between pt-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-[12px] text-muted-foreground hover:text-foreground"
              onClick={() => onChange(undefined)}
            >
              {text('Clear')}
            </Button>
            <Button
              size="sm"
              className="h-8 text-[12px] bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={() => setOpen(false)}
            >
              {text('Apply')}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
