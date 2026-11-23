import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider";
import { ShieldCheck } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";

export function ManageAccessStep() {
  const { dir, t } = useSettingsLanguage();

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-[20px] font-bold text-foreground">
          {t("props.manageAccess")}
        </h2>
        <p className="text-[14px] text-muted-foreground mt-1">
          {t("props.rolesAccess")}
        </p>
      </div>

      <div className="space-y-6">
        <div className="space-y-4">
          <Label className="font-normal cursor-pointer">
            {t("props.propertyVisibility")}
          </Label>
          <RadioGroup dir={dir} defaultValue="everyone" className="space-y-3">
            <div className="flex items-start gap-3 p-4 bg-card dark:bg-card border border-border rounded-xl hover:border-primary transition-colors cursor-pointer group">
              <RadioGroupItem value="everyone" id="everyone" className="mt-1" />
              <label htmlFor="everyone" className="flex-1 cursor-pointer">
                <span className="block text-sm font-bold text-foreground group-hover:text-primary transition-colors">{t("props.everyone")}</span>
                <span className="block text-xs text-muted-foreground/60 mt-0.5">{t("props.allUsersAccess")}</span>
              </label>
            </div>
            <div className="flex items-start gap-3 p-4 bg-card dark:bg-card border border-border rounded-xl hover:border-primary transition-colors cursor-pointer group">
              <RadioGroupItem disabled value="admins" id="admins" className="mt-1" />
              <label htmlFor="admins" className="flex-1 cursor-pointer">
                <span className="block text-sm font-bold text-foreground group-hover:text-primary transition-colors">{t("props.adminsOnly")}</span>
                <span className="block text-xs text-muted-foreground/60 mt-0.5">{t("props.individualFieldsUnavailable")}</span>
              </label>
            </div>
            <div className="flex items-start gap-3 p-4 bg-card dark:bg-card border border-border rounded-xl hover:border-primary transition-colors cursor-pointer group">
              <RadioGroupItem disabled value="specific" id="specific" className="mt-1" />
              <label htmlFor="specific" className="flex-1 cursor-pointer">
                <span className="block text-sm font-bold text-foreground group-hover:text-primary transition-colors">{t("props.specificTeams")}</span>
                <span className="block text-xs text-muted-foreground/60 mt-0.5">{t("props.teamsUnavailable")}</span>
              </label>
            </div>
          </RadioGroup>
        </div>

        <div className="pt-4 border-t border-border">
          <div className="flex items-center gap-3 p-4 bg-primary/5 border border-primary/20 rounded-xl">
            <ShieldCheck className="w-5 h-5 text-primary" />
            <p className="text-xs text-primary font-medium">
              {t("props.rolesAccessHint")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
