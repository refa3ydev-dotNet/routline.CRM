import { propertyMessage } from '@/components/properties/property-labels';
import { propertyObjectLabel } from '@/components/properties/property-labels';
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider";
import React, { useState } from "react";
import { Edit3 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { FormField } from "@/components/shared/FormField";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { OBJECT_TYPES } from "@/lib/crm-constants";
import { PropertyFormState } from "./CreatePropertyFormState";

interface DetailsStepProps {
  form: PropertyFormState;
  setForm: React.Dispatch<React.SetStateAction<PropertyFormState>>;
  handleInputChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  handleObjectTypeChange: (value: string) => void;
  groups: string[];
  groupsError?: string | null;
  onRetryGroups?: () => void;
  internalName: string;
  onInternalNameChange?: (value: string) => void;
}

export function DetailsStep({
  form,
  setForm,
  handleInputChange,
  handleObjectTypeChange,
  groups,
  groupsError,
  onRetryGroups,
  internalName,
  onInternalNameChange,
}: DetailsStepProps) {
  const { dir, t } = useSettingsLanguage();

  const [editNameOpen, setEditNameOpen] = useState(false);
  const [draftName, setDraftName] = useState(internalName);
  const [nameError, setNameError] = useState<string | null>(null);

  const openEditName = () => {
    setDraftName(internalName);
    setNameError(null);
    setEditNameOpen(true);
  };

  const handleSaveName = () => {
    const finalName = draftName.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");
    if (!finalName) {
      setNameError(t("props.internalNameEmpty"));
      return;
    }
    if (/\s/.test(draftName) || /[A-Z]/.test(draftName) || /[^a-z0-9_]/.test(draftName)) {
      setNameError(t("props.internalNameHint"));
      return;
    }
    onInternalNameChange?.(finalName);
    setEditNameOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <FormField label={t("props.label")} required>
          <Input
            name="label"
            value={form.label}
            onChange={handleInputChange}
            placeholder={t("props.labelPlaceholder")}
            className="w-full"
          />
        </FormField>
        {form.label && (
          <div className="mt-2 flex items-center gap-3 text-muted-foreground text-[12px]">
            <span>{t("props.internalNameInfo")}</span>
            <span className="font-mono">{internalName}</span>
            <Button
              variant="ghost"
              size="icon"
              onClick={openEditName}
              aria-label={t("props.editInternalName")}
            >
              <Edit3 className="w-4 h-4" />
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-4">
        <FormField label={t("props.objectType")} required>
          <Select dir={dir}
            value={form.object_type}
            onValueChange={handleObjectTypeChange}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="z-[200] max-h-[320px]">
              {OBJECT_TYPES.map((obj) => (
                <SelectItem key={obj.value} value={obj.value}>
                  {propertyObjectLabel(t, obj.value, obj.label)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
      </div>

      <div className="space-y-4">
        <FormField label={t("props.group")}>
          {groupsError ? (
            <div role="alert" className="space-y-2 rounded-[6px] border border-destructive/20 bg-destructive/10 p-3 text-[13px]">
              <p className="text-destructive">{t("props.groupsErrorShort")} {propertyMessage(t, groupsError)}</p>
              <div className="flex flex-wrap items-center gap-3">
                <Button size="sm" variant="outline" onClick={onRetryGroups}>
                  {t("props.retryGroups")}
                </Button>
                <span className="text-[12px] text-muted-foreground">
                  {t("props.noGroupHint")}
                </span>
              </div>
            </div>
          ) : (
            <Select dir={dir}
              value={form.group_name}
              onValueChange={(val) =>
                setForm((prev) => ({ ...prev, group_name: val }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder={t("props.selectGroup")} />
              </SelectTrigger>
              <SelectContent className="z-[200] max-h-[320px]">
                {groups.map((group) => (
                  <SelectItem key={group} value={group}>
                    {group}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>
      </div>

      <div className="space-y-4">
        <FormField label={t("teams.description")}>
          <Textarea
            name="description"
            value={form.description}
            onChange={handleInputChange}
            placeholder={t("props.descriptionPlaceholderShort")}
            className="w-full"
            rows={4}
          />
        </FormField>
      </div>

      <Separator className="bg-border my-6" />

      {/* Quick settings */}
      <div className="space-y-3">
        <h3 className="text-[13px] font-semibold text-foreground">{t("props.quickSettings")}</h3>
        <div className="flex items-center justify-between rounded-[8px] border border-border bg-card px-4 py-3">
          <div>
            <p className="text-[13px] font-medium text-foreground">{t("props.required")}</p>
            <p className="text-[12px] text-muted-foreground">{t("props.saveRequired")}</p>
          </div>
          <Switch
            checked={form.isRequired}
            onCheckedChange={(checked) =>
              setForm((prev) => ({ ...prev, isRequired: checked }))
            }
          />
        </div>
        <div className="flex items-center justify-between rounded-[8px] border border-border bg-card px-4 py-3">
          <div>
            <p className="text-[13px] font-medium text-foreground">{t("props.showFormsChatShort")}</p>
            <p className="text-[12px] text-muted-foreground">{t("props.allowForms")}</p>
          </div>
          <Switch
            checked={form.showInForms}
            onCheckedChange={(checked) =>
              setForm((prev) => ({ ...prev, showInForms: checked }))
            }
          />
        </div>
      </div>

      <Dialog open={editNameOpen} onOpenChange={setEditNameOpen}>
        <DialogContent closeLabel={t("props.close")} dir={dir} className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>{t("props.editInternalName")}</DialogTitle>
            <DialogDescription>
              {t("props.internalNameHintLong")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <FormField label={t("props.internalName")} error={nameError ?? undefined}>
              <Input
                value={draftName}
                onChange={(e) => {
                  setDraftName(e.target.value);
                  setNameError(null);
                }}
                placeholder={t("props.nameExample")}
                className="w-full font-mono"
              />
            </FormField>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setEditNameOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={handleSaveName}>{t("props.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
