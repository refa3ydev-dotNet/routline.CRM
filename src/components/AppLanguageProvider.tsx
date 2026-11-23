"use client";

import { usePathname } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { SettingsLanguageProvider } from '@/components/settings/SettingsLanguageProvider';

// Public pages have their own visitor preference; never load a profile to choose their language.
const publicPage = /^\/(?:$|about|contact|features|demo|faq|customers|testimonials|blog|help|privacy|terms|careers|security|login|register|sign-in|sign-up|forgot-password|reset-password|auth-callback|create-workspace)(?:\/|$)/;

export function AppLanguageProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user } = useAuth();
  return (
    <SettingsLanguageProvider key={user?.id ?? 'anonymous'} enabled={!publicPage.test(pathname)} scoped={false}>
      {children}
    </SettingsLanguageProvider>
  );
}
