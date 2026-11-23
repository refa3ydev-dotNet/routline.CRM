"use client";

import { propertyMessage } from '@/components/properties/property-labels';
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { Loader2, Save, AlertCircle, CheckCircle2, RotateCcw } from "lucide-react";
import { Label } from "@/components/ui/label";
import { FormField } from "@/components/shared/FormField";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { api } from "@/lib/api";

interface PropertyRules {
  visibility: { show_in_forms: boolean };
  validation: {
    type: "basic" | "custom";
    unique_values: boolean;
    min_chars: number | null;
    max_chars: number | null;
    auto_remove_disallowed: boolean;
    regex: string;
    invalid_message: string;
    additional_message: string;
  };
  allowed_characters: "all" | "numbers_only" | "no_symbols";
  allowed_spaces: "all" | "no_leading_trailing" | "none";
  case_sensitivity: "none" | "uppercase" | "lowercase" | "title";
}

const DEFAULT_RULES: PropertyRules = {
  visibility: { show_in_forms: true },
  validation: {
    type: "basic",
    unique_values: false,
    min_chars: null,
    max_chars: null,
    auto_remove_disallowed: false,
    regex: "",
    invalid_message: "",
    additional_message: "",
  },
  allowed_characters: "all",
  allowed_spaces: "all",
  case_sensitivity: "none",
};

interface RulesTabProps {
  propertyId: string;
  isSystemProperty: boolean;
  fieldType: string;
  readOnly?: boolean;
}

