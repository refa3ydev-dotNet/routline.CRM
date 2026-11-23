"use client";

import React, { useEffect, useState } from 'react';
import { useEffectivePermissions } from '@/hooks/use-effective-permissions';
import { useAuth } from '@/hooks/use-auth';
import { toast } from 'sonner';
import { workspaceSettingsService } from '@/services/workspace-settings';
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider';
import type { SettingsKey } from '@/lib/settings-i18n';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SettingsPageHeader } from '@/components/settings/SettingsPageHeader';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import {
  Building2,
  Copy,
  Users,
  Camera,
  Upload,
} from 'lucide-react';

// The plan name comes from the API; a value this catalog does not know renders as stored.
const PLAN_KEYS: Record<string, SettingsKey> = {
  free: 'workspace.plan.free',
};

export default function WorkspaceSettingsPage() {
  const { activeWorkspace, renameActiveWorkspace } = useAuth();
  const { t, dir } = useSettingsLanguage();
  // The matrix decides, not the role: an admin without the grant sees no write tools, exactly as the
  // server refusing the request would. Reading the workspace stays open to every member.
  const { scopeOf, loaded: permissionsLoaded, error: permissionsError } = useEffectivePermissions();
  const canManageSettings = scopeOf('settings.workspace', 'manage') !== 'none';

  const [workspaceName, setWorkspaceName] = useState(activeWorkspace?.name || '');
  const [workspaceId, setWorkspaceId] = useState(activeWorkspace?.id || '');
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [plan, setPlan] = useState('free');
  const [memberCount, setMemberCount] = useState<number | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    let cancelled = false;
    workspaceSettingsService.get()
      .then((settings) => {
        if (cancelled) return;
        setWorkspaceName(settings.name);
        setWorkspaceId(settings.id);
        setCreatedAt(settings.created_at);
        setPlan(settings.plan);
        setMemberCount(settings.member_count);
        setLogoPreview(settings.logo_url);
      })
      .catch((err) => {
        if (!cancelled) toast.error(err instanceof Error ? err.message : t('workspace.loadFailed'));
      });
    return () => { cancelled = true };
  }, [t]);

  const onWorkspaceNameChange = (val: string) => {
    setWorkspaceName(val);
    setHasChanges(val !== activeWorkspace?.name);
  };

  const handleUpdateWorkspaceName = async () => {
    // The input is disabled for a reader, but the button and this handler must refuse as well: the
    // page must not send a write the server will reject after calling the field read-only.
    if (!permissionsLoaded || !canManageSettings) return;
    if (!workspaceName.trim()) return;
    setIsSaving(true);
    try {
      const updated = await workspaceSettingsService.update(workspaceName);
      setWorkspaceName(updated.name);
      renameActiveWorkspace(updated.name);
      setHasChanges(false);
      toast.success(t('workspace.updated'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('workspace.updateFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    // Same rule as the name field: the upload is gated by settings.workspace manage.
    if (!file || !permissionsLoaded || !canManageSettings) return;

    if (file.size > 2 * 1024 * 1024) {
      toast.error(t('workspace.logoTooLarge'));
      return;
    }

    try {
      const updated = await workspaceSettingsService.uploadLogo(file);
      setLogoPreview(updated.logo_url);
      toast.success(t('workspace.logoSaved'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('workspace.logoFailed'));
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success(t('workspace.copied'));
  };

  return (
    <>
      <div className="w-full">
      <SettingsPageHeader
        title={t('workspace.title')}
        subtitle={t('workspace.subtitle')}
        actions={
          <Badge variant="outline" className="bg-muted text-foreground border-border font-medium py-1 px-3">
            {t('workspace.planBadge')}
          </Badge>
        }
      />

      {/* Radix writes its own default direction on the root, so RTL has to be passed in explicitly. */}
      <Tabs defaultValue="general" dir={dir} className="w-full">
        <TabsList className="w-full justify-start h-auto p-0 bg-transparent border-b border-border rounded-none mb-6">
          {[
            { value: 'general', label: t('workspace.tab.general'), isDanger: false },
          ].map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              className={`
                px-6 py-3 text-sm font-semibold transition-all relative rounded-t-[4px] border-t-2 border-x border-transparent
                data-[state=active]:bg-muted/50 data-[state=active]:border-x-border data-[state=active]:shadow-none data-[state=active]:-mb-[1px]
                ${tab.isDanger
                  ? 'text-destructive/70 hover:text-destructive data-[state=active]:text-destructive data-[state=active]:border-t-destructive'
                  : 'text-muted-foreground hover:text-foreground data-[state=active]:text-foreground data-[state=active]:border-t-primary'
                }
              `}
            >
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* ── GENERAL TAB ── */}
        <TabsContent value="general" className="space-y-6">
          <Card className="border-border shadow-sm">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Building2 className="w-4 h-4 text-primary" />
                {t('workspace.infoTitle')}
              </CardTitle>
              <CardDescription className="text-sm text-muted-foreground">{t('workspace.infoDesc')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Logo Section */}
              <div className="flex items-center gap-6">
                <div className="relative group">
                  <Avatar className="w-20 h-20 border border-border">
                    <AvatarImage src={logoPreview || undefined} />
                    <AvatarFallback className="bg-muted/50">
                      <Building2 className="w-8 h-8 text-muted-foreground" />
                    </AvatarFallback>
                  </Avatar>
                  {permissionsLoaded && canManageSettings && (
                    <label className="absolute inset-0 flex items-center justify-center bg-black/40 text-primary-foreground rounded-full opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity">
                      <Camera className="w-6 h-6" />
                      <input
                        type="file"
                        className="hidden"
                        accept="image/*"
                        aria-label={t('workspace.logoFileLabel')}
                        onChange={handleLogoChange}
                      />
                    </label>
                  )}
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-foreground">{t('workspace.logoTitle')}</h4>
                  <p className="text-xs text-muted-foreground">
                    {t('workspace.logoHint')}
                  </p>
                  {permissionsLoaded && canManageSettings && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs gap-1.5 border-border text-foreground font-semibold hover:bg-accent"
                      onClick={() => (document.querySelector('input[type="file"]') as HTMLInputElement)?.click()}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {t('workspace.uploadNew')}
                    </Button>
                  )}
                </div>
              </div>

              <Separator />

              <div className="grid gap-4 max-w-xl">
                <div className="space-y-2">
                  <Label htmlFor="workspace-name" className="text-sm font-bold text-foreground">{t('workspace.name')}</Label>
                  <Input
                    id="workspace-name"
                    value={workspaceName}
                    onChange={(e) => onWorkspaceNameChange(e.target.value)}
                    disabled={!permissionsLoaded || !canManageSettings}
                    placeholder={t('workspace.namePlaceholder')}
                    className="border-border focus-visible:ring-primary"
                  />
                  {permissionsLoaded && !canManageSettings && (
                    <p className="text-xs text-muted-foreground">
                      {t('workspace.readOnly')}
                    </p>
                  )}
                  {permissionsError && (
                    <p className="text-xs text-muted-foreground">
                      {t('common.permissionsUnknown')}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="workspace-id" className="text-sm font-bold text-foreground">{t('workspace.id')}</Label>
                  <div className="flex gap-2">
                    <Input
                      id="workspace-id"
                      value={workspaceId}
                      readOnly
                      dir="ltr"
                      className="font-mono text-xs text-muted-foreground bg-muted/50 border-border"
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      className="shrink-0 border-border hover:bg-accent"
                      onClick={() => copyToClipboard(workspaceId)}
                      aria-label={t('workspace.copyId')}
                    >
                      <Copy className="w-4 h-4 text-muted-foreground" />
                    </Button>
                  </div>
                </div>
              </div>

              </CardContent>
            </Card>

          <Card className="border-border shadow-sm">
            <CardHeader className="pb-4">
              <CardTitle className="text-sm font-bold text-foreground">{t('workspace.detailsTitle')}</CardTitle>
              <CardDescription className="text-sm text-muted-foreground">{t('workspace.detailsDesc')}</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-border">
                <div className="flex justify-between items-center px-6 py-4">
                  <span className="text-sm text-muted-foreground font-bold">{t('workspace.createdDate')}</span>
                  <span className="text-sm text-foreground">
                    {createdAt
                      ? new Date(createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
                      : '—'}
                  </span>
                </div>
                <div className="flex justify-between items-center px-6 py-4">
                  <span className="text-sm text-muted-foreground font-bold">{t('workspace.plan')}</span>
                  <Badge variant="secondary" className="bg-primary/10 text-primary border-transparent font-semibold">
                    {PLAN_KEYS[plan] ? t(PLAN_KEYS[plan]) : plan.charAt(0).toUpperCase() + plan.slice(1)}
                  </Badge>
                </div>
                <div className="flex justify-between items-center px-6 py-4">
                  <span className="text-sm text-muted-foreground font-bold">{t('workspace.memberCount')}</span>
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-sm font-bold text-foreground">{memberCount ?? '—'}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

      </Tabs>

      {/* ── SAVE BUTTON ── */}
      <div className="flex justify-end gap-3 mt-6">
        {hasChanges && (
          <Button
            variant="outline"
            onClick={() => {
              setWorkspaceName(activeWorkspace?.name || '');
              setHasChanges(false);
            }}
            className="border-border text-foreground font-semibold"
          >
            {t('common.discard')}
          </Button>
        )}
        <Button
          onClick={handleUpdateWorkspaceName}
          disabled={isSaving || !permissionsLoaded || !canManageSettings}
          className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold"
        >
          {isSaving ? t('common.saving') : t('common.saveChanges')}
        </Button>
      </div>
    </div>
    </>
  );
}
