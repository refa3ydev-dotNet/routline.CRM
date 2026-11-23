"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { personalProfileService } from '@/services/personal-profile';
import {
  settingsDirection,
  settingsText,
  type SettingsDir,
  type SettingsKey,
} from '@/lib/settings-i18n';

type SettingsLanguageStatus = 'loading' | 'ready' | 'error';

interface SettingsLanguageValue {
  /** The user's saved language. Kept verbatim even when this section has no catalog for it. */
  language: string;
  dir: SettingsDir;
  status: SettingsLanguageStatus;
  error: string | null;
  /** Resolves a key for the current language, falling back to English. */
  t: (key: SettingsKey) => string;
  /** Applies a language the server already confirmed. Never call it before a successful save. */
  applyLanguage: (language: string) => void;
  retry: () => void;
}

// A default value instead of a throwing hook keeps these components renderable on their own.
const SettingsLanguageContext = createContext<SettingsLanguageValue>({
  language: 'en',
  dir: 'ltr',
  status: 'ready',
  error: null,
  t: (key) => settingsText('en', key),
  applyLanguage: () => {},
  retry: () => {},
});

export function SettingsLanguageProvider({ children, enabled = true, scoped = true }: { children: React.ReactNode; enabled?: boolean; scoped?: boolean }) {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id ?? null;
  // Null means no confirmed preference yet: every render until the profile read answers uses
  // English, which is also what the API reports for a user with no stored profile.
  const [confirmed, setConfirmed] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const request = useRef(0);

  useEffect(() => {
    // Nothing can be read before the identity is known, and an anonymous visitor has no preference.
    if (!enabled || authLoading || !userId) return;
    const ticket = ++request.current;
    // Cleanup flips a local flag instead of the ref: a response that arrives after a user switch
    // or unmount is ignored, and the effect has no ref to read while tearing down.
    let active = true;
    const load = async () => {
      try {
        const profile = await personalProfileService.get();
        if (!active || ticket !== request.current) return;
        setConfirmed(profile.language || 'en');
        setError(null);
      } catch (err) {
        if (!active || ticket !== request.current) return;
        // The saved language is unknown, so the section stays in English rather than guessing one.
        setConfirmed('en');
        setError(err instanceof Error ? err.message : settingsText('en', 'language.loadFailed'));
      }
    };
    void load();
    return () => { active = false; };
  }, [userId, authLoading, attempt, enabled]);

  const retry = useCallback(() => {
    setConfirmed(null);
    setError(null);
    setAttempt((value) => value + 1);
  }, []);

  const applyLanguage = useCallback((next: string) => {
    request.current++;
    setConfirmed(next || 'en');
    setError(null);
  }, []);

  const language = enabled && userId ? confirmed ?? 'en' : 'en';
  const status: SettingsLanguageStatus = !enabled || !userId
    ? authLoading ? 'loading' : 'ready'
    : error ? 'error' : confirmed === null ? 'loading' : 'ready';

  // Stable until the language itself changes, so pages can list `t` in an effect's dependencies
  // without a load/status transition making that effect run again.
  const t = useCallback((key: SettingsKey) => settingsText(language, key), [language]);

  const value = useMemo<SettingsLanguageValue>(() => ({
    language,
    dir: settingsDirection(language),
    status,
    error,
    t,
    applyLanguage,
    retry,
  }), [language, status, error, t, applyLanguage, retry]);

  return (
    <SettingsLanguageContext.Provider value={value}>
      {scoped ? <div lang={language} dir={value.dir} className="h-full">{children}</div> : children}
    </SettingsLanguageContext.Provider>
  );
}

export function useSettingsLanguage() {
  return useContext(SettingsLanguageContext);
}
