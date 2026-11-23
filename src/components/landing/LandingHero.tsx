'use client'

import { motion } from 'framer-motion'
import Link from 'next/link'
import type { Locale } from './LandingShell'

interface LandingHeroProps {
	locale: Locale
	label: string
	title: string
	subtitle?: string
}

export function LandingHero({ locale, label, title, subtitle }: LandingHeroProps) {
	return (
		<section className="relative pt-32 pb-16 md:pb-20 overflow-hidden bg-gradient-to-br from-[#191970] via-[#151560] to-[#0a0a38]">
			<div className="absolute inset-0 bg-gradient-to-b from-[#f5a623]/[0.03] to-transparent" />
			<div className="relative z-10 max-w-6xl mx-auto px-6">
				<motion.div
					initial={{ opacity: 0, y: 30 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ duration: 0.7 }}
				>
					<div className="flex items-center gap-2 text-xs text-white/30 mb-4">
						<Link href="/" className="hover:text-white/60 transition-colors">
							{locale === 'ar' ? 'الرئيسية' : 'Home'}
						</Link>
						<span>/</span>
						<span className="text-white/60">{label}</span>
					</div>
					<h1
						className="text-3xl md:text-4xl lg:text-5xl font-bold text-white leading-tight mb-4"
						style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
					>
						{title}
					</h1>
					{subtitle && (
						<p className="text-base md:text-lg text-white/40 max-w-2xl leading-relaxed">
							{subtitle}
						</p>
					)}
				</motion.div>
			</div>
		</section>
	)
}
