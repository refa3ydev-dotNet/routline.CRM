'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { Ban, Download, Eye, Pencil, Scale, Trash2, type LucideIcon } from 'lucide-react'
import { LandingShell } from '@/components/landing/LandingShell'
import { LandingHero } from '@/components/landing/LandingHero'
import { LandingSection, SectionHeader } from '@/components/landing/LandingSection'
import { LandingCTA } from '@/components/landing/LandingCTA'
import { privacyContent } from './privacy-data'

const rightIcons: Record<string, LucideIcon> = {
	eye: Eye,
	pencil: Pencil,
	'trash-2': Trash2,
	ban: Ban,
	download: Download,
	scale: Scale,
}

export function PrivacyPage() {
	return (
		<LandingShell>
			{(locale) => {
				const content = privacyContent[locale]

				return (
					<>
						<LandingHero
							locale={locale}
							label={content.hero.label}
							title={content.hero.title}
							subtitle={content.hero.subtitle}
						/>

						<LandingSection tone="light">
							<div className="max-w-6xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.toc.eyebrow}
									title={content.toc.title}
									subtitle={content.toc.subtitle}
								/>

								<div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
									<aside className="lg:col-span-4">
										<div className="lg:sticky lg:top-24">
											<TableOfContents
												label={content.toc.listLabel}
												items={content.sections}
												updated={content.hero.lastUpdated}
											/>
										</div>
									</aside>

									<div className="lg:col-span-8 space-y-12">
										{content.sections.map((section, i) => (
											<motion.section
												key={section.id}
												id={section.id}
												initial={{ opacity: 0, y: 24 }}
												whileInView={{ opacity: 1, y: 0 }}
												viewport={{ once: true, margin: '-80px' }}
												transition={{ duration: 0.5 }}
												className="scroll-mt-24"
											>
												<div className="flex items-center gap-3 mb-5">
													<span className="w-8 h-8 shrink-0 rounded-xl bg-[#191970]/10 flex items-center justify-center text-xs font-mono text-[#b06e00]">
														{String(i + 1).padStart(2, '0')}
													</span>
													<h2
														className="text-xl md:text-2xl font-bold text-[#12123a]"
														style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
													>
														{section.title}
													</h2>
												</div>

												<div className="space-y-4">
													{section.paragraphs.map((paragraph, j) => (
														<p key={j} className="text-sm md:text-base text-neutral-500/60 leading-relaxed">
															{paragraph}
														</p>
													))}
												</div>

												{section.bullets.length > 0 && (
													<ul className="mt-5 space-y-2.5">
														{section.bullets.map((bullet, j) => (
															<li key={j} className="flex items-start gap-3 text-sm text-neutral-500/60 leading-relaxed">
																<span className="w-1.5 h-1.5 rounded-full bg-[#f5a623] mt-2 shrink-0" />
																{bullet}
															</li>
														))}
													</ul>
												)}

												{'links' in section && section.links.length > 0 && (
													<div className="mt-5 flex flex-wrap gap-3">
														{section.links.map((link, j) => (
															<Link
																key={j}
																href={link.href}
																className="inline-flex items-center px-4 py-2 rounded-xl border border-[#191970]/30 bg-[#191970]/[0.06] text-sm text-[#12123a] hover:bg-[#191970]/10 hover:border-[#191970]/50 transition-all duration-300"
															>
																{link.label}
															</Link>
														))}
													</div>
												)}
											</motion.section>
										))}
									</div>
								</div>
							</div>
						</LandingSection>

						<LandingSection tone="navy" id="rights" className="scroll-mt-24">
							<div className="max-w-6xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.rights.eyebrow}
									title={content.rights.title}
									subtitle={content.rights.subtitle}
									tone="navy"
								/>
								<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
									{content.rights.items.map((item, i) => {
										const Icon = rightIcons[item.icon] || Eye
										return (
											<motion.div
												key={i}
												initial={{ opacity: 0, y: 30 }}
												whileInView={{ opacity: 1, y: 0 }}
												viewport={{ once: true }}
												transition={{ duration: 0.5, delay: (i % 3) * 0.08 }}
												className="p-6 rounded-2xl border border-white/10 bg-white/[0.03] hover:border-[#f5a623]/40 transition-all duration-300 group"
											>
												<div className="w-10 h-10 rounded-xl bg-[#f5a623]/10 flex items-center justify-center mb-4 group-hover:bg-[#f5a623]/15 transition-colors duration-300">
													<Icon className="w-5 h-5 text-[#f5a623]" />
												</div>
												<h3 className="text-lg font-bold text-white mb-2">{item.title}</h3>
												<p className="text-sm text-white/40 leading-relaxed">{item.description}</p>
											</motion.div>
										)
									})}
								</div>
							</div>
						</LandingSection>

						<LandingCTA
							title={content.cta.title}
							subtitle={content.cta.subtitle}
							primary={{ label: content.cta.primary.label, href: content.cta.primary.href }}
							secondary={{ label: content.cta.secondary.label, href: content.cta.secondary.href }}
							badges={content.cta.badges}
						/>
					</>
				)
			}}
		</LandingShell>
	)
}

interface TOCItem {
	id: string
	title: string
}

function TableOfContents({
	label,
	items,
	updated,
}: {
	label: string
	items: readonly TOCItem[]
	updated: string
}) {
	const [activeId, setActiveId] = useState(items[0]?.id ?? '')

	useEffect(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				const visible = entries
					.filter((entry) => entry.isIntersecting)
					.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
				if (visible[0]) setActiveId(visible[0].target.id)
			},
			{ rootMargin: '-96px 0px -65% 0px', threshold: 0 }
		)

		items.forEach((item) => {
			const element = document.getElementById(item.id)
			if (element) observer.observe(element)
		})

		return () => observer.disconnect()
	}, [items])

	return (
		<nav className="p-5 rounded-2xl border border-[#191970]/30 bg-[#191970]/[0.06]">
			<p className="text-xs uppercase tracking-[0.2em] text-[#b06e00] mb-4">{label}</p>
			<ul className="space-y-1">
				{items.map((item, i) => {
					const isActive = activeId === item.id
					return (
						<li key={item.id}>
							<a
								href={`#${item.id}`}
								className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-all duration-200 ${
									isActive
										? 'bg-[#191970]/10 text-[#12123a] font-semibold'
										: 'text-neutral-500 hover:bg-[#191970]/5 hover:text-[#12123a]'
								}`}
							>
								<span className="text-[11px] font-mono text-[#b06e00]">{String(i + 1).padStart(2, '0')}</span>
								{item.title}
							</a>
						</li>
					)
				})}
			</ul>
			<div className="mt-4 pt-4 border-t border-[#191970]/15">
				<span className="text-xs text-neutral-500/60">{updated}</span>
			</div>
		</nav>
	)
}