export default function RulesTab({ propertyId, isSystemProperty, fieldType, readOnly = false }: RulesTabProps) {
  const { dir, t } = useSettingsLanguage();

  const [rules, setRules] = useState<PropertyRules | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savedRules = useRef<PropertyRules | null>(null);
  const requestSequence = useRef(0);

  const [uniqueCount, setUniqueCount] = useState<number>(0);
  const [uniqueLimit, setUniqueLimit] = useState<number>(10);

  const [testValue, setTestValue] = useState("");

  const isTextField = new Set([
    "single_line_text",
    "multi_line_text",
    "email",
    "url",
    "phone_number",
  ]).has(fieldType);

  const fetchRules = useCallback(() => {
    requestSequence.current += 1;
    const sequence = requestSequence.current;
    return api.get<{ rules: Partial<PropertyRules> | null; unique_count?: number; unique_limit?: number }>(`/settings/properties/${propertyId}/rules`).then(({ data, error }) => {
      if (sequence !== requestSequence.current) return;
      if (!error && data) {
        const merged: PropertyRules = {
          visibility: { ...DEFAULT_RULES.visibility, ...(data.rules?.visibility || {}) },
          validation: { ...DEFAULT_RULES.validation, ...(data.rules?.validation || {}) },
          allowed_characters: data.rules?.allowed_characters || DEFAULT_RULES.allowed_characters,
          allowed_spaces: data.rules?.allowed_spaces || DEFAULT_RULES.allowed_spaces,
          case_sensitivity: data.rules?.case_sensitivity || DEFAULT_RULES.case_sensitivity,
        };
        setRules(merged);
        savedRules.current = merged;
        setUniqueCount(data.unique_count || 0);
        setUniqueLimit(data.unique_limit || 10);
      } else {
        const message = error || "Failed to load rules";
        setLoadError(message);
      }
    }).catch((e: unknown) => {
      if (sequence !== requestSequence.current) return;
      setLoadError(e instanceof Error ? e.message : "Failed to load rules");
    }).finally(() => {
      if (sequence === requestSequence.current) setLoading(false);
    });
  }, [propertyId]);

  const reloadRules = () => {
    setLoading(true);
    setLoadError(null);
    setRules(null);
    savedRules.current = null;
    return fetchRules();
  };

  useEffect(() => {
    fetchRules();
    return () => { requestSequence.current++; };
  }, [fetchRules]);

  const testResult = React.useMemo<'empty' | 'valid' | 'invalid' | 'regex_error'>(() => {
    if (!rules || rules.validation.type !== 'custom') return 'empty';
    if (!testValue) return 'empty';
    if (!rules.validation.regex) return 'valid';
    try {
      return new RegExp(rules.validation.regex).test(testValue) ? 'valid' : 'invalid';
    } catch {
      return 'regex_error';
    }
  }, [testValue, rules]);

  const handleSave = async () => {
    if (!rules || !savedRules.current || loading || loadError || saving || readOnly) return;
    try {
      setSaving(true);
      const { error } = await api.patch(`/settings/properties/${propertyId}/rules`, rules);
      if (error) {
        toast.error(error);
        return;
      }
      toast.success(t("props.rulesSaved"));
      // Refresh counts and update the saved baseline
      await reloadRules();
    } catch {
      toast.error(t("props.rulesSaveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const updateRule = (updater: (prev: PropertyRules) => void) => {
    setRules((prev) => {
      if (!prev) return prev;
      const next = structuredClone(prev);
      updater(next);
      return next;
    });
  };

  const handleReset = () => {
    setRules(JSON.parse(JSON.stringify(DEFAULT_RULES)));
    toast.info(t("props.rulesResetHint"));
  };

  const handleCancel = () => {
    if (savedRules.current) {
      setRules(JSON.parse(JSON.stringify(savedRules.current)));
      toast.info(t("props.changesDiscarded"));
    }
  };

  const handleAllowedCharactersChange = (val: "all" | "numbers_only" | "no_symbols") => {
    updateRule((next) => {
      next.allowed_characters = val;
      if (val === "numbers_only") {
        next.allowed_spaces = "none";
      } else if (rules?.allowed_characters === "numbers_only") {
        next.allowed_spaces = "all";
      }
      if (next.allowed_characters === "all" && next.allowed_spaces === "all") {
        next.validation.auto_remove_disallowed = false;
      }
    });
  };

  const handleAllowedSpacesChange = (val: "all" | "no_leading_trailing" | "none") => {
    updateRule((next) => {
      next.allowed_spaces = val;
      if (next.allowed_characters === "all" && next.allowed_spaces === "all") {
        next.validation.auto_remove_disallowed = false;
      }
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  if (loadError || !rules) {
    return (
      <div role="alert" className="space-y-3 rounded-md border border-destructive/20 bg-destructive/10 p-4">
        <p className="text-sm text-destructive">{propertyMessage(t, loadError) || t("props.rulesLoadFailed")}</p>
        <Button variant="outline" onClick={reloadRules}>{t("props.retryRules")}</Button>
      </div>
    );
  }

  const isAutoRemoveDisabled = rules.allowed_characters === "all" && rules.allowed_spaces === "all";

  return (
    <fieldset disabled={readOnly} className="space-y-6 max-w-3xl pb-16">

      {/* Visibility */}
      <section className="space-y-4">
        <h3 className="text-sm font-semibold text-foreground">{t("props.visibility")}</h3>
        <div className="flex items-center gap-2">
          <Checkbox 
            id="show_in_forms" 
            checked={rules.visibility.show_in_forms} 
            onCheckedChange={(c) => updateRule((r) => { r.visibility.show_in_forms = !!c; })}
          />
          <Label htmlFor="show_in_forms" className="text-sm font-normal text-muted-foreground">
            {t("props.showFormsChatOther")}
          </Label>
        </div>
      </section>

      <Separator />

      {/* Validation */}
      <section className="space-y-6">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{t("props.validationRules")}</h3>
          <p className="text-[13px] text-muted-foreground mt-1">
            {t("props.validationHint")}
          </p>
        </div>

        <RadioGroup dir={dir}
          value={rules.validation.type} 
          onValueChange={(v) => updateRule(r => { r.validation.type = v as PropertyRules["validation"]["type"]; })}
          className="space-y-3"
        >
          <div className="flex items-center gap-2">
            <RadioGroupItem value="basic" id="val_basic" />
            <Label htmlFor="val_basic" className="text-sm font-normal text-foreground">
              {t("props.basicValidation")}
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem value="custom" id="val_custom" />
            <Label htmlFor="val_custom" className="text-sm font-normal text-foreground">
              {t("props.customValidation")}
            </Label>
          </div>
        </RadioGroup>

        {rules.validation.type === 'basic' && (
          <div className="space-y-8 ps-6 border-s-2 border-border py-2">
            {/* Unique Values */}
            <div className="flex items-center gap-2">
              <Checkbox 
                id="unique_values" 
                checked={rules.validation.unique_values}
                disabled={isSystemProperty || (!rules.validation.unique_values && uniqueCount >= uniqueLimit)}
                onCheckedChange={(c) => updateRule(r => { r.validation.unique_values = !!c; })}
              />
              <Label htmlFor="unique_values" className={`text-sm font-normal ${isSystemProperty ? "text-muted-foreground/60" : "text-muted-foreground"}`}>
                {t("props.uniqueCountBefore")}{uniqueCount} {t("props.of")} {uniqueLimit})
              </Label>
            </div>

            {isTextField && (
              <>
                {/* Min/Max Chars */}
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <Checkbox 
                      id="min_chars" 
                      checked={rules.validation.min_chars !== null}
                      onCheckedChange={(c) => updateRule(r => { r.validation.min_chars = c ? 1 : null; })}
                    />
                    <Label htmlFor="min_chars" className="text-sm font-normal text-muted-foreground">
                      {t("props.requireMinCharacters")}
                    </Label>
                    {rules.validation.min_chars !== null && (
                      <Input 
                        type="number" 
                        min="1"
                        className="w-24 h-8 text-sm"
                        value={rules.validation.min_chars} 
                        onChange={(e) => updateRule(r => { r.validation.min_chars = parseInt(e.target.value) || 1; })}
                      />
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <Checkbox 
                      id="max_chars" 
                      checked={rules.validation.max_chars !== null}
                      onCheckedChange={(c) => updateRule(r => { r.validation.max_chars = c ? 100 : null; })}
                    />
                    <Label htmlFor="max_chars" className="text-sm font-normal text-muted-foreground">
                      {t("props.limitCharacters")}
                    </Label>
                    {rules.validation.max_chars !== null && (
                      <Input 
                        type="number" 
                        min="1"
                        className="w-24 h-8 text-sm"
                        value={rules.validation.max_chars} 
                        onChange={(e) => updateRule(r => { r.validation.max_chars = parseInt(e.target.value) || 100; })}
                      />
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <Checkbox 
                      id="auto_remove" 
                      disabled={isAutoRemoveDisabled}
                      checked={rules.validation.auto_remove_disallowed}
                      onCheckedChange={(c) => updateRule(r => { r.validation.auto_remove_disallowed = !!c; })}
                    />
                    <Label htmlFor="auto_remove" className={`text-sm font-normal ${isAutoRemoveDisabled ? "text-muted-foreground/60" : "text-muted-foreground"}`}>
                      {t("props.autoRemove")}
                    </Label>
                  </div>
                </div>

                {/* Allowed Characters */}
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-foreground">{t("props.allowedCharacters")}</h4>
                  <RadioGroup dir={dir}
                    value={rules.allowed_characters} 
                    onValueChange={handleAllowedCharactersChange}
                    className="space-y-2"
                  >
                    {[
                      { val: "all", label: t("props.allCharacters") },
                      { val: "numbers_only", label: t("props.numbersOnly") },
                      { val: "no_symbols", label: t("props.noSymbols") }
                    ].map(opt => (
                      <div key={opt.val} className="flex items-center gap-2">
                        <RadioGroupItem value={opt.val} id={`char_${opt.val}`} />
                        <Label htmlFor={`char_${opt.val}`} className="text-sm font-normal text-muted-foreground">
                          {opt.label}
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                </div>

                {/* Allowed Spaces */}
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-foreground">{t("props.allowedSpaces")}</h4>
                  <RadioGroup dir={dir}
                    value={rules.allowed_spaces} 
                    onValueChange={handleAllowedSpacesChange}
                    className="space-y-2"
                  >
                    {[
                      { val: "all", label: t("props.allSpaces"), disabled: rules.allowed_characters === "numbers_only" },
                      { val: "no_leading_trailing", label: t("props.noEdgeSpaces"), disabled: false },
                      { val: "none", label: t("props.noSpaces"), disabled: false }
                    ].map(opt => (
                      <div key={opt.val} className="flex items-center gap-2">
                        <RadioGroupItem value={opt.val} id={`space_${opt.val}`} disabled={opt.disabled} />
                        <Label htmlFor={`space_${opt.val}`} className={`text-sm font-normal ${opt.disabled ? "text-muted-foreground/60" : "text-muted-foreground"}`}>
                          {opt.label}
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                </div>

                {/* Case Sensitivity */}
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-foreground">{t("props.caseSensitivityHyphen")}</h4>
                  <RadioGroup dir={dir}
                    value={rules.case_sensitivity} 
                    onValueChange={(v) => updateRule(r => { r.case_sensitivity = v as PropertyRules["case_sensitivity"]; })}
                    className="space-y-2"
                  >
                    {[
                      { val: "none", label: t("props.caseInsensitive") },
                      { val: "uppercase", label: t("props.uppercase") },
                      { val: "lowercase", label: t("props.lowercase") },
                      { val: "title", label: t("props.titleCase") }
                    ].map(opt => (
                      <div key={opt.val} className="flex items-center gap-2">
                        <RadioGroupItem value={opt.val} id={`case_${opt.val}`} />
                        <Label htmlFor={`case_${opt.val}`} className="text-sm font-normal text-muted-foreground">
                          {opt.label}
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                </div>
              </>
            )}
          </div>
        )}

        {rules.validation.type === 'custom' && (
          <div className="space-y-6 ps-6 border-s-2 border-border py-2">
            <FormField label={t("props.customRegex")} required>
              <div className="text-[12px] text-primary hover:underline cursor-pointer mb-1 inline-block">
                {t("props.regexLearnMore")}
              </div>
              <Input 
                placeholder={t("props.regexPlaceholder")}
                value={rules.validation.regex}
                onChange={(e) => updateRule(r => { r.validation.regex = e.target.value; })}
                className="font-mono text-sm"
              />
            </FormField>

            <FormField label={t("props.invalidMessage")} required description={t("props.invalidMessageHint")}>
              <Textarea 
                placeholder={t("props.customRuleBrief")}
                value={rules.validation.invalid_message}
                maxLength={100}
                onChange={(e) => updateRule(r => { r.validation.invalid_message = e.target.value; })}
                className="resize-none h-20"
              />
              <div className="text-[12px] text-muted-foreground/60 text-end">
                {rules.validation.invalid_message.length}{t("props.max100")}
              </div>
            </FormField>

            <FormField label={t("props.extraInvalidMessage")} description={t("props.extraInvalidHint")}>
              <Textarea 
                placeholder={t("props.requirementsPlaceholder")}
                value={rules.validation.additional_message}
                maxLength={550}
                onChange={(e) => updateRule(r => { r.validation.additional_message = e.target.value; })}
                className="resize-none h-28"
              />
              <div className="text-[12px] text-muted-foreground/60 text-end">
                {rules.validation.additional_message.length}{t("props.max550")}
              </div>
            </FormField>

            <Card className="bg-accent border-border p-4 shadow-none">
              <h4 className="text-sm font-semibold text-foreground mb-3">{t("props.testRules")}</h4>
              <FormField label={t("props.value")}>
                <Input 
                  value={testValue}
                  onChange={(e) => setTestValue(e.target.value)}
                  placeholder={t("props.testValuePlaceholder")}
                  className={`bg-background ${testResult === 'invalid' ? 'border-destructive focus-visible:ring-destructive' : ''}`}
                />
                
                <div className="h-6 mt-1 flex items-center">
                  {testResult === 'regex_error' && (
                    <div className="flex items-center text-destructive text-[12px]">
                      <AlertCircle className="w-3.5 h-3.5 me-1.5" />
                      {t("props.regexInvalid")}
                    </div>
                  )}
                  {testResult === 'invalid' && (
                    <div className="flex items-center text-destructive text-[12px]">
                      <AlertCircle className="w-3.5 h-3.5 me-1.5" />
                      {rules.validation.invalid_message || t("props.valueInvalid")}
                    </div>
                  )}
                  {testResult === 'valid' && testValue && (
                    <div className="flex items-center text-status-success text-[12px]">
                      <CheckCircle2 className="w-3.5 h-3.5 me-1.5" />
                      {t("props.valueValid")}
                    </div>
                  )}
                </div>
              </FormField>
            </Card>

            <div className="flex items-center gap-2 pt-2">
              <Checkbox 
                id="unique_values_custom" 
                checked={rules.validation.unique_values}
                disabled={isSystemProperty || (!rules.validation.unique_values && uniqueCount >= uniqueLimit)}
                onCheckedChange={(c) => updateRule(r => { r.validation.unique_values = !!c; })}
              />
              <Label htmlFor="unique_values_custom" className={`text-sm font-normal ${isSystemProperty ? "text-muted-foreground/60" : "text-muted-foreground"}`}>
                {t("props.uniqueCountBefore")}{uniqueCount} {t("props.of")} {uniqueLimit})
              </Label>
            </div>
          </div>
        )}
      </section>

      {/* Footer actions */}
      <div className="flex items-center justify-between pt-6 border-t border-border">
        <Button
          variant="outline"
          className="text-[13px] border-border text-muted-foreground gap-2"
          onClick={handleReset}
          disabled={saving}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {t("props.resetDefault")}
        </Button>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="text-[13px] border-border text-muted-foreground"
            onClick={handleCancel}
            disabled={saving}
          >
            {t("common.cancel")}
          </Button>
          <Button 
            className="bg-primary hover:bg-primary/90 text-white text-[13px] font-semibold gap-2 px-6"
            onClick={handleSave} 
            disabled={saving}
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? t("profile.saving") : t("props.saveRules")}
          </Button>
        </div>
      </div>
    </fieldset>
  );
}
