"use client";

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider';
import type { SettingsKey } from '@/lib/settings-i18n';

export default function NotificationsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { t } = useSettingsLanguage();

  const tabs: { name: SettingsKey; href: string }[] = [
    { name: 'notifications.tab.emailDesktop', href: '/settings/notifications' },
    { name: 'notifications.tab.otherApps', href: '/settings/notifications/other-apps' },
    { name: 'notifications.tab.mobileApp', href: '/settings/notifications/mobile-app' },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="px-8 pt-8 pb-6 border-b border-border">
        <h1 className="text-2xl font-bold text-foreground mb-6">{t('notifications.title')}</h1>
        
        {/* Navigation Tabs */}
        <div className="flex border border-border rounded-xs w-fit overflow-hidden bg-muted/50">
          {tabs.map((tab) => {
            const isActive = pathname === tab.href;
            return (
              <Link
                key={tab.name}
                href={tab.href}
                  className={`px-6 py-2 text-sm font-bold transition-colors border-e border-border last:border-e-0 ${
                  isActive 
                    ? 'bg-background text-foreground' 
                    : 'text-muted-foreground hover:bg-muted'
                }`}
              >
                {t(tab.name)}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Content Area */}
      <div className="px-8 py-8 max-w-[1200px]">
        {children}
      </div>
    </div>
  );
}
