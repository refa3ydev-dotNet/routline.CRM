"use client";

import React, { useState, useEffect } from 'react';
import { Info, Mail, Languages, Calendar, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { accountDefaultsService } from '@/services/account-defaults';
import { useAuth } from '@/hooks/use-auth';
import { useEffectivePermissions } from '@/hooks/use-effective-permissions';
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { Badge } from '@/components/ui/badge';

const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English (US)' },
  { value: 'ar', label: 'العربية (Arabic)' },
];

const InfoTip = ({ content }: { content: string }) => {
  // Tooltip content renders in a portal outside this section's wrapper, so the direction is passed
  // down explicitly instead of being inherited from the container.
  const { dir } = useSettingsLanguage();
  return (
  <TooltipProvider delayDuration={100}>
    <Tooltip>
      <TooltipTrigger asChild>
        <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help inline-block ms-1" />
      </TooltipTrigger>
      <TooltipContent dir={dir} className="max-w-xs text-xs bg-foreground text-primary-foreground border-none">{content}</TooltipContent>
    </Tooltip>
  </TooltipProvider>
  );
};

export default function UserDefaultsPage() {
  const { workspaceId } = useAuth();
  const { t, dir } = useSettingsLanguage();
  // Saving needs settings.account-defaults:manage, which the matrix reports exactly.
  const { scopeOf, loaded: permissionsLoaded, error: permissionsError } = useEffectivePermissions();
  const canManage = scopeOf('settings.account-defaults', 'manage') !== 'none';
  const [language,    setLanguage]    = useState('en');
  const [dateFormat,  setDateFormat]  = useState('us');
  const [isSaving, setIsSaving] = useState(false);
  // Values as loaded from the API; the save bar only shows when they actually change.
  const [baseline, setBaseline] = useState<{ language: string; dateFormat: string } | null>(null);
  const hasChanges = baseline !== null && (language !== baseline.language || dateFormat !== baseline.dateFormat);
  // Values saved before the language list was reduced stay selectable until re-picked.
  const languageChoices = LANGUAGE_OPTIONS.some((o) => o.value === language)
    ? LANGUAGE_OPTIONS
    : [{ value: language, label: language }, ...LANGUAGE_OPTIONS];

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    accountDefaultsService.get()
      .then((data) => {
        if (cancelled) return;
        const loadedLanguage = data.default_language || 'en';
        const loadedDateFormat = data.date_format || 'us';
        setLanguage(loadedLanguage);
        setDateFormat(loadedDateFormat);
        setBaseline({ language: loadedLanguage, dateFormat: loadedDateFormat });
      })
      .catch((err) => {
        if (!cancelled) toast.error(err instanceof Error ? err.message : t('userDefaults.loadFailed'));
      });
    return () => { cancelled = true };
  }, [workspaceId, t]);

  const handleSave = async () => {
    if (!workspaceId || !permissionsLoaded || !canManage) return;
    setIsSaving(true);
    try {
      // The PUT replaces the whole defaults bundle; fetch it first so the
      // General and Currency tabs keep their saved values.
      const current = await accountDefaultsService.get();
      await accountDefaultsService.update({ ...current, default_language: language, date_format: dateFormat });
      setBaseline({ language, dateFormat });
      toast.success(t('userDefaults.saved'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('userDefaults.saveFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="w-full space-y-8 pb-32">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-foreground">{t('userDefaults.title')}</h2>
          <p className="text-[14px] text-muted-foreground">
            {t('userDefaults.subtitle')}
          </p>
        </div>
        <Badge variant="outline" className="bg-muted text-foreground border-border font-medium py-1 px-3">
          {t('userDefaults.badge')}
        </Badge>
      </div>
      {permissionsError && (
        <p role="status" className="text-[13px] text-muted-foreground">
          {t('common.permissionsUnknown')}
        </p>
      )}
      {permissionsLoaded && !canManage && (
        <p className="text-[13px] text-muted-foreground">{t('userDefaults.readOnly')}</p>
      )}

      <div className="grid grid-cols-1 gap-8">
        {/* ── New User Defaults ── */}
        <Card className="border-border shadow-sm overflow-hidden">
          <CardHeader className="bg-muted/50 border-b border-border py-4">
            <div className="flex items-center gap-2">
              <Languages className="h-4 w-4 text-primary" />
              <CardTitle className="text-[15px] font-bold text-foreground">{t('userDefaults.languageRegion')}</CardTitle>
            </div>
            <CardDescription className="text-[13px] text-muted-foreground">
              {t('userDefaults.cardDescription')}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Language */}
            <div className="space-y-2">
              <Label className="text-[13px] font-bold text-foreground flex items-center">
                {t('userDefaults.language')}
                <InfoTip content={t('userDefaults.languageTip')} />
              </Label>
              <Select dir={dir} value={language} onValueChange={setLanguage}>
                <SelectTrigger aria-label={t('userDefaults.language')} className="border-border bg-background h-10 focus:ring-primary">
                  <SelectValue placeholder={t('userDefaults.languagePlaceholder')} />
                </SelectTrigger>
                <SelectContent>
                  {languageChoices.map((option) => (
                    <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Date & Number Format */}
            <div className="space-y-2">
              <Label className="text-[13px] font-bold text-foreground flex items-center">
                {t('userDefaults.dateFormat')}
                <InfoTip content={t('userDefaults.dateFormatTip')} />
              </Label>
              <Select dir={dir} value={dateFormat} onValueChange={setDateFormat}>
                <SelectTrigger aria-label={t('userDefaults.dateFormat')} className="border-border bg-background h-10 focus:ring-primary">
                  <SelectValue placeholder={t('userDefaults.dateFormatPlaceholder')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="us">{t('userDefaults.format.us')}</SelectItem>
                  <SelectItem value="uk">{t('userDefaults.format.uk')}</SelectItem>
                  <SelectItem value="eu">{t('userDefaults.format.eu')}</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground italic mt-1.5 flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {t('userDefaults.example')}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Sticky Save Bar ── */}
      {hasChanges && (
        <div className="fixed bottom-0 left-0 right-0 z-50 bg-background border-t border-border py-4 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
          <div className="w-full px-8 flex items-center justify-between">
            <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              {t('common.unsavedChanges')}
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                className="text-muted-foreground hover:text-foreground"
                onClick={() => {
                  if (!baseline) return;
                  setLanguage(baseline.language);
                  setDateFormat(baseline.dateFormat);
                }}
              >
                {t('common.discard')}
              </Button>
              <Button
                onClick={handleSave}
                disabled={isSaving || !permissionsLoaded || !canManage}
                className="bg-primary hover:bg-primary/90 text-primary-foreground px-10 font-bold h-11 transition-all"
              >
                {isSaving ? (
                  <div className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-background" />
                    {t('common.saving')}
                  </div>
                ) : t('common.saveChanges')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

