"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { personalProfileService, type PersonalProfile } from '@/services/personal-profile';
import { useAuth } from '@/hooks/use-auth';
import {
  ExternalLink,
  Camera,
  User,
  Globe,
} from 'lucide-react';
import { SettingsPageHeader } from '@/components/settings/SettingsPageHeader';
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider';
import { settingsFill, settingsText, type SettingsKey } from '@/lib/settings-i18n';
import { APP_NAME } from '@/lib/app-config';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';

export default function ProfileSettingsPage() {
  const { user: authUser, loading: authLoading, syncUserProfile } = useAuth();
  const { t, dir, applyLanguage, retry: retryLanguage } = useSettingsLanguage();
  const router = useRouter();
  const [firstName, setFirstName] = useState(authUser?.firstName || '');
  const [lastName, setLastName] = useState(authUser?.lastName || '');
  const [phone, setPhone] = useState('');
  const [language, setLanguage] = useState('en');
  const [format, setFormat] = useState('us');
  const [phoneCountry, setPhoneCountry] = useState('us');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  // A known failure renders its translated message; a server message we have no key for is shown
  // verbatim rather than replaced by a vaguer one.
  const [loadError, setLoadError] = useState<{ key: SettingsKey } | { message: string } | null>(null);
  const [retry, setRetry] = useState(0);
  const imageInput = useRef<HTMLInputElement>(null);

  const syncProfile = useCallback((profile: PersonalProfile) => {
    syncUserProfile({ id: profile.id, firstName: profile.first_name,
      lastName: profile.last_name, avatarUrl: profile.avatar_url });
  }, [syncUserProfile]);

  const applyProfile = useCallback((profile: PersonalProfile) => {
    setFirstName(profile.first_name);
    setLastName(profile.last_name);
    setPhone(profile.phone_number || '');
    setLanguage(profile.language);
    setFormat(profile.date_format);
    setPhoneCountry(profile.phone_country);
    setAvatarUrl(profile.avatar_url);
  }, []);

  useEffect(() => {
    if (!authLoading && !authUser?.id) { router.replace('/login'); return; }
    if (!authUser?.id) return;
    let active = true;
    const loadSettings = async () => {
      setLoading(true);
      setLoaded(false);
      setLoadError(null);
      try {
        const profile = await personalProfileService.get();
        if (!active) return;
        applyProfile(profile);
        syncProfile(profile);
        setLoaded(true);
      } catch (err) {
        if (active) setLoadError(err instanceof Error ? { message: err.message } : { key: 'profile.loadFailed' });
      } finally {
        if (active) setLoading(false);
      }
    };
    loadSettings();
    return () => { active = false; };
  }, [authUser?.id, authLoading, retry, router, applyProfile, syncProfile]);

  const handleSave = async () => {
    if (!authUser || !loaded || saving || uploading) return;
    setSaving(true);
    try {
      const profile = await personalProfileService.update({
        first_name: firstName,
        last_name: lastName,
        phone_number: phone || null,
        language,
        date_format: format,
        phone_country: phoneCountry,
      });
      applyProfile(profile);
      syncProfile(profile);
      // The section only changes language once the server confirmed the new value, and the
      // confirmation is read in that same language so the toast matches the screen it now shows.
      applyLanguage(profile.language);
      toast.success(settingsText(profile.language, 'profile.saved'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('profile.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handleAvatar = async (file: File) => {
    if (!loaded || saving || uploading) return;
    if (!['image/jpeg', 'image/gif', 'image/png'].includes(file.type) || file.size === 0 || file.size > 2 * 1024 * 1024) {
      toast.error(t('profile.photoInvalid'));
      return;
    }
    setUploading(true);
    try {
      const profile = await personalProfileService.uploadAvatar(file);
      setAvatarUrl(profile.avatar_url);
      syncProfile(profile);
      toast.success(t('profile.photoSaved'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('profile.photoFailed'));
    } finally { setUploading(false); }
  };

  const initials = [firstName, lastName]
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
  const locale = ({ us: 'en-US', gb: 'en-GB', de: 'de-DE', fr: 'fr-FR' } as Record<string, string>)[format] || 'en-US';
  const exampleDate = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' })
    .format(new Date('2026-04-21T11:24:00Z'));
  const exampleNumber = new Intl.NumberFormat(locale).format(1234.56);

  return (
    <form className="w-full space-y-6" aria-busy={loading || saving || uploading}
      onSubmit={(event) => { event.preventDefault(); void handleSave(); }}>
      <SettingsPageHeader
        title={t('profile.title')}
        subtitle={t('profile.subtitle')}
      />

      {loading && <p role="status">{t('profile.loading')}</p>}
      {loadError && <div role="alert" className="flex items-center gap-3 text-destructive">
        <p>{'key' in loadError ? t(loadError.key) : loadError.message}</p>
        <Button type="button" variant="outline"
          onClick={() => { retryLanguage(); setRetry(value => value + 1); }}>
          {t('common.retry')}
        </Button>
      </div>}
      <fieldset disabled={loading || saving || uploading || !loaded} className="space-y-10 min-w-0">
        {/* ── GLOBAL SECTION ── */}
        <section>
          <div className="flex items-center gap-2 mb-1">
            <Globe className="w-4 h-4 text-foreground" />
            <h2 className="text-lg font-bold text-foreground">{t('profile.globalSettings')}</h2>
          </div>
          <p className="text-sm text-muted-foreground mb-6">
            {settingsFill(t('profile.globalHint'), { app: APP_NAME })}
          </p>

          <Card className="border-border shadow-sm">
            <CardHeader className="pb-6 border-b border-border">
              <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                <User className="w-4 h-4 text-primary" />
                {t('profile.cardTitle')}
              </CardTitle>
              <CardDescription className="text-sm">{t('profile.cardDescription')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-8 pt-6">
              <div className="space-y-3">
                <Label className="text-sm font-bold text-foreground">{t('profile.profileImage')}</Label>
                <div className="flex items-center gap-6">
                  <input ref={imageInput} type="file" accept="image/jpeg,image/gif,image/png" className="hidden"
                    aria-label={t('profile.avatarFileLabel')} onChange={(event) => {
                      const file = event.currentTarget.files?.[0];
                      event.currentTarget.value = '';
                      if (file) void handleAvatar(file);
                    }} />
                  <button type="button" className="relative group rounded-full" aria-label={t('profile.uploadPhotoLabel')}
                    onClick={() => imageInput.current?.click()}>
                    <Avatar className="w-24 h-24 ring-2 ring-border ring-offset-4 ring-background shadow-sm">
                      <AvatarImage src={avatarUrl || undefined} alt={t('profile.photoAlt')} />
                      <AvatarFallback className="bg-primary/10 text-primary text-2xl font-bold">
                        {initials || <User className="w-8 h-8" aria-hidden="true" />}
                      </AvatarFallback>
                    </Avatar>
                    <div className="absolute inset-0 flex items-center justify-center bg-foreground/40 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                      <Camera className="w-6 h-6 text-primary-foreground" />
                    </div>
                  </button>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-foreground">{t('profile.publicAvatar')}</p>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {uploading ? t('profile.uploading') : t('profile.uploadHint')}
                      <br />
                      {t('profile.uploadRules')}
                    </p>
                  </div>
                </div>
              </div>

              <Separator className="bg-border" />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-2xl">
                <div className="space-y-2">
                  <Label htmlFor="first-name" className="text-sm font-bold text-foreground">{t('profile.firstName')}</Label>
                  <Input
                    id="first-name"
                    required
                    maxLength={100}
                    autoComplete="given-name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder={t('profile.firstNamePlaceholder')}
                    className="border-border focus-visible:ring-primary"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="last-name" className="text-sm font-bold text-foreground">{t('profile.lastName')}</Label>
                  <Input
                    id="last-name"
                    maxLength={100}
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder={t('profile.lastNamePlaceholder')}
                    className="border-border focus-visible:ring-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-2xl">
                <div className="space-y-2">
                  <Label className="text-sm font-bold text-foreground">{t('profile.language')}</Label>
                  <Select dir={dir} value={language} onValueChange={setLanguage} disabled={loading || saving || uploading || !loaded}>
                    <SelectTrigger aria-label={t('profile.language')} className="border-border focus:ring-primary">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {/* Language names stay in their own language: a picker is read by people who
                          cannot yet read the interface language it is offering. */}
                      <SelectItem value="en">English (US)</SelectItem>
                      <SelectItem value="ar">العربية (Arabic)</SelectItem>
                      <SelectItem value="es">Español</SelectItem>
                      <SelectItem value="fr">Français</SelectItem>
                      <SelectItem value="de">Deutsch</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-bold text-foreground">{t('profile.dateFormat')}</Label>
                  <p className="text-xs text-muted-foreground mb-1">
                    {settingsFill(t('profile.formatExample'), { date: exampleDate, number: exampleNumber })}
                  </p>
                  <Select dir={dir} value={format} onValueChange={setFormat} disabled={loading || saving || uploading || !loaded}>
                    <SelectTrigger aria-label={t('profile.dateFormatLabel')} className="border-border focus:ring-primary">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="us">{t('profile.format.us')}</SelectItem>
                      <SelectItem value="gb">{t('profile.format.gb')}</SelectItem>
                      <SelectItem value="de">{t('profile.format.de')}</SelectItem>
                      <SelectItem value="fr">{t('profile.format.fr')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2 max-w-md">
                <Label htmlFor="phone" className="text-sm font-bold text-foreground">{t('profile.phone')}</Label>
                <p className="text-xs text-muted-foreground mb-1">
                  {t('profile.phoneHint')}{' '}
                  <a href="#" className="text-primary hover:underline inline-flex items-center gap-0.5 font-semibold">
                    {t('profile.privacyPolicy')} <ExternalLink className="w-3 h-3" />
                  </a>
                </p>
                <div className="flex gap-2">
                  <Select dir={dir} value={phoneCountry} onValueChange={setPhoneCountry} disabled={loading || saving || uploading || !loaded}>
                    <SelectTrigger aria-label={t('profile.phoneCountryLabel')} className="w-28 border-border focus:ring-primary">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="us">🇺🇸 +1</SelectItem>
                      <SelectItem value="gb">🇬🇧 +44</SelectItem>
                      <SelectItem value="de">🇩🇪 +49</SelectItem>
                      <SelectItem value="fr">🇫🇷 +33</SelectItem>
                    </SelectContent>
                  </Select>
                  {/* A phone number is read left to right even in an RTL section, so the leading +
                      sign and grouped digits keep their order. */}
                  <Input
                    id="phone"
                    type="tel"
                    dir="ltr"
                    maxLength={50}
                    autoComplete="tel-national"
                    placeholder={t('profile.phonePlaceholder')}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="flex-1 border-border focus-visible:ring-primary"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </section>



        {/* ── SAVE BUTTON ── */}
        <div className="flex justify-end">
          <Button type="submit" disabled={loading || saving || uploading || !loaded}
            className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold">
            {saving ? t('profile.saving') : t('profile.save')}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
