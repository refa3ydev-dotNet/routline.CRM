"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Info, Loader2, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { accountDefaultsService } from '@/services/account-defaults';
import { timezoneOptions } from '@/lib/timezones';
import { useAuth } from '@/hooks/use-auth';
import { useEffectivePermissions } from '@/hooks/use-effective-permissions';
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider';
import type { SettingsKey } from '@/lib/settings-i18n';

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

// The offset labels and ordering are computed once per session (one Intl lookup per IANA zone).
let cachedTimezoneOptions: { value: string; label: string }[] | null = null;
function getTimezoneOptions() {
  if (!cachedTimezoneOptions) cachedTimezoneOptions = timezoneOptions();
  return cachedTimezoneOptions;
}

const FISCAL_MONTHS: { value: string; labelKey: SettingsKey; start: string; end: string }[] = [
  { value: 'jan-dec', labelKey: 'defaultsGeneral.month.jan', start: 'jan', end: 'dec' },
  { value: 'feb-jan', labelKey: 'defaultsGeneral.month.feb', start: 'feb', end: 'jan' },
  { value: 'mar-feb', labelKey: 'defaultsGeneral.month.mar', start: 'mar', end: 'feb' },
  { value: 'apr-mar', labelKey: 'defaultsGeneral.month.apr', start: 'apr', end: 'mar' },
  { value: 'may-apr', labelKey: 'defaultsGeneral.month.may', start: 'may', end: 'apr' },
  { value: 'jun-may', labelKey: 'defaultsGeneral.month.jun', start: 'jun', end: 'may' },
  { value: 'jul-jun', labelKey: 'defaultsGeneral.month.jul', start: 'jul', end: 'jun' },
  { value: 'aug-jul', labelKey: 'defaultsGeneral.month.aug', start: 'aug', end: 'jul' },
  { value: 'sep-aug', labelKey: 'defaultsGeneral.month.sep', start: 'sep', end: 'aug' },
  { value: 'oct-sep', labelKey: 'defaultsGeneral.month.oct', start: 'oct', end: 'sep' },
  { value: 'nov-oct', labelKey: 'defaultsGeneral.month.nov', start: 'nov', end: 'oct' },
  { value: 'dec-nov', labelKey: 'defaultsGeneral.month.dec', start: 'dec', end: 'nov' },
];

const INDUSTRIES: { value: string; labelKey: SettingsKey }[] = [
  { value: 'technology', labelKey: 'defaultsGeneral.industryOption.technology' },
  { value: 'real_estate', labelKey: 'defaultsGeneral.industryOption.realEstate' },
  { value: 'finance', labelKey: 'defaultsGeneral.industryOption.finance' },
  { value: 'healthcare', labelKey: 'defaultsGeneral.industryOption.healthcare' },
  { value: 'education', labelKey: 'defaultsGeneral.industryOption.education' },
  { value: 'retail', labelKey: 'defaultsGeneral.industryOption.retail' },
  { value: 'other', labelKey: 'defaultsGeneral.industryOption.other' },
];

