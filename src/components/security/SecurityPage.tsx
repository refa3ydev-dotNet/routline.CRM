'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
	Bug,
	ChevronDown,
	Eye,
	GraduationCap,
	KeyRound,
	Lock,
	RefreshCw,
	Server,
	ShieldCheck,
	type LucideIcon,
} from 'lucide-react'
import { LandingShell } from '@/components/landing/LandingShell'
import { LandingHero } from '@/components/landing/LandingHero'
import { LandingSection, SectionHeader } from '@/components/landing/LandingSection'
import { LandingCTA } from '@/components/landing/LandingCTA'
import { securityContent } from './security-data'

const securityIcons: Record<string, LucideIcon> = {
	lock: Lock,
	'key-round': KeyRound,
	'refresh-cw': RefreshCw,
	eye: Eye,
	server: Server,
	bug: Bug,
	'shield-check': ShieldCheck,
	'graduation-cap': GraduationCap,
}

export function SecurityPage() {
	return (
		<LandingShell>
			{(locale) => {
				const content = securityContent[locale]

				return (
					<>
						<LandingHero
							locale={locale}
							label={content.hero.label}
							title={content.hero.title}
							subtitle={content.hero.subtitle}
						/>

						<LandingSection tone="light" id="controls" className="scroll-mt-24">
							<div className="max-w-6xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.features.eyebrow}
									title={content.features.title}
									subtitle={content.features.subtitle}
								/>
								<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
									{content.features.items.map((item, i) => {
										const Icon = securityIcons[item.icon] || ShieldCheck
										return (
											<motion.div
												key={i}
												initial={{ opacity: 0, y: 30 }}
												whileInView={{ opacity: 1, y: 0 }}
												viewport={{ once: true }}
												transition={{ duration: 0.5, delay: (i % 4) * 0.08 }}
												className="p-6 rounded-2xl border border-[#191970]/30 bg-[#191970]/[0.06] hover:bg-[#191970]/10 hover:border-[#191970]/50 transition-all duration-300 group flex flex-col"
											>
												<div className="w-10 h-10 rounded-xl bg-[#191970]/10 flex items-center justify-center mb-4 group-hover:bg-[#191970]/15 transition-colors duration-300">
													<Icon className="w-5 h-5 text-[#b06e00]" />
												</div>
												<h3 className="text-base font-bold text-[#12123a] mb-2">{item.title}</h3>
												<p className="text-sm text-neutral-600 leading-relaxed mb-4">{item.description}</p>
												<ul className="mt-auto space-y-1.5">
													{item.points.map((point, j) => (
														<li key={j} className="flex items-center gap-2 text-xs text-neutral-500">
															<span className="w-1.5 h-1.5 rounded-full bg-[#f5a623] shrink-0" />
															{point}
														</li>
													))}
												</ul>
											</motion.div>
										)
									})}
								</div>
							</div>
						</LandingSection>

						<LandingSection tone="navy" id="compliance" className="scroll-mt-24">
							<div className="max-w-6xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.compliance.eyebrow}
									title={content.compliance.title}
									subtitle={content.compliance.subtitle}
									tone="navy"
								/>

								<motion.div
									initial={{ opacity: 0, y: 20 }}
									whileInView={{ opacity: 1, y: 0 }}
									viewport={{ once: true }}
									transition={{ duration: 0.6 }}
									className="flex flex-wrap items-center justify-center gap-4 md:gap-6 mb-12"
								>
									{content.compliance.badges.map((badge, i) => (
										<motion.div
											key={i}
											initial={{ opacity: 0, y: 10 }}
											whileInView={{ opacity: 1, y: 0 }}
											viewport={{ once: true }}
											transition={{ duration: 0.4, delay: 0.15 + i * 0.08 }}
											className="px-6 py-3 rounded-2xl border border-[#f5a623]/30 bg-[#f5a623]/[0.03]"
										>
											<span className="text-sm text-white/50 font-medium">{badge}</span>
										</motion.div>
									))}
								</motion.div>

								<motion.div
									initial={{ opacity: 0, y: 30 }}
									whileInView={{ opacity: 1, y: 0 }}
									viewport={{ once: true }}
									transition={{ duration: 0.6, delay: 0.2 }}
									className="grid grid-cols-2 md:grid-cols-4 gap-4"
								>
									{content.compliance.stats.map((stat, i) => (
										<motion.div
											key={i}
											initial={{ opacity: 0, y: 20 }}
											whileInView={{ opacity: 1, y: 0 }}
											viewport={{ once: true }}
											transition={{ duration: 0.5, delay: i * 0.1 }}
											className="text-center p-5 md:p-6 rounded-2xl border border-white/10 bg-white/[0.03]"
										>
											<div
												className="text-2xl md:text-3xl font-bold text-[#f5a623] mb-2"
												style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
											>
												{stat.value}
											</div>
											<div className="text-xs text-white/40 uppercase tracking-wider">{stat.label}</div>
										</motion.div>
									))}
								</motion.div>
							</div>
						</LandingSection>

						<LandingSection tone="light" id="incident-response" className="scroll-mt-24">
							<div className="max-w-6xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.response.eyebrow}
									title={content.response.title}
									subtitle={content.response.subtitle}
								/>
								<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
									{content.response.steps.map((step, i) => (
										<motion.div
											key={i}
											initial={{ opacity: 0, y: 30 }}
											whileInView={{ opacity: 1, y: 0 }}
											viewport={{ once: true }}
											transition={{ duration: 0.5, delay: i * 0.1 }}
											className="relative p-6 rounded-2xl border border-[#191970]/30 bg-[#191970]/[0.06] hover:bg-[#191970]/10 hover:border-[#191970]/50 transition-all duration-300"
										>
											<div className="flex items-center gap-3 mb-3">
												<span className="w-8 h-8 rounded-xl bg-[#191970]/10 flex items-center justify-center text-xs font-mono text-[#b06e00]">
													{step.number}
												</span>
												<span className="flex-1 h-px bg-gradient-to-r from-[#191970]/20 to-transparent" />
											</div>
											<h3 className="text-base font-bold text-[#12123a] mb-2">{step.title}</h3>
											<p className="text-sm text-neutral-500/60 leading-relaxed">{step.description}</p>
										</motion.div>
									))}
								</div>
							</div>
						</LandingSection>

						<LandingSection tone="navy" id="faq" className="scroll-mt-24">
							<div className="max-w-4xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.faq.eyebrow}
									title={content.faq.title}
									subtitle={content.faq.subtitle}
									tone="navy"
								/>
								<SecurityFAQ items={content.faq.items} />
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

function SecurityFAQ({ items }: { items: readonly { question: string; answer: string }[] }) {
	const [openIndex, setOpenIndex] = useState<number | null>(null)

	return (
		<div className="space-y-3">
			{items.map((item, index) => {
				const isOpen = openIndex === index
				return (
					<motion.div
						key={item.question}
						initial={{ opacity: 0, y: 20 }}
						whileInView={{ opacity: 1, y: 0 }}
						viewport={{ once: true, margin: '-50px' }}
						transition={{ duration: 0.4, delay: index * 0.08 }}
						className={`rounded-2xl border transition-all duration-300 ${
							isOpen
								? 'bg-[#f5a623]/[0.08] border-[#f5a623]/40'
								: 'border-white/10 bg-white/[0.03] hover:border-[#f5a623]/40'
						}`}
					>
						<button
							onClick={() => setOpenIndex(isOpen ? null : index)}
							className="w-full flex items-center justify-between gap-4 p-5 text-left cursor-pointer"
						>
							<span className="font-medium text-white text-sm md:text-base">{item.question}</span>
							<ChevronDown
								className={`w-5 h-5 text-white/40 shrink-0 transition-transform duration-300 ${
									isOpen ? 'rotate-180 text-[#f5a623]' : ''
								}`}
							/>
						</button>
						<AnimatePresence>
							{isOpen && (
								<motion.div
									initial={{ height: 0, opacity: 0 }}
									animate={{ height: 'auto', opacity: 1 }}
									exit={{ height: 0, opacity: 0 }}
									transition={{ duration: 0.3 }}
									className="overflow-hidden"
								>
									<div className="px-5 pb-5 pt-1 text-sm text-white/50 leading-relaxed">{item.answer}</div>
								</motion.div>
							)}
						</AnimatePresence>
					</motion.div>
				)
			})}
		</div>
	)
}
