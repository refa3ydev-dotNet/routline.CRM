"use client";

import { propertyMessage } from '@/components/properties/property-labels';
import { propertyFieldLabel, propertyObjectLabel } from '@/components/properties/property-labels';
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider";
import React, { useState, useEffect, forwardRef, useImperativeHandle } from "react";
import {
  ChevronDown,
  CheckCircle,
  Info,
  CheckCircle2,
  List,
  Loader2,
  ShieldCheck,
  Zap,
  Activity,
  MapPin,
  TextCursor,
  Type,
  Space,
  Lock,
  Sparkles,
  X,
  Plus,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { FormField } from "@/components/shared/FormField";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import FieldTypeSelector from "@/components/properties/FieldTypeSelector";
import { OBJECT_TYPES } from "@/lib/crm-constants";
import { api } from "@/lib/api";

import { VisuallyHidden } from "@/components/ui/dialog";

interface PropertyFormState {
  object_type: string;
  label: string;
  description: string;
  group_name: string;
  field_type: string;
  default_value: string | null;
  is_required: boolean;
  show_in_forms: boolean;
  require_unique: boolean;
  require_min_chars: boolean;
  min_chars: number | null;
  limit_max_chars: boolean;
  max_chars: number | null;
  auto_remove_disallowed: boolean;
  allowed_characters: "all" | "numbers_only" | "no_symbols";
  allowed_spaces: "all" | "no_leading_trailing" | "no_spaces";
  case_sensitivity: "not_sensitive" | "uppercase_only" | "lowercase_only" | "title_casing";
  options: Array<{ label: string; value: string }>;
  access_level: "all" | "select" | "private";
}

export const STEPS = [
  { id: "details" as const, label: "Details", labelKey: "props.details" as const },
  { id: "field-type" as const, label: "Field type", labelKey: "props.fieldType" as const },
  { id: "options" as const, label: "Options", labelKey: "props.options" as const },
  { id: "rules" as const, label: "Rules", labelKey: "props.rules" as const },
  { id: "manage-access" as const, label: "Manage access", labelKey: "props.manageAccess" as const },
  { id: "preview" as const, label: "Preview", labelKey: "appearance.preview" as const },
];

export type StepId = typeof STEPS[number]['id'];

interface CreatePropertyFormProps {
  initialData: Partial<PropertyFormState>;
  onSuccess: () => void;
  onCancel: () => void;
  isFullPage?: boolean;
  onStateChange?: (state: { step: string; isLastStep: boolean; canGoBack: boolean; isSaving: boolean }) => void;
}

export interface CreatePropertyFormRef {
  next: () => void;
  back: () => void;
  submit: () => void;
  canGoBack: boolean;
  isLastStep: boolean;
  isSaving: boolean;
}

const CreatePropertyForm = forwardRef<CreatePropertyFormRef, CreatePropertyFormProps>(({
  initialData,
  onSuccess,
  onCancel,
  isFullPage = false,
  onStateChange,
}, ref) => {
  const { dir, t } = useSettingsLanguage();

  const [step, setStep] = useState<"details" | "field-type" | "options" | "rules" | "manage-access" | "preview">("details");
  const [form, setForm] = useState<PropertyFormState>({
    object_type: initialData.object_type || "contact",
    label: initialData.label || "",
    description: initialData.description || "",
    group_name: initialData.group_name || "",
    field_type: initialData.field_type || "single_line_text",
    default_value: null,
    is_required: false,
    show_in_forms: true,
    require_unique: false,
    require_min_chars: false,
    min_chars: null,
    limit_max_chars: false,
    max_chars: null,
    auto_remove_disallowed: false,
    allowed_characters: "all",
    allowed_spaces: "all",
    case_sensitivity: "not_sensitive",
    options: [{ label: "", value: "" }],
    access_level: "all",
  });

  const [groups, setGroups] = useState<string[]>([]);
  const [groupsError, setGroupsError] = useState<string | null>(null);
  const [groupsReload, setGroupsReload] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchGroups = async () => {
      setGroupsError(null);
      try {
        const { data, error } = await api.get<{ groups: Array<{ name: string }> }>('/settings/property-groups', { object_type: form.object_type });
        if (error || !data) throw new Error(error || "Could not load property groups.");
        setGroups(data.groups.map((g) => g.name));
        // Only an empty selection is preselected; a group the user already picked is kept.
        setForm(prev => (data.groups.length > 0 && !prev.group_name
          ? { ...prev, group_name: data.groups[0].name }
          : prev));
      } catch (e) {
        // An empty dropdown would read as "this object has no groups", so the failure is stated.
        setGroups([]);
        setGroupsError(e instanceof Error ? e.message : "Could not load property groups.");
      }
    };
    fetchGroups();
  }, [form.object_type, groupsReload]);

  const handleSubmit = async () => {
    if (!form.label.trim()) {
      toast.error(t("props.labelRequired"));
      return;
    }
    setSaving(true);
    try {
      const internalName = form.label.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");

      // Build structured JSONB objects for rules and access
      const rules = {
        visibility: {
          show_in_forms: form.show_in_forms,
        },
        validation: {
          type: "basic",
          is_required: form.is_required,
          require_unique: form.require_unique,
          require_min_chars: form.require_min_chars,
          min_chars: form.require_min_chars ? form.min_chars : null,
          limit_max_chars: form.limit_max_chars,
          max_chars: form.limit_max_chars ? form.max_chars : null,
          auto_remove_disallowed: form.auto_remove_disallowed,
          allowed_characters: form.allowed_characters,
          allowed_spaces: form.allowed_spaces,
          case_sensitivity: form.case_sensitivity,
        },
      };

      const access = {
        level: form.access_level,
        allowed_users: [] as string[],
        allowed_teams: [] as string[],
      };

      const payload = {
        object_type: form.object_type,
        label: form.label,
        description: form.description,
        group_name: form.group_name,
        field_type: form.field_type,
        default_value: form.default_value,
        is_required: form.is_required,
        show_in_forms: form.show_in_forms,
        require_unique: form.require_unique,
        require_min_chars: form.require_min_chars,
        min_chars: form.min_chars,
        limit_max_chars: form.limit_max_chars,
        max_chars: form.max_chars,
        auto_remove_disallowed: form.auto_remove_disallowed,
        allowed_characters: form.allowed_characters,
        allowed_spaces: form.allowed_spaces,
        case_sensitivity: form.case_sensitivity,
        options: form.options,
        internal_name: internalName,
        rules,
        access,
      };

      const { data: result, error } = await api.post("/settings/properties", payload);
      if (!error) {
        toast.success(t("props.createdSuccess"));
        onSuccess();
      } else {
        toast.error(error || t("props.createFailed"));
      }
    } catch (e) {
      toast.error(t("props.errorOccurred"));
    } finally {
      setSaving(false);
    }
  };

  const isChoiceField = ["dropdown", "radio", "checkbox", "multi_select"].includes(form.field_type);

  useImperativeHandle(ref, () => ({
    next: () => {
      const idx = STEPS.findIndex(s => s.id === step);
      let nextIdx = idx + 1;
      
      // Skip options if not a choice field
      if (STEPS[nextIdx]?.id === "options" && !isChoiceField) {
        nextIdx++;
      }
      
      if (nextIdx < STEPS.length) setStep(STEPS[nextIdx].id);
    },
    back: () => {
      const idx = STEPS.findIndex(s => s.id === step);
      let prevIdx = idx - 1;
      
      // Skip options if not a choice field
      if (STEPS[prevIdx]?.id === "options" && !isChoiceField) {
        prevIdx--;
      }
      
      if (prevIdx >= 0) setStep(STEPS[prevIdx].id);
      else onCancel();
    },
    submit: handleSubmit,
    canGoBack: STEPS.findIndex(s => s.id === step) > 0,
    isLastStep: step === "preview",
    isSaving: saving,
  }));

  const canGoBack = STEPS.findIndex(s => s.id === step) > 0;
  const isLastStep = step === "preview";

  useEffect(() => {
    if (onStateChange) {
      onStateChange({ step, isLastStep, canGoBack, isSaving: saving });
    }
  }, [step, isLastStep, canGoBack, saving, onStateChange]);

  const addOption = () => {
    setForm({ ...form, options: [...form.options, { label: "", value: "" }] });
  };

  const updateOption = (index: number, field: "label" | "value", val: string) => {
    const newOptions = [...form.options];
    newOptions[index][field] = val;
    // Auto-fill value if label is changed and value is empty or matches previous label
    if (field === "label" && (!newOptions[index].value || newOptions[index].value === newOptions[index].label.toLowerCase().replace(/\s+/g, "_"))) {
      newOptions[index].value = val.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");
    }
    setForm({ ...form, options: newOptions });
  };

  const removeOption = (index: number) => {
    if (form.options.length <= 1) return;
    setForm({ ...form, options: form.options.filter((_, i) => i !== index) });
  };

  return (
    <div className="w-full">
      {/* Form Content */}
      <Card className="shadow-xl border-border overflow-hidden bg-card">
        <CardContent className="p-8">
          {step === "details" && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-foreground">{t("props.basicInformation")}</h2>
                <p className="text-sm text-muted-foreground/60">{t("props.newDetailsHint")}</p>
              </div>
              <div className="space-y-4">
                <FormField label={t("props.objectType")}>
                  <Select dir={dir} value={form.object_type} onValueChange={v => setForm({...form, object_type: v})}>
                    <SelectTrigger className="bg-secondary border-border">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="max-h-[320px]">
                      {OBJECT_TYPES.map(type => (
                        <SelectItem key={type.value} value={type.value}>{propertyObjectLabel(t, type.value, type.label)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField label={t("props.labelShort")}>
                  <Input 
                    placeholder={t("props.labelExample")}
                    value={form.label} 
                    onChange={e => setForm({...form, label: e.target.value})}
                    className="focus-visible:ring-primary border-border"
                  />
                </FormField>
                <FormField label={t("teams.description")}>
                  <Textarea 
                    placeholder={t("props.whatFor")}
                    value={form.description}
                    onChange={e => setForm({...form, description: e.target.value})}
                    className="min-h-[100px] focus-visible:ring-primary border-border"
                  />
                </FormField>
                <FormField label={t("props.group")}>
                  <Select dir={dir} value={form.group_name} onValueChange={v => setForm({...form, group_name: v})}>
                    <SelectTrigger className="bg-secondary border-border">
                      <SelectValue placeholder={t("props.selectGroup")} />
                    </SelectTrigger>
                    <SelectContent className="max-h-[320px]">
                      {groups.map(g => (
                        <SelectItem key={g} value={g}>{g}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {groupsError && (
                    <div role="alert" className="mt-2 flex items-center justify-between gap-2 rounded-md border border-status-danger/20 bg-status-danger/10 px-2.5 py-2 text-[12px] text-status-danger">
                      <span>{propertyMessage(t, groupsError)}</span>
                      <Button type="button" variant="outline" size="sm" className="h-7" onClick={() => setGroupsReload(n => n + 1)}>
                        {t("common.retry")}
                      </Button>
                    </div>
                  )}
                </FormField>
              </div>
            </div>
          )}

          {step === "field-type" && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-foreground">{t("props.fieldTypeCapital")}</h2>
                <p className="text-sm text-muted-foreground/60">{t("props.fieldTypeSelectHint")}</p>
              </div>
              <FieldTypeSelector 
                value={form.field_type}
                onChange={type => setForm({...form, field_type: type})}
              />
            </div>
          )}

          {step === "options" && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-foreground">{t("props.manageOptions")}</h2>
                <p className="text-sm text-muted-foreground/60">{t("props.manageOptionsOther")} {propertyFieldLabel(t, form.field_type)} {t("props.fieldSuffix")}</p>
              </div>
              <div className="space-y-3">
                {form.options.map((opt, i) => (
                  <div key={i} className="flex items-center gap-3 animate-in fade-in slide-in-from-top-1 duration-200">
                    <div className="flex-1">
                      <Input 
                        placeholder={t("props.labelShort")}
                        value={opt.label} 
                        onChange={e => updateOption(i, "label", e.target.value)}
                        className="border-border"
                      />
                    </div>
                    <div className="flex-1">
                      <Input 
                        placeholder={t("props.internalValue")}
                        value={opt.value} 
                        onChange={e => updateOption(i, "value", e.target.value)}
                        className="border-border bg-secondary"
                      />
                    </div>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="text-destructive hover:text-destructive/80 hover:bg-destructive/10 shrink-0"
                      onClick={() => removeOption(i)}
                      disabled={form.options.length <= 1}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
                <Button 
                  variant="outline" 
                  className="w-full border-dashed border-border text-primary hover:bg-primary/5 hover:border-primary"
                  onClick={addOption}
                >
                  <Plus className="w-4 h-4 me-2" />
                  {t("props.addAnotherOption")}
                </Button>
              </div>
            </div>
          )}

          {step === "rules" && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-foreground">{t("props.validationRulesCapital")}</h2>
                <p className="text-sm text-muted-foreground/60">{t("props.rulesQualityHint")}</p>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">{t("sidebar.general")}</h3>
                  <div className="space-y-4">
                    <div className="flex items-start gap-3 p-3 rounded-lg border border-border hover:bg-secondary transition-colors cursor-pointer" onClick={() => setForm({...form, require_unique: !form.require_unique})} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setForm({...form, require_unique: !form.require_unique}) } }}>
                      <Checkbox 
                        id="unique" 
                        checked={form.require_unique} 
                        onCheckedChange={c => setForm({...form, require_unique: !!c})} 
                      />
                      <div className="grid gap-1.5 leading-none">
                        <Label htmlFor="unique" className="text-sm font-semibold leading-none cursor-pointer">{t("props.unique")}</Label>
                        <p className="text-xs text-muted-foreground/60">{t("props.uniqueExplain")}</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 rounded-lg border border-border hover:bg-secondary transition-colors cursor-pointer" onClick={() => setForm({...form, show_in_forms: !form.show_in_forms})} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setForm({...form, show_in_forms: !form.show_in_forms}) } }}>
                      <Checkbox 
                        id="show_in_forms" 
                        checked={form.show_in_forms} 
                        onCheckedChange={c => setForm({...form, show_in_forms: !!c})} 
                      />
                      <div className="grid gap-1.5 leading-none">
                        <Label htmlFor="show_in_forms" className="text-sm font-semibold leading-none cursor-pointer">{t("props.showInForms")}</Label>
                        <p className="text-xs text-muted-foreground/60">{t("props.formsAvailable")}</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 rounded-lg border border-border hover:bg-secondary transition-colors cursor-pointer" onClick={() => setForm({...form, is_required: !form.is_required})} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setForm({...form, is_required: !form.is_required}) } }}>
                      <Checkbox 
                        id="is_required" 
                        checked={form.is_required} 
                        onCheckedChange={c => setForm({...form, is_required: !!c})} 
                      />
                      <div className="grid gap-1.5 leading-none">
                        <Label htmlFor="is_required" className="text-sm font-semibold leading-none cursor-pointer">{t("props.requiredField")}</Label>
                        <p className="text-xs text-muted-foreground/60">{t("props.requiredBeforeSave")}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">{t("props.contentConstraints")}</h3>
                  <div className="space-y-4">
                    {form.field_type === "single_line_text" || form.field_type === "multi_line_text" ? (
                      <>
                        <div className="space-y-3 p-4 bg-secondary rounded-xl border border-border">
                          <div className="flex items-center justify-between">
                            <Label className="font-semibold text-xs">{t("props.characterLimits")}</Label>
                            <Badge variant="outline" className="bg-card">{t("props.optional")}</Badge>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <span className="text-[10px] text-muted-foreground uppercase font-bold">{t("props.min")}</span>
                              <Input 
                                type="number" 
                                placeholder={t("appearance.radius.none")}
                                value={form.min_chars || ""} 
                                onChange={e => setForm({...form, min_chars: e.target.value ? parseInt(e.target.value) : null, require_min_chars: !!e.target.value})}
                                className="h-8 text-xs border-border"
                              />
                            </div>
                            <div className="space-y-1">
                              <span className="text-[10px] text-muted-foreground uppercase font-bold">{t("props.max")}</span>
                              <Input 
                                type="number" 
                                placeholder={t("appearance.radius.none")}
                                value={form.max_chars || ""} 
                                onChange={e => setForm({...form, max_chars: e.target.value ? parseInt(e.target.value) : null, limit_max_chars: !!e.target.value})}
                                className="h-8 text-xs border-border"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="space-y-3 p-4 bg-secondary rounded-xl border border-border">
                          <Label className="font-semibold text-xs">{t("props.allowedCharacters")}</Label>
                          <Select dir={dir}
                            value={form.allowed_characters} 
                            onValueChange={v => setForm({...form, allowed_characters: v as PropertyFormState['allowed_characters']})}
                          >
                            <SelectTrigger className="h-8 text-xs bg-card border-border">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">{t("props.anyCharacters")}</SelectItem>
                              <SelectItem value="numbers_only">{t("props.numbersOnlyShort")}</SelectItem>
                              <SelectItem value="no_symbols">{t("props.lettersNumbers")}</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-center h-full min-h-[100px] border-2 border-dashed border-border rounded-xl bg-secondary/50">
                        <p className="text-xs text-muted-foreground text-center px-4 italic">{t("props.noConstraints")}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === "manage-access" && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-foreground">{t("props.manageAccessCapital")}</h2>
                <p className="text-sm text-muted-foreground/60">{t("props.accessHint")}</p>
              </div>
              
              <div className="grid grid-cols-1 gap-3">
                {[
                  { id: "all", title: t("props.everyoneEdit"), desc: t("props.propertyUsersAccess"), icon: Users },
                ].map((item) => (
                  <div 
                    key={item.id}
                    className={cn(
                      "flex items-start gap-4 p-4 rounded-xl border-2 transition-all cursor-pointer group",
                      form.access_level === item.id 
                        ? "border-primary bg-primary/5" 
                        : "border-border hover:border-primary/50 hover:bg-secondary"
                    )}
                    onClick={() => setForm({...form, access_level: item.id as PropertyFormState['access_level']})}
                  >
                    <div className={cn(
                      "w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors",
                      form.access_level === item.id ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground/60 group-hover:bg-card"
                    )}>
                      <item.icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 pt-0.5">
                      <div className="flex items-center justify-between">
                        <Label className="font-bold text-sm text-foreground cursor-pointer">{item.title}</Label>
                        <RadioGroup dir={dir} value={form.access_level}>
                          <VisuallyHidden>
                            <RadioGroupItem value={item.id} id={item.id} />
                          </VisuallyHidden>
                        </RadioGroup>
                        {form.access_level === item.id && <CheckCircle2 className="w-4 h-4 text-primary" />}
                      </div>
                      <p className="text-xs text-muted-foreground/60 mt-1">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === "preview" && (
            <div className="space-y-8">
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-foreground">{t("props.finalReview")}</h2>
                <p className="text-sm text-muted-foreground/60">{t("props.previewCheck")}</p>
              </div>

              <div className="relative group">
                <div className="absolute -inset-1 bg-gradient-to-r from-primary to-status-info rounded-2xl blur opacity-10 group-hover:opacity-20 transition duration-1000"></div>
                <div className="relative p-6 bg-card rounded-xl border border-border shadow-sm space-y-6">
                   <div className="flex items-center gap-5 pb-6 border-b border-border">
                    <div className="w-14 h-14 rounded-2xl bg-primary/5 flex items-center justify-center shadow-inner">
                      <Sparkles className="w-7 h-7 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-bold text-xl text-foreground">{form.label || t("props.untitled")}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="secondary" className="bg-secondary text-muted-foreground/60 hover:bg-secondary text-[10px] uppercase tracking-wider font-bold">
                          {propertyObjectLabel(t, form.object_type)}
                        </Badge>
                        <span className="text-muted-foreground/60">•</span>
                        <span className="text-xs font-medium text-primary">{propertyFieldLabel(t, form.field_type)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-x-12 gap-y-6">
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{t("props.group")}</span>
                      <p className="text-sm font-medium">{form.group_name || t("props.uncategorized")}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{t("props.visibility")}</span>
                      <p className="text-sm font-medium">{form.show_in_forms ? t("props.visibleInForms") : t("props.internalOnly")}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{t("users.column.access")}</span>
                      <p className="text-sm font-medium capitalize">{form.access_level.replace("_", " ")}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{t("props.uniqueness")}</span>
                      <p className="text-sm font-medium">{form.require_unique ? t("props.required") : t("props.notRequired")}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{t("props.required")}</span>
                      <p className="text-sm font-medium">{form.is_required ? t("props.yesMandatory") : t("props.noOptional")}</p>
                    </div>
                  </div>

                  {form.description && (
                    <div className="pt-6 border-t border-border">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block mb-2">{t("teams.description")}</span>
                      <p className="text-sm text-foreground leading-relaxed italic opacity-80">"{form.description}"</p>
                    </div>
                  )}

                  {isChoiceField && form.options.length > 0 && (
                    <div className="pt-6 border-t border-border">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block mb-3">{t("props.optionsBefore")}{form.options.length})</span>
                      <div className="flex flex-wrap gap-2">
                        {form.options.slice(0, 5).map((opt, i) => (
                          <Badge key={i} variant="outline" className="border-border bg-card px-2 py-0.5 text-xs font-medium">
                            {opt.label || t("props.emptyOptionCapital") }
                          </Badge>
                        ))}
                        {form.options.length > 5 && (
                          <span className="text-xs text-muted-foreground font-medium pt-1 ms-1">+{form.options.length - 5} {t("props.more")}</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {!isFullPage && (
            <div className="mt-10 pt-6 border-t flex justify-between">
              <Button variant="ghost" onClick={() => {
                const idx = STEPS.findIndex(s => s.id === step);
                let prevIdx = idx - 1;
                if (STEPS[prevIdx]?.id === "options" && !isChoiceField) prevIdx--;
                
                if (idx === 0) onCancel();
                else setStep(STEPS[prevIdx].id);
              }}>
                {t("pset.back")}
              </Button>
              <Button 
                className="bg-primary hover:bg-primary/90"
                onClick={() => {
                  const idx = STEPS.findIndex(s => s.id === step);
                  let nextIdx = idx + 1;
                  if (STEPS[nextIdx]?.id === "options" && !isChoiceField) nextIdx++;
                  
                  if (idx === STEPS.length - 1) handleSubmit();
                  else setStep(STEPS[nextIdx].id);
                }}
              >
                {step === "preview" ? (saving ? t("profile.saving") : t("props.createCapital")) : t("security.next")}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
});

export default CreatePropertyForm;
