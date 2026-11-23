"use client";

import React from 'react';
import { SecondarySidebarLayout } from '@/components/layout/SecondarySidebarLayout';
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider';
import { SettingsSidebar } from '@/components/settings/SettingsSidebar';
import { redirect, usePathname } from 'next/navigation';
import { useEffectivePermissions } from '@/hooks/use-effective-permissions';
import { settingsPageAccess } from '@/lib/settings-access';

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { language, dir, t } = useSettingsLanguage();
  const pathname = usePathname();
  const { loaded, error, scopeOf } = useEffectivePermissions();
  const allowed = settingsPageAccess(pathname, scopeOf);
  if (loaded && !error && allowed === false) redirect('/settings/general');
  // Do not mount restricted pages or start their data requests until the server confirms access.
  const content = allowed === null ? children
    : error ? <p role="alert" className="p-8">{t('common.permissionsUnknown')}</p>
    : !loaded ? <p role="status" className="p-8">{t('props.permissionsLoading')}</p>
    : children;
  return (
    <div lang={language} dir={dir} className="h-full">
      <SecondarySidebarLayout sidebar={<SettingsSidebar />}>
        {content}
      </SecondarySidebarLayout>
    </div>
  );
}
