'use client';

import { propertyMessage } from '@/components/properties/property-labels';
import { propertyFieldLabel, propertyCategoryLabel } from '@/components/properties/property-labels';
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider";
import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from '@/components/ui/command';
import { 
  Loader2, 
  Check,
  Type, 
  AlignLeft, 
  Phone, 
  FileText,
  Lock,
  CheckSquare, 
  ListChecks, 
  Calendar,
  Clock, 
  ChevronDownSquare, 
  CircleDot,
  Hash, 
  DollarSign, 
  Percent, 
  Palette,
  FileBox
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';

interface FieldType {
  name: string;
  label: string;
  category: string;
  icon?: string;
  description?: string;
  display_order?: number;
  locked?: boolean;
}

interface FieldTypeSelectorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

const getFieldTypeIcon = (type: string, className: string = "w-4 h-4") => {
  switch (type) {
    case 'single_line_text': return <Type className={className} />;
    case 'multi_line_text': return <AlignLeft className={className} />;
    case 'phone_number': return <Phone className={className} />;

    case 'rich_text': return <FileText className={className} />;
    case 'single_checkbox': return <CheckSquare className={className} />;
    case 'multiple_checkboxes': return <ListChecks className={className} />;
    case 'date_picker': return <Calendar className={className} />;
    case 'date_time_picker': return <Clock className={className} />;
    case 'dropdown_select': return <ChevronDownSquare className={className} />;
    case 'radio_select': return <CircleDot className={className} />;
    case 'number': return <Hash className={className} />;
    case 'currency': return <DollarSign className={className} />;
    case 'percent': return <Percent className={className} />;
    case 'color_picker': return <Palette className={className} />;
    default: return <FileBox className={className} />;
  }
};

export default function FieldTypeSelector({
  value,
  onChange,
  placeholder,
}: FieldTypeSelectorProps) {
  const { dir, t } = useSettingsLanguage();

  const [fieldTypes, setFieldTypes] = useState<FieldType[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchFieldTypes = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await api.get<{ data: FieldType[]; fieldTypes: FieldType[] }>('/field-types');
      if (error) throw new Error(error);
      // Handle both real API format { fieldTypes: [] } and mock API format { data: [] }
      const types = data?.fieldTypes || data?.data || [];
      setFieldTypes(types);
    } catch (err) {
      // Never present a local list as if it were the workspace catalog.
      setFieldTypes([]);
      setLoadError(err instanceof Error ? err.message : "Could not load field types.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => active ? fetchFieldTypes() : undefined);
    return () => { active = false };
  }, [fetchFieldTypes]);

  const filteredFieldTypes = fieldTypes.filter(
    (type) =>
      propertyFieldLabel(t, type.name, type.label).toLowerCase().includes(searchTerm.toLowerCase()) ||
      propertyCategoryLabel(t, type.category).toLowerCase().includes(searchTerm.toLowerCase()) ||
      type.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
      type.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      type.category.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  // Group by category
  const grouped = React.useMemo(() => {
    const map: Record<string, FieldType[]> = {};
    filteredFieldTypes.forEach((type) => {
      if (!map[type.category]) map[type.category] = [];
      map[type.category].push(type);
    });
    return map;
  }, [filteredFieldTypes]);

  const selected = fieldTypes.find((t) => t.name === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-label={t("props.fieldType")}
          aria-expanded={open}
          className="w-full justify-between bg-card border-border hover:bg-accent font-normal"
        >
          {selected ? (
            <span className="flex items-center gap-2">
              <span className="flex items-center justify-center w-5">{getFieldTypeIcon(selected.name, "w-4 h-4 text-muted-foreground/60")}</span>
              {propertyFieldLabel(t, selected.name, selected.label)}
            </span>
          ) : (
            <span className="text-muted-foreground/60">{placeholder ?? t("props.selectFieldType")}</span>
          )}
          <svg className="ms-2 h-4 w-4 shrink-0 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l4-4 4 4M8 15l4 4 4-4" />
          </svg>
        </Button>
      </PopoverTrigger>

      <PopoverContent dir={dir} className="w-[300px] p-0 z-[9999]" align="start">
        {loading ? (
          <div className="flex h-[200px] items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground/60" />
          </div>
        ) : loadError ? (
          <div role="alert" className="space-y-3 p-4 text-[13px]">
            <p className="text-destructive">{propertyMessage(t, loadError)}</p>
            <Button size="sm" variant="outline" onClick={() => { void fetchFieldTypes(); }}>{t("common.retry")}</Button>
          </div>
        ) : (
          <Command className="overflow-visible">
            <CommandInput
              placeholder={t("props.fieldTypesSearch")}
              value={searchTerm}
              onValueChange={setSearchTerm}
            />
            <CommandList
              onWheel={(e) => e.stopPropagation()}
              className="max-h-[320px] overflow-y-auto overscroll-contain"
            >
              <CommandEmpty>{t("props.fieldTypesEmpty")}</CommandEmpty>
              {Object.entries(grouped).map(([category, types]) => (
                <CommandGroup key={category} heading={propertyCategoryLabel(t, category)}>
                  {types.map((type) => (
                    <CommandItem
                      key={type.name}
                      value={type.name} keywords={[type.label, propertyFieldLabel(t, type.name, type.label), propertyCategoryLabel(t, type.category)]}
                      disabled={type.locked}
                      onSelect={() => {
                        onChange(type.name);
                        setOpen(false);
                        setSearchTerm('');
                      }}
                      className="flex items-center gap-2 cursor-pointer"
                    >
                      <span className="flex items-center justify-center w-5 shrink-0">
                        {getFieldTypeIcon(type.name, "w-4 h-4 text-muted-foreground/60")}
                      </span>
                      <span className="flex-1">{propertyFieldLabel(t, type.name, type.label)}</span>
                      {type.locked && <Lock className="h-3.5 w-3.5" />}
                      {value === type.name && (
                        <Check className="h-4 w-4 text-primary shrink-0" />
                      )}
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))}
            </CommandList>
          </Command>
        )}
      </PopoverContent>
    </Popover>
  );
}