const InfoTip = ({ content }: { content: string }) => {
  // Tooltip content renders in a portal outside this section's wrapper, so the direction is passed
  // down explicitly instead of being inherited from the container.
  const { dir } = useSettingsLanguage();
  return (
    <TooltipProvider delayDuration={100}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help inline-block ms-1.5" />
        </TooltipTrigger>
        <TooltipContent dir={dir} className="max-w-xs text-xs bg-[var(--color-hs-text-primary)] text-[var(--color-hs-card-bg)] border-none">
          {content}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

export default function GeneralDefaultsPage() {
  const { workspaceId } = useAuth();
  const { t, dir } = useSettingsLanguage();
  // Saving needs settings.account-defaults:manage, which the matrix reports exactly.
  const { scopeOf, loaded: permissionsLoaded, error: permissionsError } = useEffectivePermissions();
  const canManage = scopeOf('settings.account-defaults', 'manage') !== 'none';
  const [accountName, setAccountName] = useState('');
  const [timezone, setTimezone] = useState('America/New_York');
  const [fiscalYear, setFiscalYear] = useState('jan-dec');

  const [companyName, setCompanyName] = useState('');
  const [companyDomain, setCompanyDomain] = useState('');
  const [companyAddress, setCompanyAddress] = useState('');
  const [companyAddress2, setCompanyAddress2] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [zip, setZip] = useState('');
  const [country, setCountry] = useState('');
  const [industry, setIndustry] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  // Opaque optimistic-concurrency stamp loaded from the API; sent back unchanged with every save.
  // Null means the workspace has no stored row yet, and that null is what the first save creates.
  const [version, setVersion] = useState<string | null>(null);
  // Nothing may be saved before the stored bundle is confirmed: the PUT replaces every field, so a
  // save built on the form defaults would overwrite values this page never read.
  const [loaded, setLoaded] = useState(false);
  // Known failures render a translated key; an unknown server message is shown verbatim.
  const [loadError, setLoadError] = useState<{ key: SettingsKey } | { message: string } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const timezoneList = getTimezoneOptions();
  // Values saved before the full IANA list (legacy "UTC ±HH:MM Label") stay selectable until re-picked.
  const timezoneChoices = timezoneList.some((o) => o.value === timezone)
    ? timezoneList
    : [{ value: timezone, label: timezone }, ...timezoneList];

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    setLoadError(null);
    accountDefaultsService.get()
      .then((data) => {
        if (cancelled) return;
        setAccountName(data.account_name || '');
        setTimezone(data.timezone || 'America/New_York');
        const fyMatch = FISCAL_MONTHS.find(m => m.start === data.fiscal_year_start && m.end === data.fiscal_year_end);
        setFiscalYear(fyMatch?.value || 'jan-dec');
        setCompanyName(data.company_name || '');
        setCompanyDomain(data.company_domain || '');
        setCompanyAddress(data.company_address || '');
        setCompanyAddress2(data.company_address2 || '');
        setCity(data.city || '');
        setState(data.state || '');
        setZip(data.zip || '');
        setCountry(data.country || '');
        setIndustry(data.industry || '');
        setVersion(data.version);
        setLoaded(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoaded(false);
        setLoadError(err instanceof Error ? { message: err.message } : { key: 'defaultsGeneral.loadFailed' });
      });
    return () => { cancelled = true };
  }, [workspaceId, reloadKey]);

  const handleSave = async () => {
    if (!workspaceId || !loaded || !canManage) return;
    setIsSaving(true);
    try {
      // The PUT replaces the whole defaults bundle; fetch it first so the
      // User Defaults and Currency tabs keep their saved values.
      const current = await accountDefaultsService.get();
      const saved = await accountDefaultsService.update({
        account_name: accountName,
        timezone,
        fiscal_year_start: FISCAL_MONTHS.find(m => m.value === fiscalYear)?.start || 'jan',
        fiscal_year_end: FISCAL_MONTHS.find(m => m.value === fiscalYear)?.end || 'dec',
        company_name: companyName,
        company_domain: companyDomain,
        company_address: companyAddress,
        company_address2: companyAddress2,
        city,
        state,
        zip,
        country,
        industry,
        default_language: current.default_language,
        date_format: current.date_format,
        currency: current.currency,
        version,
      });
      // Adopt the confirmed bundle, version included: the server stamps a new version on every save,
      // so keeping the one from the initial read would make the next save in this visit conflict.
      setAccountName(saved.account_name);
      setTimezone(saved.timezone);
      setFiscalYear(FISCAL_MONTHS.find(m => m.start === saved.fiscal_year_start && m.end === saved.fiscal_year_end)?.value || 'jan-dec');
      setCompanyName(saved.company_name);
      setCompanyDomain(saved.company_domain);
      setCompanyAddress(saved.company_address);
      setCompanyAddress2(saved.company_address2);
      setCity(saved.city);
      setState(saved.state);
      setZip(saved.zip);
      setCountry(saved.country);
      setIndustry(saved.industry);
      setVersion(saved.version);
      toast.success(t('defaultsGeneral.saved'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('defaultsGeneral.saveFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-10 pb-32">
      {loadError && (
        <div role="alert" className="flex items-start gap-3 rounded-lg border border-status-danger/20 bg-status-danger/10 p-4">
          <AlertCircle className="h-5 w-5 text-status-danger shrink-0" />
          <div className="space-y-1">
            <p className="text-[13px] font-bold text-foreground">{t('defaultsGeneral.loadFailed')}</p>
            <p className="text-[13px] text-muted-foreground">
              {/* The heading already names the failure, so only an unknown server message is repeated. */}
              {'message' in loadError ? <>{loadError.message} </> : null}
              {t('defaultsGeneral.retryHint')}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setReloadKey((key) => key + 1)}
              className="mt-2 h-8 border-border font-bold"
            >
              {t('common.retry')}
            </Button>
          </div>
        </div>
      )}

      {permissionsError && (
        <p role="status" className="text-[13px] text-muted-foreground">
          {t('common.permissionsUnknown')}
        </p>
      )}
      {permissionsLoaded && !canManage && (
        <p className="text-[13px] text-muted-foreground">{t('defaultsGeneral.readOnly')}</p>
      )}

      {/* ── Account Settings ── */}
      <section className="space-y-6">
        <div className="space-y-1">
          <Label className="text-[18px] font-bold text-foreground">{t('defaultsGeneral.accountSection')}</Label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-[700px]">
          <div className="space-y-2">
            <Label className="text-[13px] font-bold text-foreground flex items-center">
              {t('defaultsGeneral.accountName')}
              <InfoTip content={t('defaultsGeneral.accountNameTip')} />
            </Label>
            <Input
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              aria-label={t('defaultsGeneral.accountName')}
              className="border-border h-10 focus-visible:ring-primary"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[13px] font-bold text-foreground flex items-center">
              {t('defaultsGeneral.timezone')}
              <InfoTip content={t('defaultsGeneral.timezoneTip')} />
            </Label>
            <Select dir={dir} value={timezone} onValueChange={setTimezone}>
              <SelectTrigger aria-label={t('defaultsGeneral.timezone')} className="border-border h-10 focus:ring-primary">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {timezoneChoices.map((tz) => (
                  <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label className="text-[13px] font-bold text-foreground flex items-center">
              {t('defaultsGeneral.fiscalYear')}
              <InfoTip content={t('defaultsGeneral.fiscalYearTip')} />
            </Label>
            <Select dir={dir} value={fiscalYear} onValueChange={setFiscalYear}>
              <SelectTrigger aria-label={t('defaultsGeneral.fiscalYear')} className="border-border h-10 focus:ring-primary">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FISCAL_MONTHS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>{t(m.labelKey)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      <Separator className="bg-[var(--color-hs-border)]" />

      {/* ── Company Information ── */}
      <section className="space-y-6">
        <div className="space-y-1">
          <Label className="text-[18px] font-bold text-foreground">{t('defaultsGeneral.companySection')}</Label>
          <p className="text-[13px] text-muted-foreground">
            {/* The hint embeds a link, so it is split around the placeholder to keep one sentence per language. */}
            {t('defaultsGeneral.companyHint').split('{link}')[0]}
            <Link href="/settings/account-defaults" className="text-[var(--color-hs-blue)] font-bold hover:underline">
              {t('defaultsGeneral.companyHintLink')}
            </Link>
            {t('defaultsGeneral.companyHint').split('{link}')[1]}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-[700px]">
          <div className="space-y-2">
            <Label className="text-[13px] font-bold text-foreground">{t('defaultsGeneral.companyName')}</Label>
            <Input
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder={t('defaultsGeneral.companyNamePlaceholder')}
              aria-label={t('defaultsGeneral.companyName')}
              className="border-border h-10 focus-visible:ring-primary"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[13px] font-bold text-foreground">{t('defaultsGeneral.companyDomain')}</Label>
            <Input
              value={companyDomain}
              onChange={(e) => setCompanyDomain(e.target.value)}
              aria-label={t('defaultsGeneral.companyDomain')}
              dir="ltr"
              className="border-border h-10 focus-visible:ring-primary"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[13px] font-bold text-foreground">{t('defaultsGeneral.companyAddress')}</Label>
            <Input
              value={companyAddress}
              onChange={(e) => setCompanyAddress(e.target.value)}
              placeholder={t('defaultsGeneral.companyAddressPlaceholder')}
              aria-label={t('defaultsGeneral.companyAddress')}
              className="border-border h-10 focus-visible:ring-primary"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[13px] font-bold text-foreground">{t('defaultsGeneral.companyAddress2')}</Label>
            <Input
              value={companyAddress2}
              onChange={(e) => setCompanyAddress2(e.target.value)}
              placeholder={t('defaultsGeneral.companyAddress2Placeholder')}
              aria-label={t('defaultsGeneral.companyAddress2')}
              className="border-border h-10 focus-visible:ring-primary"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[13px] font-bold text-foreground">{t('defaultsGeneral.city')}</Label>
            <Input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder={t('defaultsGeneral.cityPlaceholder')}
              aria-label={t('defaultsGeneral.city')}
              className="border-border h-10 focus-visible:ring-primary"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[13px] font-bold text-foreground">{t('defaultsGeneral.state')}</Label>
            <Input
              value={state}
              onChange={(e) => setState(e.target.value)}
              placeholder={t('defaultsGeneral.statePlaceholder')}
              aria-label={t('defaultsGeneral.state')}
              className="border-border h-10 focus-visible:ring-primary"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[13px] font-bold text-foreground">{t('defaultsGeneral.zip')}</Label>
            <Input
              value={zip}
              onChange={(e) => setZip(e.target.value)}
              placeholder={t('defaultsGeneral.zipPlaceholder')}
              aria-label={t('defaultsGeneral.zip')}
              className="border-border h-10 focus-visible:ring-primary"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[13px] font-bold text-foreground">{t('defaultsGeneral.country')}</Label>
            <Input
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder={t('defaultsGeneral.countryPlaceholder')}
              aria-label={t('defaultsGeneral.country')}
              className="border-border h-10 focus-visible:ring-primary"
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label className="text-[13px] font-bold text-foreground flex items-center">
              {t('defaultsGeneral.industry')}
              <InfoTip content={t('defaultsGeneral.industryTip')} />
            </Label>
            <Select dir={dir} value={industry} onValueChange={setIndustry}>
              <SelectTrigger aria-label={t('defaultsGeneral.industry')} className="w-full border-border h-10 focus:ring-primary">
                <SelectValue placeholder={t('defaultsGeneral.industryPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {INDUSTRIES.map((ind) => (
                  <SelectItem key={ind.value} value={ind.value}>{t(ind.labelKey)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      {/* ── Save ── */}
      <div className="flex justify-start pt-4">
        <Button
          onClick={handleSave}
          disabled={isSaving || !loaded || !permissionsLoaded || !canManage}
          className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold px-8 h-11"
        >
          {isSaving ? (
            <div className="flex items-center gap-2">
               <Loader2 className="h-4 w-4 animate-spin text-white" />
              {t('common.saving')}
            </div>
          ) : (
            t('common.saveChanges')
          )}
        </Button>
      </div>
    </div>
  );
}
