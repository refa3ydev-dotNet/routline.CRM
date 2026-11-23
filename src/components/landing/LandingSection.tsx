'use client'

import type { ReactNode } from 'react'
import { motion } from 'framer-motion'

type Tone = 'light' | 'navy' | 'dark'

interface LandingSectionProps {
	tone?: Tone
	id?: string
	className?: string
	children: ReactNode
}

const tones: Record<Tone, string> = {
	light: 'bg-white text-[#12123a]',
	navy: 'bg-gradient-to-br from-[#191970] via-[#151560] to-[#0a0a38] text-white',
	dark: 'bg-[#0a0a0f] text-white',
}

const dividers: Record<Tone, string> = {
	light: 'bg-gradient-to-r from-transparent via-black/10 to-transparent',
	navy: 'bg-gradient-to-r from-transparent via-white/10 to-transparent',
	dark: 'bg-gradient-to-r from-transparent via-white/10 to-transparent',
}

export function LandingSection({ tone = 'light', id, className = '', children }: LandingSectionProps) {
	return (
		<section id={id} className={`relative py-20 md:py-24 ${tones[tone]} ${className}`}>
			<div className={`absolute top-0 left-0 w-full h-px ${dividers[tone]}`} />
			{children}
		</section>
	)
}

interface SectionHeaderProps {
	eyebrow?: string
	title: string
	subtitle?: string
	tone?: Tone
	className?: string
}

export function SectionHeader({ eyebrow, title, subtitle, tone = 'light', className = '' }: SectionHeaderProps) {
	const isLight = tone === 'light'
	return (
		<motion.div
			initial={{ opacity: 0, y: 30 }}
			whileInView={{ opacity: 1, y: 0 }}
			viewport={{ once: true, margin: '-100px' }}
			transition={{ duration: 0.6 }}
			className={`text-center mb-12 md:mb-16 ${className}`}
		>
			{eyebrow && (
				<p className={`text-xs uppercase tracking-[0.2em] mb-4 ${isLight ? 'text-[#b06e00]' : 'text-[#f5a623]'}`}>
					{eyebrow}
				</p>
			)}
			<h2
				className={`text-3xl md:text-4xl lg:text-5xl font-bold mb-4 ${isLight ? 'text-[#12123a]' : 'text-white'}`}
				style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
			>
				{title}
					</h2>
			{subtitle && (
				<p className={`text-base max-w-2xl mx-auto leading-relaxed ${isLight ? 'text-neutral-500' : 'text-white/40'}`}>
					{subtitle}
				</p>
			)}
		</motion.div>
	)
}
