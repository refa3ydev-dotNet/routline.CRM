'use client'

import { useSyncExternalStore, type ReactNode } from 'react'
import { Header } from '@/components/ui/header-3'
import Footer4Col from './footer-column'

export type Locale = 'ar' | 'en'

const LOCALE_KEY = 'landing-locale'
let sessionLocale: Locale | null = null
const listeners = new Set<() => void>()

function readStoredLocale(): Locale {
	if (sessionLocale) return sessionLocale
	try {
		const saved = window.localStorage.getItem(LOCALE_KEY)
		if (saved === 'ar' || saved === 'en') return saved
	} catch {
		// Explicit choices still work in this tab when browser storage is blocked.
	}
	const preferred = navigator.languages?.[0] || navigator.language || 'en'
	return preferred.toLowerCase().split('-')[0] === 'ar' ? 'ar' : 'en'
}

function subscribe(callback: () => void) {
	listeners.add(callback)
	const onStorage = (event: StorageEvent) => {
		if (event.key === LOCALE_KEY || event.key === null) { sessionLocale = null; callback() }
	}
	window.addEventListener('storage', onStorage)
	return () => {
		listeners.delete(callback)
		window.removeEventListener('storage', onStorage)
	}
}

function getSnapshot() {
	return readStoredLocale()
}

function getServerSnapshot(): Locale {
	return 'ar'
}

export function setLandingLocale(next: Locale) {
	sessionLocale = next
	try {
		window.localStorage.setItem(LOCALE_KEY, next)
	} catch {
		/* storage unavailable */
	}
	listeners.forEach((listener) => listener())
}

export function useLandingLocale() {
	const locale = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
	const toggleLocale = () => setLandingLocale(locale === 'ar' ? 'en' : 'ar')
	return { locale, toggleLocale }
}

interface LandingShellProps {
	children: (locale: Locale) => ReactNode
}

export function LandingShell({ children }: LandingShellProps) {
	const { locale, toggleLocale } = useLandingLocale()

	return (
		<div lang={locale} className="min-h-screen bg-[#0a0a0f] text-white" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
			<Header locale={locale} onToggleLocale={toggleLocale} />
			{children(locale)}
			<Footer4Col locale={locale} />
		</div>
	)
}
