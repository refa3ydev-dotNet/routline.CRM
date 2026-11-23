"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  User, 
  Bell, 
  Building2, 
  Settings2, 
  History, 
  Users2, 
  Shield,
  Search,
  Database,
  Box,
  ChevronDown,
  RotateCcw,
  Palette,
  Menu,
  X,
} from 'lucide-react';
import { normalizeSettingsSearch, settingsSearchTerms, type SettingsKey } from '@/lib/settings-i18n';
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider';
import { useEffectivePermissions } from '@/hooks/use-effective-permissions';
import { settingsPageAccess } from '@/lib/settings-access';
import { Sheet, SheetContent, SheetTitle, SheetDescription, SheetTrigger, VisuallyHidden } from '@/components/ui/sheet';

export function SettingsSidebar() {
  const pathname = usePathname();
  const { t, dir } = useSettingsLanguage();
  const { loaded: permissionsLoaded, scopeOf } = useEffectivePermissions();
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const toggleSection = (key: string) => {
    setOpenSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)');
    const closeOnDesktop = () => {
      if (desktop.matches) setMobileOpen(false);
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  // Section titles and searchable option labels share the existing translation catalog.
  const navGroups: { title: SettingsKey; items: { label: SettingsKey; href: string; icon: typeof User }[] }[] = [
    {
      title: 'sidebar.group.preferences',
      items: [
        { label: 'sidebar.general', href: "/settings/general", icon: User },
        { label: 'sidebar.security', href: "/settings/personal-security", icon: Shield },
        { label: 'sidebar.notifications', href: "/settings/notifications", icon: Bell },
        { label: 'sidebar.appearance', href: "/settings/appearance", icon: Palette },
      ]
    },
    {
      title: 'sidebar.group.account',
      items: [
        { label: 'sidebar.workspace', href: "/settings/workspace", icon: Building2 },
        { label: 'sidebar.accountDefaults', href: "/settings/account-defaults", icon: Settings2 },
        { label: 'sidebar.auditLog', href: "/settings/audit-log", icon: History },
        { label: 'sidebar.usersTeams', href: "/settings/users-teams", icon: Users2 },
      ]
    },
    {
      title: 'sidebar.group.data',
      items: [
        { label: 'sidebar.properties', href: "/settings/properties", icon: Database },
        { label: 'sidebar.objects', href: "/settings/objects", icon: Box },
        { label: 'sidebar.backupRestore', href: "/settings/backup-restore", icon: RotateCcw },
      ]
    }
  ];

  const query = normalizeSettingsSearch(searchQuery);
  const filteredGroups = navGroups
    .map(group => ({
      ...group,
      items: group.items.filter(item =>
        (settingsPageAccess(item.href, scopeOf) === null ||
          (permissionsLoaded && settingsPageAccess(item.href, scopeOf))) &&
        normalizeSettingsSearch(`${settingsSearchTerms(item.label)} ${settingsSearchTerms(group.title)}`).includes(query)
      ),
    }))
    .filter(group => group.items.length > 0);

  const renderItem = (item: any, depth = 0) => {
    const hasChildren = item.children && item.children.length > 0;
    const isActive = !hasChildren && pathname.startsWith(item.href);
    const isSectionOpen = openSections[item.label] ?? item.children?.some((c: any) => pathname.startsWith(c.href));
    const Icon = item.icon;

    if (hasChildren) {
      return (
        <div key={item.label}>
          <button
            onClick={() => toggleSection(item.label)}
            className={`w-full flex items-center gap-3 py-2 px-3 rounded-md text-[13px] transition-all group text-start ${
              isSectionOpen
                ? 'text-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground'
            }`}
          >
            {Icon && <Icon className={`w-4 h-4 transition-colors ${isSectionOpen ? 'text-primary' : 'text-muted-foreground/60 group-hover:text-muted-foreground'}`} />}
            <span className="flex-1">{t(item.label)}</span>
            {item.badge && (
              <span className="ms-1 px-1.5 py-0.5 text-[10px] rounded-full bg-status-purple text-primary-foreground font-medium">
                {item.badge}
              </span>
            )}
            {/* Collapsed sections point inward: right in LTR, left in RTL. */}
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isSectionOpen ? 'rotate-0' : '-rotate-90 rtl:rotate-90'}`} />
          </button>
          {isSectionOpen && (
            <div className="ms-4 space-y-0.5">
              {item.children.map((child: any) => renderItem(child, depth + 1))}
            </div>
          )}
        </div>
      );
    }

    return (
      <Link
        key={item.href}
        href={item.href}
        className={`flex items-center gap-3 py-2 px-3 rounded-md text-[13px] transition-all group ${depth > 0 ? 'text-[12px]' : ''} ${
          isActive
            ? 'bg-primary/10 text-primary font-semibold'
            : 'text-muted-foreground hover:bg-accent hover:text-foreground'
        }`}
      >
        {Icon && depth === 0 && <Icon className={`w-4 h-4 transition-colors ${isActive ? 'text-primary' : 'text-muted-foreground/60 group-hover:text-muted-foreground'}`} />}
        <span>{t(item.label)}</span>
        {item.badge && (
          <span className="ms-1 px-1.5 py-0.5 text-[10px] rounded-full bg-status-purple text-primary-foreground font-medium">
            {item.badge}
          </span>
        )}
      </Link>
    );
  };

  const sidebarContent = (
    <div className="flex-none w-[260px] h-full bg-background border-e border-border shadow-[var(--shadow-sidebar)] overflow-y-auto crm-scrollbar">
      <div className="p-5 bg-background sticky top-0 z-10">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-foreground">{t('sidebar.title')}</h2>
          <button
            onClick={() => setMobileOpen(false)}
            className="md:hidden p-1 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
            aria-label={t('sidebar.close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="relative">
          <Search className="absolute start-3 top-2.5 w-4 h-4 text-muted-foreground/60" />
          <input
            type="text"
            role="searchbox"
            aria-label={t('sidebar.searchLabel')}
            placeholder={t('sidebar.searchPlaceholder')}
            value={searchQuery}
            onChange={event => setSearchQuery(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Escape') {
                event.stopPropagation();
                setSearchQuery('');
              }
            }}
            className="w-full ps-9 pe-9 py-2 bg-muted/50 border border-border rounded-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary text-[13px] placeholder:text-muted-foreground transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label={t('sidebar.clearSearch')}
              onClick={() => setSearchQuery('')}
              className="absolute end-2 top-2 p-0.5 rounded hover:bg-accent text-muted-foreground"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <nav aria-label={t('sidebar.navLabel')} className="pb-8">
        {filteredGroups.map(group => (
          <div key={group.title} className="mb-6">
            <div className="px-5 py-2 font-bold text-foreground text-[11px] uppercase tracking-wider opacity-60">
              {t(group.title)}
            </div>
            <div className="space-y-0.5 px-2">
              {group.items.map((item) => renderItem(item))}
            </div>
          </div>
        ))}
        {filteredGroups.length === 0 && (
          <p role="status" className="px-5 py-2 text-[13px] text-muted-foreground">
            {t('sidebar.empty')}
          </p>
        )}
      </nav>
    </div>
  );

  return (
    <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
      {/* Mobile toggle button */}
      <SheetTrigger asChild>
      <button
        className="md:hidden fixed bottom-4 start-4 z-50 p-3 rounded-full bg-primary text-primary-foreground shadow-lg hover:bg-primary/90 transition-colors"
        aria-label={t('sidebar.open')}
      >
        <Menu className="w-5 h-5" />
      </button>
      </SheetTrigger>

      {/* Desktop sidebar */}
      <div className="hidden md:block">
        {sidebarContent}
      </div>

      {/* The shared sheet keeps the mobile menu above the app header and manages focus. */}
      <SheetContent
        dir={dir}
        side={dir === 'rtl' ? 'right' : 'left'}
        showCloseButton={false}
        overlayClassName="md:hidden"
        className="md:hidden w-[260px]! max-w-[calc(100%-2rem)]! p-0 gap-0"
        onEscapeKeyDown={(event) => {
          if (searchQuery) {
            event.preventDefault();
            setSearchQuery('');
          }
        }}
      >
        <VisuallyHidden>
          <SheetTitle>{t('sidebar.title')}</SheetTitle>
          <SheetDescription>{t('sidebar.navLabel')}</SheetDescription>
        </VisuallyHidden>
        {sidebarContent}
      </SheetContent>
    </Sheet>
  );
}
