'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { ArrowRight, Compass, Home, Search } from 'lucide-react'
import Image from 'next/image'
import { useLandingLocale } from '@/components/landing/LandingShell'

const copy = {
	ar: {
		title: 'الصفحة غير موجودة',
		description: 'يبدو أن الرابط الذي تبحث عنه تغيّر أو لم يعد موجودًا. لا تقلق — عدنا بك إلى الطريق الصحيح.',
		backHome: 'العودة للرئيسية',
		search: 'ابحث في الموقع',
		suggestions: 'اقتراحات سريعة',
		links: [
			{ href: '/features', label: 'استعرض المميزات' },
			{ href: '/faq', label: 'الأسئلة الشائعة' },
			{ href: '/help', label: 'مركز المساعدة' },
			{ href: '/contact', label: 'تواصل معنا' },
		],
		or: 'أو',
		demo: 'احجز عرضًا توضيحيًا',
	},
	en: {
		title: 'Page not found',
		description: 'The page you are looking for may have moved or no longer exists. No worries — let’s get you back on track.',
		backHome: 'Back to Home',
		search: 'Search the site',
		suggestions: 'Quick suggestions',
		links: [
			{ href: '/features', label: 'Explore features' },
			{ href: '/faq', label: 'FAQ' },
			{ href: '/help', label: 'Help Center' },
			{ href: '/contact', label: 'Contact us' },
		],
		or: 'or',
		demo: 'Book a demo',
	},
} as const

export default function NotFound() {
	const { locale, toggleLocale } = useLandingLocale()
	const t = copy[locale]

	return (
		<div
			className="fixed inset-0 z-[200] overflow-y-auto bg-[#0a0a0f] text-white"
			dir={locale === 'ar' ? 'rtl' : 'ltr'}
		>
			<div className="min-h-full flex flex-col">
				<header className="border-b border-white/10">
					<div className="max-w-5xl mx-auto flex items-center justify-between h-16 px-4 sm:px-6">
						<Link href="/" className="flex items-center gap-2" aria-label="Home">
							<Image
								src="/logo-vector-white-2.png"
								alt="Rootline CRM"
								width={96}
								height={96}
								className="h-10 w-auto"
							/>
							<span
								className="text-lg font-bold text-white"
								style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
							>
								Rootline CRM
							</span>
						</Link>
						<div className="flex items-center gap-3">
							<button
								onClick={toggleLocale}
								aria-label="Toggle language"
								className="px-3 py-1.5 text-sm text-white/60 hover:text-white border border-white/15 rounded-lg hover:border-white/30 transition-colors"
							>
								{locale === 'ar' ? 'EN' : 'عربي'}
							</button>
							<Link
								href="/"
								className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[#f5a623] text-black rounded-xl hover:bg-[#e0931a] transition-colors"
							>
								<Home className="w-4 h-4" />
								{t.backHome}
							</Link>
						</div>
					</div>
				</header>

				<main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-16 relative overflow-hidden">
					<div className="absolute inset-0 bg-gradient-to-br from-[#191970] via-[#151560] to-[#0a0a38] opacity-70" />
					<div className="absolute inset-0 bg-gradient-to-b from-[#f5a623]/[0.04] to-transparent" />

					<motion.div
						initial={{ opacity: 0, y: 30 }}
						animate={{ opacity: 1, y: 0 }}
						transition={{ duration: 0.6 }}
						className="relative z-10 w-full max-w-3xl text-center"
					>
						<div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[#f5a623]/30 bg-[#f5a623]/[0.05] text-xs text-[#f5a623] mb-8">
							<Search className="w-3.5 h-3.5" />
							404 — {t.search}
						</div>

						<h1
							className="text-7xl md:text-9xl font-bold text-[#f5a623] leading-none mb-4"
							style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
						>
							404
						</h1>

						<h2
							className="text-2xl md:text-4xl font-bold text-white mb-4"
							style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
						>
							{t.title}
						</h2>

						<p className="text-sm md:text-base text-white/40 max-w-xl mx-auto leading-relaxed mb-10">
							{t.description}
						</p>

						<div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
							<Link
								href="/"
								className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#f5a623] text-black text-sm font-semibold rounded-xl hover:bg-[#e0931a] hover:shadow-[0_0_30px_rgba(245,166,35,0.3)] transition-all duration-300"
							>
								<Home className="w-4 h-4" />
								{t.backHome}
							</Link>
							<Link
								href="/demo"
								className="inline-flex items-center gap-2 px-7 py-3.5 border border-white/20 text-white text-sm font-semibold rounded-xl hover:bg-white/5 hover:border-white/40 transition-all duration-300"
							>
								<Compass className="w-4 h-4" />
								{t.demo}
							</Link>
						</div>

						<div>
							<p className="text-xs uppercase tracking-[0.2em] text-white/30 mb-4">{t.suggestions}</p>
							<div className="flex flex-wrap items-center justify-center gap-3">
								{t.links.map((link) => (
									<Link
										key={link.href}
										href={link.href}
										className="group inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.03] text-sm text-white/60 hover:text-white hover:border-[#f5a623]/40 hover:bg-[#f5a623]/[0.05] transition-all duration-300"
									>
										{link.label}
										<ArrowRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 rtl:rotate-180 rtl:group-hover:-translate-x-0" />
									</Link>
								))}
							</div>
						</div>
					</motion.div>
				</main>

				<footer className="border-t border-white/10 py-6">
					<div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/30">
						<span>© 2026 Rootline CRM</span>
						<div className="flex items-center gap-5">
							<Link href="/features" className="hover:text-white/60 transition-colors">
								{t.links[0].label}
							</Link>
							<Link href="/help" className="hover:text-white/60 transition-colors">
								{t.links[2].label}
							</Link>
							<Link href="/contact" className="hover:text-white/60 transition-colors">
								{t.links[3].label}
							</Link>
						</div>
					</div>
				</footer>
			</div>
		</div>
	)
}
