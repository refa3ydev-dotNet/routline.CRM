import { propertyObjectLabel } from '@/components/properties/property-labels';
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider";
import React from "react";
import DOMPurify from "dompurify";
import {
  CheckCircle2,
  Info,
  MapPin,
  Activity,
  Loader2,
  List,
  ShieldCheck,
  TextCursor,
  Zap,
  Type,
  Space,
} from "lucide-react";
import { PropertyFormState } from "./CreatePropertyFormState";

interface PreviewStepProps {
  form: PropertyFormState;
  internalName: string;
  getFieldTypeIcon: (fieldType: string) => React.ReactNode;
}

export function PreviewStep({ form, internalName, getFieldTypeIcon }: PreviewStepProps) {
  const { t } = useSettingsLanguage();

  return (
    <div className="space-y-6">
      <h2 className="text-[20px] font-bold text-foreground">
        {t("props.preview")}
      </h2>
      <div className="mt-6 p-6 bg-primary-foreground border border-border rounded-lg">
        <div className="flex items-center gap-4">
          <div className="text-3xl">
            {getFieldTypeIcon(form.field_type)}
          </div>
          <div className="space-y-2">
            <p className="text-[18px] font-bold text-foreground">
              {form.label || t("props.newProperty")}
            </p>
            {internalName && (
              <p className="text-[14px] text-muted-foreground/60 font-mono">
                {internalName}
              </p>
            )}
          </div>
        </div>

        {form.description && (
          <div className="mt-4">
            <p className="text-[14px] text-muted-foreground/60">
              {form.description}
            </p>
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-border">
          <h3 className="font-normal cursor-pointer text-foreground">
            {t("props.fieldSettings")}
          </h3>
          <div className="mt-4 space-y-3 text-[13px]">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-[var(--color-hs-green)] flex-shrink-0" />
              <span>{t("props.requiredCaption")} {form.isRequired ? t("props.yes") : t("props.no")}</span>
            </div>
            <div className="flex items-start gap-3">
              <Info className="w-4 h-4 text-muted-foreground/60 flex-shrink-0" />
              <span>{t("props.objectCaption")} {propertyObjectLabel(t, form.object_type)}</span>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-muted-foreground/60 flex-shrink-0" />
              <span>{t("props.groupCaption")} {form.group_name || t("appearance.radius.none")}</span>
            </div>
            {form.description && (
              <div className="flex items-start gap-3">
                <Activity className="w-4 h-4 text-muted-foreground/60 flex-shrink-0" />
                <span>{t("props.descriptionProvided")}</span>
              </div>
            )}
            <div className="flex items-start gap-3">
              <Loader2 className="w-4 h-4 text-muted-foreground/60 flex-shrink-0" />
              <span>
                {t("props.defaultCaption")}{" "}
                {form.default_value ? (
                  form.field_type === "rich_text" ? (
                    <span
                      className="text-xs border border-border dark:border-border rounded bg-card dark:bg-card px-2 py-1 max-w-[400px] block overflow-hidden text-ellipsis"
                      dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(form.default_value) }}
                    />
                  ) : (
                    form.default_value
                  )
                ) : (
                  t("appearance.radius.none")
                )}
              </span>
            </div>
            {["dropdown", "dropdown_select", "radio_select", "multiple_checkboxes"].includes(
              form.field_type,
            ) &&
              form.options.length > 0 && (
                <div className="flex items-start gap-3">
                  <List className="w-4 h-4 text-muted-foreground/60 flex-shrink-0" />
                  <span>
                    {t("props.optionsCaption")} {form.options.length} {t("props.configured")}
                  </span>
                </div>
              )}
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-[var(--color-hs-green)] flex-shrink-0" />
              <span>
                {t("props.uniqueCaption")}{" "}
                {form.require_unique ? t("factors.enabled") : t("props.disabled")}
              </span>
            </div>
            {form.require_min_chars && (
              <div className="flex items-start gap-3">
                <TextCursor className="w-4 h-4 text-[var(--color-hs-green)] flex-shrink-0" />
                <span>{t("props.minCaption")} {form.min_chars}</span>
              </div>
            )}
            {form.limit_max_chars && (
              <div className="flex items-start gap-3">
                <TextCursor className="w-4 h-4 text-[var(--color-hs-green)] flex-shrink-0" />
                <span>{t("props.maxCaption")} {form.max_chars}</span>
              </div>
            )}
            {form.auto_remove_disallowed && (
              <div className="flex items-start gap-3">
                <Zap className="w-4 h-4 text-[var(--color-hs-green)] flex-shrink-0" />
                <span>{t("props.autoRemoveCaption")}</span>
              </div>
            )}
            <div className="flex items-start gap-3">
              <Type className="w-4 h-4 text-muted-foreground/60 flex-shrink-0" />
              <span>
                {t("props.characterTypeCaption")}{" "}
                {form.allowed_characters === "all"
                  ? t("audit.category.all")
                  : form.allowed_characters === "numbers_only"
                    ? t("props.numbersOnlyShort")
                    : t("props.noSymbolsShort")}
              </span>
            </div>
            <div className="flex items-start gap-3">
              <Space className="w-4 h-4 text-muted-foreground/60 flex-shrink-0" />
              <span>
                {t("props.spacesCaption")}{" "}
                {form.allowed_spaces === "all"
                  ? t("props.allAllowed")
                  : form.allowed_spaces === "no_leading_trailing"
                    ? t("props.noEdgeSpacesShort")
                    : t("props.noSpacesShort")}
              </span>
            </div>
            <div className="flex items-start gap-3">
              <Type className="w-4 h-4 text-muted-foreground/60 flex-shrink-0" />
              <span>
                {t("props.caseCaption")}{" "}
                {form.case_sensitivity === "not_sensitive"
                  ? t("props.caseInsensitive")
                  : form.case_sensitivity === "uppercase_only"
                    ? t("props.uppercaseShort")
                    : form.case_sensitivity === "lowercase_only"
                      ? t("props.lowercaseShort")
                      : t("props.titleCaseShort")}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
