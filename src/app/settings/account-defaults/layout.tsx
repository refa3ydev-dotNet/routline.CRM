"use client";

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider';
import type { SettingsKey } from '@/lib/settings-i18n';
import { useEffectivePermissions } from '@/hooks/use-effective-permissions';

const tabs: { name: SettingsKey; href: string }[] = [
  { name: 'defaults.tab.general',       href: '/settings/account-defaults/general' },
  { name: 'defaults.tab.userDefaults',  href: '/settings/account-defaults/user-defaults' },
  { name: 'defaults.tab.currency',      href: '/settings/account-defaults/currency' },
];

export default function AccountDefaultsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { t } = useSettingsLanguage();
  const { loaded, error, scopeOf } = useEffectivePermissions();

  // Do not mount a tab (or fetch its defaults) before management access is established.
  if (error) return <p role="alert" className="p-8">{t('common.permissionsUnknown')}</p>;
  if (!loaded) return <p role="status" className="p-8">{t('props.permissionsLoading')}</p>;
  if (scopeOf('settings.account-defaults', 'manage') === 'none') {
    return <p role="alert" className="p-8">{t('defaults.accessDenied')}</p>;
  }

  return (
    <div className="bg-muted/50 min-h-screen">
      {/* ── Page Header ── */}
      <div className="bg-background border-b border-border">
        <div className="max-w-[1100px] mx-auto px-8 pt-8">
          {/* Breadcrumbs */}
          <div className="flex items-center gap-2 text-[13px] text-muted-foreground mb-4">
            <Link href="/settings" className="hover:text-primary transition-colors">{t('sidebar.title')}</Link>
            <ChevronRight className="h-3 w-3 rtl:rotate-180" />
            <span className="text-foreground font-medium">{t('defaults.breadcrumb')}</span>
          </div>

          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-2xl font-bold text-foreground">{t('defaults.title')}</h1>
              <p className="text-[14px] text-muted-foreground mt-1">{t('defaults.subtitle')}</p>
            </div>
          </div>

          {/* Tab Strip - Refined Rootline Style */}
          <div className="flex gap-1">
            {tabs.map((tab) => {
              const isActive = pathname === tab.href;
              return (
                <Link
                  key={tab.name}
                  href={tab.href}
                  className={`px-6 py-3 text-[13px] font-semibold transition-all relative rounded-t-[4px] border-t-2 ${
                    isActive
                      ? 'text-foreground bg-muted/50 border-t-primary border-x border-border -mb-[1px] z-10'
                      : 'text-muted-foreground hover:text-foreground hover:bg-accent border-t-transparent border-x border-border'
                  }`}
                >
                  {t(tab.name)}
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Content Area ── */}
      <div className="max-w-[1100px] mx-auto px-8 py-10">
        {children}
      </div>
    </div>
  );
}

