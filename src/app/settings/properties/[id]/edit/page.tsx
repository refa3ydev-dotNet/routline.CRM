"use client";

import { propertyMessage } from '@/components/properties/property-labels';
import { ar } from 'date-fns/locale';
import { settingsFill } from '@/lib/settings-i18n';
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider";
import React, { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertTriangle, ArrowLeft, Save, BarChart2, Database, CheckCircle2,
  Info, Lock, Users, Loader2, ChevronRight, FileText, Settings2, Shield,
  Eye, ShieldCheck, Plus, X, Type
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/shared/date-picker';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { ColorPickerPopover } from '@/components/shared/color-picker-popover';
import dynamic from 'next/dynamic';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/use-auth';
import { useEffectivePermissions } from '@/hooks/use-effective-permissions';

const RulesTab = dynamic(
  () => import('@/components/properties/RulesTab'),
  { ssr: false }
);
const FieldTypeSelector = dynamic(
  () => import('@/components/properties/FieldTypeSelector'),
  { ssr: false }
);
const PropertyRichTextEditor = dynamic(
  () => import('@/components/properties/PropertyRichTextEditor').then(mod => ({ default: mod.PropertyRichTextEditor })),
  { ssr: false }
);

// ─── Types ─────────────────────────────────────────────────────────────────────
interface Property {
  id: string; object_type: string; name: string; label: string;
  field_type: string; group_name: string | null; description: string | null;
  is_required: boolean; is_archived: boolean; show_in_forms: boolean;
  created_by: string; options: any[]; created_at: string; updated_at: string;
  default_value?: string; number_format?: string; date_display_format?: string;
  datetime_display_format?: string; file_access?: string; option_style?: string;
  user_selection_type?: string;
}
interface PropertyGroup { id: string; name: string; object_type: string; }




type TabId = 'details' | 'field_type' | 'rules' | 'manage_access' | 'preview';



const ROLE_PERMISSIONS: { role: string; desc: string }[] = [
  { role: 'Super Admin',   desc: 'Full access to all properties'        },
  { role: 'Admin',         desc: 'Can view and edit all properties'     },
  { role: 'Manager',       desc: 'Can view and edit assigned records'   },
  { role: 'Sales Rep',     desc: 'Can view and edit own records'        },
  { role: 'Viewer',        desc: 'Read-only access'                     },
];

// ─── Main ──────────────────────────────────────────────────────────────────────
export default function PropertyEditPage() {
  const { dir, t } = useSettingsLanguage();

  const OBJECT_LABELS: Record<string, string> = {
    contact:t("audit.category.contact"), company:t("audit.category.company"), deal:t("audit.category.deal"),
    ticket:t("props.object.ticket"), product:t("props.object.product"), order:t("props.object.order"),
  };
  const FIELD_LABELS: Record<string, string> = {
    single_line_text:t("props.field.singleLine"), multi_line_text:t("props.field.multiLine"),
    rich_text:t("props.field.richText"), number:t("props.field.number"), phone_number:t("profile.phonePlaceholder"),
    dropdown_select:t("props.field.dropdown"), multiple_checkboxes:t("props.field.multiCheckbox"),
    single_checkbox:t("props.field.checkbox"),
    date_picker:t("props.field.date"), date_time_picker:t("props.field.datetime"),
    currency:t("defaults.tab.currency"), percent:t("props.field.percent"), radio_select:t("props.field.radio"),
    email:t("notifications.channel.email"), url:'URL', score:t("props.field.rating"), color_picker:t("props.field.color"),
    calculation:t("props.field.calculation"),
    rollup:t("props.field.rollup"), property_sync:t("props.field.sync"),
  };
  const TABS: { id: TabId; label: string; icon: React.ElementType }[] = [
    { id: 'details',       label: t("props.details"),       icon: FileText    },
    { id: 'field_type',    label: t("props.fieldTypeCapital"),    icon: Type        },
    { id: 'rules',         label: t("props.rules"),         icon: Settings2   },
    { id: 'manage_access', label: t("props.manageAccessCapital"), icon: ShieldCheck },
    { id: 'preview',       label: t("appearance.preview"),       icon: Eye         },
  ];

  const { workspaceId } = useAuth();
  // Editing a definition needs settings.properties:manage, which the matrix reports exactly.
  const { scopeOf, loaded: permissionsLoaded } = useEffectivePermissions();
  const canManage = scopeOf('settings.properties', 'manage') !== 'none';
  const router = useRouter();
  const params = useParams();
  const propertyId = params.id as string;

  const [activeTab, setActiveTab] = useState<TabId>('details');
  const [property, setProperty] = useState<Property | null>(null);
  const [groups, setGroups] = useState<PropertyGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [groupName, setGroupName] = useState('');
  const [fieldType, setFieldType] = useState('');
  const [isRequired, setIsRequired] = useState(false);
  const [showInForms, setShowInForms] = useState(true);
  const [options, setOptions] = useState<Array<{ label: string; value: string; color?: string }>>([]);

  // Field type specific settings
  const [defaultValue, setDefaultValue] = useState('');
  const [numberFormat, setNumberFormat] = useState('formatted');
  const [dateDisplayFormat, setDateDisplayFormat] = useState('date_only');
  const [datetimeDisplayFormat, setDatetimeDisplayFormat] = useState('date_time_only');
  const [optionStyle, setOptionStyle] = useState('default');

  const isSystem = property?.created_by === 'System';
  const isChoiceField = ['dropdown_select', 'radio_select', 'multiple_checkboxes'].includes(fieldType);
  const isTextField = ['single_line_text', 'multi_line_text', 'phone_number', 'email', 'url'].includes(fieldType);
  const isNumberField = ['number', 'currency', 'percent'].includes(fieldType);
  const isDateField = ['date_picker', 'date_time_picker'].includes(fieldType);

  const fetchProperty = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true); setError(null);
    try {
      const { data, error } = await api.get<{ property: Property }>(`/settings/properties/${propertyId}`);
      if (error || !data) { setError(error || "Property not found."); return; }
      const p: Property = data.property;
      setProperty(p); setLabel(p.label); setDescription(p.description || '');
      setGroupName(p.group_name || ''); setFieldType(p.field_type);
      setIsRequired(p.is_required); setShowInForms(p.show_in_forms ?? true);
      setOptions(p.options?.length > 0 ? p.options.map(o => ({ label: o.label, value: o.value, color: o.color || '' })) : [{ label: '', value: '', color: '' }]);
      // Initialize field type specific settings from property
      setDefaultValue(p.default_value || '');
      setNumberFormat(p.number_format || 'formatted');
      setDateDisplayFormat(p.date_display_format || 'date_only');
      setDatetimeDisplayFormat(p.datetime_display_format || 'date_time_only');
      setOptionStyle(p.option_style || 'default');
    } catch { setError("Failed to load property."); }
    finally { setLoading(false); }
  }, [propertyId, workspaceId]);

  const fetchGroups = useCallback(async (objectType: string) => {
    try {
      const { data, error } = await api.get<{ groups: PropertyGroup[] }>('/settings/property-groups', { object_type: objectType });
      if (!error && data) {
        setGroups(data.groups || []);
      }
    } catch { /* groups fetch failed, use empty array */ }
  }, []);

  useEffect(() => { fetchProperty(); }, [fetchProperty]);
  useEffect(() => { if (property?.object_type) fetchGroups(property.object_type); }, [property?.object_type, fetchGroups]);

  const handleSave = async () => {
    if (!property || !canManage) return;
    setSaving(true); setSaved(false);
    try {
      const body: Record<string, any> = {
        description: description || null, is_required: isRequired, show_in_forms: showInForms,
        field_type: fieldType, default_value: defaultValue || null,
      };
      if (isChoiceField) {
        body.options = options.filter(opt => opt.label.trim() !== '');
        body.option_style = optionStyle;
      }
      if (isNumberField) {
        body.number_format = numberFormat;
      }
      if (fieldType === 'date_picker') {
        body.date_display_format = dateDisplayFormat;
      }
      if (fieldType === 'date_time_picker') {
        body.datetime_display_format = datetimeDisplayFormat;
      }
      if (!isSystem) { body.label = label.trim(); body.group_name = groupName || null; }
      const { data, error } = await api.patch<{ property: Property }>(`/settings/properties/${propertyId}`, body);
      if (error) { setError(error); return; }
      if (data) setProperty(data.property);
      setSaved(true); setTimeout(() => setSaved(false), 3000);
    } catch { setError(t("props.saveFailed")); }
    finally { setSaving(false); }
  };

  if (loading) return (
    <div className="max-w-[1200px] mx-auto">
      <Skeleton className="h-4 w-48 mb-6" />
      <div className="flex gap-4 mb-6">
        <Skeleton className="h-9 w-20 rounded-md" />
        <Skeleton className="h-9 w-24 rounded-md" />
        <Skeleton className="h-9 w-32 rounded-md" />
        <Skeleton className="h-9 w-16 rounded-md" />
      </div>
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-2"><Skeleton className="h-4 w-24" /><Skeleton className="h-10 w-full rounded-md" /></div>
          <div className="space-y-2"><Skeleton className="h-4 w-20" /><Skeleton className="h-10 w-full rounded-md" /></div>
        </div>
        <div className="space-y-2"><Skeleton className="h-4 w-24" /><Skeleton className="h-20 w-full rounded-md" /></div>
        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-2"><Skeleton className="h-4 w-16" /><Skeleton className="h-10 w-full rounded-md" /></div>
          <div className="space-y-2"><Skeleton className="h-4 w-20" /><Skeleton className="h-10 w-full rounded-md" /></div>
        </div>
      </div>
    </div>
  );

  if (error && !property) return (
    <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
      <p className="text-muted-foreground">{propertyMessage(t, error)}</p>
      <Button variant="outline" onClick={() => router.back()}>{t("props.goBack")}</Button>
    </div>
  );

  if (!property) return null;

  const fieldTypeLabel = FIELD_LABELS[fieldType] || fieldType;
  const objectTypeLabel = OBJECT_LABELS[property.object_type] || property.object_type;

  return (
    <div className="max-w-[1200px] mx-auto">
      {/* Breadcrumb */}
      <div className="flex items-center gap-1.5 text-[13px] text-muted-foreground mb-6">
        <Link href="/settings/properties" className="hover:text-[var(--color-hs-blue)] transition-colors">{t("sidebar.properties")}</Link>
        <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
        <span className="text-foreground font-medium truncate max-w-[300px]">{property.label}</span>
      </div>

      {/* System Banner */}
      {isSystem && (
        <div className="flex items-start gap-3 rounded-[6px] border border-status-warning/30 bg-status-warning/10 dark:bg-status-warning/10 dark:border-status-warning/30 px-4 py-3 mb-4">
          <AlertTriangle className="w-4 h-4 text-status-warning dark:text-status-warning mt-0.5 shrink-0" />
          <p className="text-[13px] text-status-warning dark:text-status-warning leading-relaxed">
            {t("props.systemBannerBefore")} <strong>{t("appearance.system")}</strong>{t("props.systemBannerAfter")}
          </p>
        </div>
      )}

      {/* Layout */}
      <div className="flex flex-col 2xl:flex-row gap-6 items-start">
        {/* Main */}
        <div className="w-full flex-1 min-w-0">
          {/* Tabs */}
          <div className="flex overflow-x-auto border-b border-border mb-5">
            {TABS.map(({ id, label: tabLabel, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-2 px-4 py-2.5 text-[13px] font-medium border-b-2 transition-colors -mb-px ${
                  activeTab === id
                    ? 'border-[var(--color-hs-blue)] text-[var(--color-hs-blue)]'
                    : 'border-border text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tabLabel}
              </button>
            ))}
          </div>

          {/* ── DETAILS TAB ───────────────────────────────────────────────── */}
          {activeTab === 'details' && (
            <div className="space-y-4">
              {error && (
                <div className="flex items-center gap-2 rounded-[6px] border border-destructive/20 bg-destructive/10 px-4 py-3 text-[13px] text-destructive">
                  <AlertTriangle className="w-4 h-4 shrink-0" />{propertyMessage(t, error)}
                </div>
              )}
              <div className="rounded-[8px] border border-border bg-[var(--color-hs-card-bg)] shadow-sm overflow-hidden">
                <div className="px-6 py-5 border-b border-border">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-[18px] font-bold text-foreground">{t("props.detailsTitle")}</h2>
                      <p className="text-[13px] text-muted-foreground mt-0.5">
                        {t("props.detailsHint")}
                      </p>
                    </div>
                    {isSystem && (
                      <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground bg-[var(--color-hs-light-bg)] px-3 py-1.5 rounded-full border border-border">
                        <Lock className="w-3 h-3" /> {t("props.systemProperty")}
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-6 py-6 space-y-5">
                  {/* Label */}
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-semibold text-foreground">{t("props.label")} <span className="text-destructive">*</span></Label>
                    {isSystem ? (
                      <div className="flex items-center gap-2 h-10 px-3 rounded-[6px] border border-border bg-[var(--color-hs-light-bg)] text-[14px] text-muted-foreground select-none">
                        <Lock className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />{property.label}
                      </div>
                    ) : (
                      <Input value={label} onChange={(e) => setLabel(e.target.value)}
                        className="border-border focus-visible:ring-primary text-[14px]" placeholder={t("props.label")} />
                    )}
                  </div>

                  {/* Internal name */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <Label className="text-[13px] font-semibold text-foreground">{t("props.internalName")}</Label>
                      <div className="relative group">
                        <Info className="w-3.5 h-3.5 text-muted-foreground/60 cursor-help" />
                        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 w-56 bg-[var(--color-hs-text-primary)] text-white text-[11px] px-2 py-1.5 rounded-[4px] shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                          {t("props.internalNameFixed")}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 h-10 px-3 rounded-[6px] border border-border bg-[var(--color-hs-light-bg)] text-[14px] text-muted-foreground font-mono select-none">
                      <Lock className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />{property.name}
                    </div>
                  </div>

                  {/* Object type */}
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-semibold text-foreground">{t("props.objectType")} <span className="text-destructive">*</span></Label>
                    <div className="flex items-center gap-2 h-10 px-3 rounded-[6px] border border-border bg-[var(--color-hs-light-bg)] text-[14px] text-muted-foreground select-none">
                      <Lock className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />{objectTypeLabel}
                    </div>
                  </div>

                  {/* Group */}
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-semibold text-foreground">{t("props.group")} <span className="text-destructive">*</span></Label>
                    {isSystem ? (
                      <div className="flex items-center gap-2 h-10 px-3 rounded-[6px] border border-border bg-[var(--color-hs-light-bg)] text-[14px] text-muted-foreground select-none">
                        <Lock className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />{property.group_name || '—'}
                      </div>
                    ) : (
                      <Select dir={dir} value={groupName} onValueChange={setGroupName}>
                        <SelectTrigger className="border-border focus:ring-primary text-[14px]">
                          <SelectValue placeholder={t("props.selectGroup")} />
                        </SelectTrigger>
                        <SelectContent>
                          {groups.map((g) => (<SelectItem key={g.id} value={g.name}>{g.name}</SelectItem>))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>

                  {/* Description */}
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-semibold text-foreground">{t("teams.description")}</Label>
                    <Textarea value={description} onChange={(e) => setDescription(e.target.value)}
                      placeholder={t("props.descriptionPlaceholder")}
                      className="border-border focus-visible:ring-primary text-[14px] resize-none min-h-[90px]" />
                  </div>

                  <Separator className="bg-[var(--color-hs-border)]" />

                  {/* Quick toggles */}
                  <div className="space-y-3">
                    <h3 className="text-[13px] font-semibold text-foreground">{t("props.quickSettings")}</h3>
                    <div className="flex items-center justify-between rounded-[8px] border border-border bg-card px-4 py-3">
                      <div>
                        <p className="text-[13px] font-medium text-foreground">{t("props.required")}</p>
                        <p className="text-[12px] text-muted-foreground">{t("props.requiredHint")}</p>
                      </div>
                      <Switch checked={isRequired} onCheckedChange={setIsRequired} />
                    </div>
                    <div className="flex items-center justify-between rounded-[8px] border border-border bg-card px-4 py-3">
                      <div>
                        <p className="text-[13px] font-medium text-foreground">{t("props.showInForms")}</p>
                        <p className="text-[12px] text-muted-foreground">{t("props.showInFormsHint")}</p>
                      </div>
                      <Switch checked={showInForms} onCheckedChange={setShowInForms} />
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-border bg-[var(--color-hs-light-bg)] flex items-center justify-between">
                  <Button variant="outline" className="text-[13px] border-border" onClick={() => router.back()}>
                    <ArrowLeft className="w-4 h-4 me-1.5 rtl:rotate-180" />{t("pset.back")}
                  </Button>
                  <div className="flex items-center gap-2">
                    {saved && (
                      <div className="flex items-center gap-1.5 text-[13px] text-status-success">
                        <CheckCircle2 className="w-4 h-4" />{t("props.saved")}
                      </div>
                    )}
                    <Button className="bg-primary text-primary-foreground hover:bg-primary/90 text-[13px] font-semibold gap-1.5"
                      onClick={handleSave} disabled={saving || !permissionsLoaded || !canManage}>
                      {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      {saving ? t("common.saving") : t("pset.saveChanges")}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── FIELD TYPE TAB ──────────────────────────────────────────────── */}
          {activeTab === 'field_type' && (
            <div className="space-y-4">
              {error && (
                <div className="flex items-center gap-2 rounded-[6px] border border-destructive/20 bg-destructive/10 px-4 py-3 text-[13px] text-destructive">
                  <AlertTriangle className="w-4 h-4 shrink-0" />{propertyMessage(t, error)}
                </div>
              )}
              <div className="rounded-[8px] border border-border bg-[var(--color-hs-card-bg)] shadow-sm overflow-hidden">
                <div className="px-6 py-5 border-b border-border">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-[18px] font-bold text-foreground">{t("props.fieldTypeCapital")}</h2>
                      <p className="text-[13px] text-muted-foreground mt-0.5">
                        {t("props.fieldTypeHint")}
                      </p>
                    </div>
                    {isSystem && (
                      <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground bg-[var(--color-hs-light-bg)] px-3 py-1.5 rounded-full border border-border">
                        <Lock className="w-3 h-3" /> {t("props.systemProperty")}
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-6 py-6 space-y-5">
                  {/* Field type */}
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-semibold text-foreground">{t("props.fieldType")}</Label>
                    <FieldTypeSelector
                      value={fieldType}
                      onChange={setFieldType}
                      placeholder={t("props.selectFieldType")}
                    />
                  </div>

                  {/* Default Value - for most field types */}
                  {fieldType && !isChoiceField && !['calculation', 'rollup'].includes(fieldType) && (
                    <div className="space-y-1.5">
                      <Label className="text-[13px] font-semibold text-foreground">{t("props.defaultValue")}</Label>
                      {(fieldType === 'single_line_text' || fieldType === 'phone_number' || fieldType === 'email' || fieldType === 'url') && (
                        <Input
                          value={defaultValue}
                          onChange={(e) => setDefaultValue(e.target.value)}
                          placeholder={fieldType === 'email' ? t("props.enterDefaultEmail") : fieldType === 'url' ? t("props.enterDefaultUrl") : t("props.defaultGeneric")}
                          type={fieldType === 'email' ? 'email' : fieldType === 'url' ? 'url' : 'text'}
                          className="border-border text-[14px]"
                        />
                      )}
                      {fieldType === 'multi_line_text' && (
                        <Textarea
                          value={defaultValue}
                          onChange={(e) => setDefaultValue(e.target.value)}
                          placeholder={t("props.defaultText")}
                          className="border-border text-[14px] resize-none min-h-[80px]"
                        />
                      )}
                      {fieldType === 'rich_text' && (
                        <div className="border border-border rounded-[6px] overflow-hidden">
                          <PropertyRichTextEditor
                            value={defaultValue}
                            onChange={setDefaultValue}
                          />
                        </div>
                      )}
                      {isNumberField && (
                        <div className="relative">
                          {fieldType === 'currency' && <span className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>}
                          <Input
                            type="number"
                            value={defaultValue}
                            onChange={(e) => setDefaultValue(e.target.value)}
                            placeholder={fieldType === 'currency' ? '0.00' : fieldType === 'percent' ? '0' : '0'}
                            step="any"
                            className={`border-border text-[14px] ${fieldType === 'currency' ? 'pl-7' : fieldType === 'percent' ? 'pr-7' : ''}`}
                          />
                          {fieldType === 'percent' && <span className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground">%</span>}
                        </div>
                      )}
                      {fieldType === 'number' && (
                        <Select dir={dir} value={numberFormat} onValueChange={setNumberFormat}>
                          <SelectTrigger className="border-border text-[14px]">
                            <SelectValue placeholder={t("props.numberFormat")} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="formatted">{t("props.formattedNumber")}</SelectItem>
                            <SelectItem value="unformatted">{t("props.unformattedNumber")}</SelectItem>
                            <SelectItem value="currency">{t("props.currencyFormat")}</SelectItem>
                            <SelectItem value="percentage">{t("props.percentageFormat")}</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                      {fieldType === 'date_picker' && (
                        <DatePicker aria-label={t("props.defaultValue")} dir={dir} locale={dir === 'rtl' ? ar : undefined}
                          value={defaultValue}
                          onChange={setDefaultValue}
                          className="border-border text-[14px]"
                        />
                      )}
                      {fieldType === 'date_time_picker' && (
                        <Input
                          type="datetime-local"
                          value={defaultValue}
                          onChange={(e) => setDefaultValue(e.target.value)}
                          className="border-border text-[14px]"
                        />
                      )}
                      {fieldType === 'single_checkbox' && (
                        <Select dir={dir} value={defaultValue} onValueChange={setDefaultValue}>
                          <SelectTrigger className="border-border text-[14px]">
                            <SelectValue placeholder={t("props.selectDefault")} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none_selected_boolean">{t("appearance.radius.none")}</SelectItem>
                            <SelectItem value="true">{t("props.yesTrue")}</SelectItem>
                            <SelectItem value="false">{t("props.noFalse")}</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                      {fieldType === 'score' && (
                        <Select dir={dir} value={defaultValue} onValueChange={setDefaultValue}>
                          <SelectTrigger className="border-border text-[14px]">
                            <SelectValue placeholder={t("props.selectRating")} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">{t("appearance.radius.none")}</SelectItem>
                            <SelectItem value="1">{t("props.star1")}</SelectItem>
                            <SelectItem value="2">{t("props.star2")}</SelectItem>
                            <SelectItem value="3">{t("props.star3")}</SelectItem>
                            <SelectItem value="4">{t("props.star4")}</SelectItem>
                            <SelectItem value="5">{t("props.star5")}</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                      {fieldType === 'color_picker' && (
                        <div className="flex items-center gap-3">
                          <ColorPickerPopover dir={dir} labels={{ simple: t("props.color.simple"), advanced: t("props.color.advanced"), reset: t("props.color.reset"), apply: t("props.color.apply") }}
                            currentColor={defaultValue || '#000000'}
                            onSelect={(hex) => setDefaultValue(hex)}
                            onReset={() => setDefaultValue('#000000')}
                          >
                            <div
                              className="w-10 h-10 rounded-[6px] border border-border cursor-pointer"
                              style={{ backgroundColor: defaultValue || '#000000' }}
                            />
                          </ColorPickerPopover>
                          <Input
                            value={defaultValue}
                            onChange={(e) => setDefaultValue(e.target.value)}
                            placeholder="#ffffff"
                            className="flex-1 border-border text-[14px] font-mono"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Date Display Format */}
                  {fieldType === 'date_picker' && (
                    <div className="space-y-1.5">
                      <Label className="text-[13px] font-semibold text-foreground">{t("props.dateFormat")}</Label>
                      <Select dir={dir} value={dateDisplayFormat} onValueChange={setDateDisplayFormat}>
                        <SelectTrigger className="border-border text-[14px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="date_only">{t("props.showDate")}</SelectItem>
                          <SelectItem value="date_with_relative">{t("props.showDateRelative")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {/* DateTime Display Format */}
                  {fieldType === 'date_time_picker' && (
                    <div className="space-y-1.5">
                      <Label className="text-[13px] font-semibold text-foreground">{t("props.datetimeFormat")}</Label>
                      <Select dir={dir} value={datetimeDisplayFormat} onValueChange={setDatetimeDisplayFormat}>
                        <SelectTrigger className="border-border text-[14px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="date_time_only">{t("props.showDatetime")}</SelectItem>
                          <SelectItem value="date_time_relative">{t("props.showDatetimeRelative")}</SelectItem>
                        </SelectContent>
                      </Select>
                      <div className="rounded-[6px] border border-border bg-[var(--color-hs-light-bg)] px-3 py-2 mt-2">
                        <p className="text-[12px] text-muted-foreground">
                          {t("props.timezoneSummary")}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Options - for choice fields */}
                  {isChoiceField && (
                    <div className="space-y-1.5">
                      <Label className="text-[13px] font-semibold text-foreground">{t("props.options")}</Label>
                      <p className="text-[12px] text-muted-foreground">{t("props.manageOptionsBefore")} {fieldType.replace('_', ' ')} {t("props.fieldSuffix")}</p>

                      {/* Option Style */}
                      <div className="space-y-1 mt-3">
                        <Label className="text-[12px] font-medium text-foreground">{t("props.optionStyle")}</Label>
                        <Select dir={dir} value={optionStyle} onValueChange={setOptionStyle}>
                          <SelectTrigger className="border-border text-[13px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="default">{t("props.default")}</SelectItem>
                            <SelectItem value="with_dot">{t("props.withDot")}</SelectItem>
                            <SelectItem value="badge">{t("props.badgeStyle")}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                       {/* Options List */}
                      <div className="space-y-2 mt-3">
                        {options.map((opt, i) => (
                          <div key={i} className="flex items-center gap-2">
                            <Input
                              placeholder={t("props.labelShort")}
                              value={opt.label}
                              onChange={(e) => {
                                const newOptions = [...options];
                                newOptions[i].label = e.target.value;
                                if (!newOptions[i].value || newOptions[i].value === options[i].label.toLowerCase().replace(/\s+/g, '_')) {
                                  newOptions[i].value = e.target.value.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
                                }
                                setOptions(newOptions);
                              }}
                              className="flex-1 border-border text-[13px]"
                            />
                            <Input
                              placeholder={t("props.internalValue")}
                              value={opt.value}
                              onChange={(e) => {
                                const newOptions = [...options];
                                newOptions[i].value = e.target.value;
                                setOptions(newOptions);
                              }}
                              className="flex-1 border-border bg-[var(--color-hs-light-bg)] text-[13px] font-mono"
                            />
                            <div className="shrink-0" title={t("props.optionColor")}>
                              <ColorPickerPopover dir={dir} labels={{ simple: t("props.color.simple"), advanced: t("props.color.advanced"), reset: t("props.color.reset"), apply: t("props.color.apply") }}
                                currentColor={opt.color || '#3b82f6'}
                                onSelect={(hex) => {
                                  const newOptions = [...options];
                                  newOptions[i].color = hex;
                                  setOptions(newOptions);
                                }}
                                onReset={() => {
                                  const newOptions = [...options];
                                  newOptions[i].color = '#3b82f6';
                                  setOptions(newOptions);
                                }}
                              >
                                <div
                                  className="w-8 h-8 rounded-[6px] border border-border cursor-pointer"
                                  style={{ backgroundColor: opt.color || '#3b82f6' }}
                                />
                              </ColorPickerPopover>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive/80 hover:bg-destructive/10 shrink-0 h-8 w-8"
                              onClick={() => {
                                if (options.length <= 1) return;
                                setOptions(options.filter((_, idx) => idx !== i));
                              }}
                              disabled={options.length <= 1}
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          </div>
                        ))}
                        <Button
                          variant="outline"
                          className="w-full border-dashed border-border text-[var(--color-hs-blue)] hover:bg-[var(--color-hs-blue)]/5 hover:border-[var(--color-hs-blue)] text-[13px]"
                          onClick={() => setOptions([...options, { label: '', value: '', color: '' }])}
                        >
                          <Plus className="w-4 h-4 me-1.5" />
                          {t("props.addAnotherOption")}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-border bg-[var(--color-hs-light-bg)] flex items-center justify-between">
                  <Button variant="outline" className="text-[13px] border-border" onClick={() => router.back()}>
                    <ArrowLeft className="w-4 h-4 me-1.5 rtl:rotate-180" />{t("pset.back")}
                  </Button>
                  <div className="flex items-center gap-2">
                    {saved && (
                      <div className="flex items-center gap-1.5 text-[13px] text-status-success">
                        <CheckCircle2 className="w-4 h-4" />{t("props.saved")}
                      </div>
                    )}
                    <Button className="bg-primary text-primary-foreground hover:bg-primary/90 text-[13px] font-semibold gap-1.5"
                      onClick={handleSave} disabled={saving || !permissionsLoaded || !canManage}>
                      {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      {saving ? t("common.saving") : t("pset.saveChanges")}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── RULES TAB ─────────────────────────────────────────────────── */}
          {activeTab === 'rules' && (
            <RulesTab
              key={propertyId}
              propertyId={propertyId}
              isSystemProperty={isSystem}
              fieldType={property.field_type}
              readOnly={!canManage}
            />
          )}

          {/* ── MANAGE ACCESS TAB ─────────────────────────────────────────── */}
          {activeTab === 'manage_access' && (
            <div className="rounded-lg border p-6 space-y-2">
              <h2 className="text-lg font-semibold">{t("props.workspaceAccess")}</h2>
              <p>{t("props.workspaceAccessHint")}</p>
              <p className="text-sm text-muted-foreground">{t("props.individualUnavailable")}</p>
            </div>
          )}

          {/* ── PREVIEW TAB ───────────────────────────────────────────────── */}
          {activeTab === 'preview' && (
            <div className="space-y-4">
              <div className="rounded-[8px] border border-border bg-[var(--color-hs-card-bg)] shadow-sm overflow-hidden">
                <div className="px-6 py-5 border-b border-border">
                  <h2 className="text-[18px] font-bold text-foreground">{t("props.previewTitle")}</h2>
                  <p className="text-[13px] text-muted-foreground mt-0.5">
                    {t("props.previewBefore")} <strong>{property.label}</strong> {t("props.previewAfter")}
                  </p>
                </div>

                <div className="px-8 py-10">
                  {/* Simulated form card */}
                  <div className="max-w-[480px] mx-auto rounded-[10px] border border-border bg-[var(--color-hs-light-bg)] px-6 py-6 space-y-2 shadow-sm">
                    <Label className="text-[13px] font-semibold text-foreground">
                      {property.label}
                      {isRequired && <span className="text-destructive ms-1">*</span>}
                    </Label>

                    {property.description && (
                      <p className="text-[12px] text-muted-foreground -mt-1">{property.description}</p>
                    )}

                    {/* Render field based on type */}
                    {(fieldType === 'single_line_text' || fieldType === 'phone_number') && (
                      <input
                        type="text"
                        placeholder={settingsFill(t("props.enterPreview"), { name: property.label.toLowerCase() })}
                        className="w-full h-9 px-3 rounded-[6px] border border-border bg-background text-[14px] text-foreground outline-none focus:ring-2 focus:ring-primary transition-shadow"
                      />
                    )}

                    {fieldType === 'multi_line_text' && (
                      <textarea
                        placeholder={settingsFill(t("props.enterPreview"), { name: property.label.toLowerCase() })}
                        rows={3}
                        className="w-full px-3 py-2 rounded-[6px] border border-border bg-background text-[14px] text-foreground outline-none focus:ring-2 focus:ring-primary resize-none transition-shadow"
                      />
                    )}

                    {fieldType === 'number' && (
                      <input
                        type="number"
                        placeholder="0"
                        className="w-full h-9 px-3 rounded-[6px] border border-border bg-background text-[14px] text-foreground outline-none focus:ring-2 focus:ring-primary transition-shadow"
                      />
                    )}

                    {(fieldType === 'date_picker' || fieldType === 'date_time_picker') && (
                      <input
                        type={fieldType === 'date_time_picker' ? 'datetime-local' : 'date'}
                        className="w-full h-9 px-3 rounded-[6px] border border-border bg-background text-[14px] text-foreground outline-none focus:ring-2 focus:ring-primary transition-shadow"
                      />
                    )}

                    {(fieldType === 'dropdown_select' || fieldType === 'multiple_checkboxes' || fieldType === 'radio_select') && (
                      <div className="w-full h-9 px-3 rounded-[6px] border border-border bg-background text-[14px] text-muted-foreground flex items-center justify-between cursor-pointer">
                        <span>{t("props.selectOption")}</span>
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                      </div>
                    )}

                    {!['single_line_text','multi_line_text','phone_number','number','date_picker','date_time_picker','dropdown_select','multiple_checkboxes','radio_select'].includes(fieldType) && (
                      <div className="w-full h-9 px-3 rounded-[6px] border border-border bg-background text-[14px] text-muted-foreground flex items-center">
                        <span className="italic">{t("props.previewUnavailable")}</span>
                      </div>
                    )}
                  </div>

                  {/* Field type badge */}
                  <div className="flex items-center justify-center mt-6">
                    <Badge variant="outline" className="text-[11px] h-5 px-2 font-medium">
                      {fieldTypeLabel}
                    </Badge>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="w-full 2xl:w-[260px] shrink-0 space-y-4">
          <div className="rounded-[8px] border border-border bg-[var(--color-hs-card-bg)] shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-border">
              <h3 className="text-[12px] font-bold uppercase tracking-wider text-muted-foreground">{t("props.info")}</h3>
            </div>
            <div className="px-4 py-3 space-y-3">
              <div>
                <p className="text-[11px] text-muted-foreground/60 uppercase tracking-wider mb-0.5">{t("props.type")}</p>
                <Badge variant="outline" className="text-[11px] h-5 px-2 font-medium">{fieldTypeLabel}</Badge>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground/60 uppercase tracking-wider mb-0.5">{t("props.createdBy")}</p>
                <p className="text-[13px] text-foreground font-medium">{property.created_by}</p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground/60 uppercase tracking-wider mb-0.5">{t("props.created")}</p>
                <p className="text-[13px] text-foreground">
                  {new Date(property.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground/60 uppercase tracking-wider mb-0.5">{t("props.lastModified")}</p>
                <p className="text-[13px] text-foreground">
                  {new Date(property.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-[8px] border border-border bg-[var(--color-hs-card-bg)] shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-border">
              <h3 className="text-[12px] font-bold uppercase tracking-wider text-muted-foreground">{t("props.monitor")}</h3>
            </div>
            <div className="px-4 py-3 space-y-4">
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <Users className="w-3.5 h-3.5 text-[var(--color-hs-blue)]" />
                  <p className="text-[12px] font-semibold text-foreground">{t("props.usage")}</p>
                </div>
                {[{ label: t("props.recordsWithValue"), value: '—' }, { label: t("props.usedInForms"), value: property.show_in_forms ? t("props.yes") : t("props.no") }, { label: t("props.usedInWorkflows"), value: '0' }].map((row) => (
                  <div key={row.label} className="flex items-center justify-between mb-1.5">
                    <span className="text-[12px] text-muted-foreground">{row.label}</span>
                    <span className="text-[12px] font-medium text-foreground">{row.value}</span>
                  </div>
                ))}
              </div>
              <Separator className="bg-[var(--color-hs-border)]" />
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <BarChart2 className="w-3.5 h-3.5 text-[var(--color-hs-blue)]" />
                  <p className="text-[12px] font-semibold text-foreground">{t("props.dataQuality")}</p>
                </div>
                {[{ label: t("props.fillRateLower"), value: '—' }, { label: t("props.uniqueValues"), value: '—' }, { label: t("props.emptyRecords"), value: '—' }].map((row) => (
                  <div key={row.label} className="flex items-center justify-between mb-1.5">
                    <span className="text-[12px] text-muted-foreground">{row.label}</span>
                    <span className="text-[12px] font-medium text-foreground">{row.value}</span>
                  </div>
                ))}
              </div>
              <Separator className="bg-[var(--color-hs-border)]" />
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <Database className="w-3.5 h-3.5 text-[var(--color-hs-blue)]" />
                  <p className="text-[12px] font-semibold text-foreground">{t("props.dataSources")}</p>
                </div>
                <p className="text-[12px] text-muted-foreground">{t("props.noIntegrations")}</p>
              </div>
            </div>
          </div>

          <div className="rounded-[8px] border border-border bg-[var(--color-hs-card-bg)] shadow-sm px-4 py-3 flex items-center justify-between">
            <span className="text-[12px] text-muted-foreground">{t("props.requiredField")}</span>
            <Badge variant={isRequired ? 'default' : 'outline'}
              className={`text-[11px] h-5 px-2 ${isRequired ? 'bg-[var(--color-hs-text-primary)] text-white' : ''}`}>
              {isRequired ? t("props.yes") : t("props.no")}
            </Badge>
          </div>
        </div>
      </div>
    </div>
  );
}
