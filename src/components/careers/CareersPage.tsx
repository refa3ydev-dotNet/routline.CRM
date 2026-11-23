'use client'

import { motion } from 'framer-motion'
import Link from 'next/link'
import {
	Briefcase,
	Coffee,
	GraduationCap,
	Laptop,
	MapPin,
	Shield,
	TrendingUp,
	Users,
	Zap,
	type LucideIcon,
} from 'lucide-react'
import { LandingShell } from '@/components/landing/LandingShell'
import { LandingHero } from '@/components/landing/LandingHero'
import { LandingSection, SectionHeader } from '@/components/landing/LandingSection'
import { LandingCTA } from '@/components/landing/LandingCTA'
import { careersContent } from './careers-data'

const benefitIcons: Record<string, LucideIcon> = {
	'trending-up': TrendingUp,
	laptop: Laptop,
	shield: Shield,
	users: Users,
	'graduation-cap': GraduationCap,
	coffee: Coffee,
}

export function CareersPage() {
	return (
		<LandingShell>
			{(locale) => {
				const content = careersContent[locale]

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
									eyebrow={content.benefits.eyebrow}
									title={content.benefits.title}
									subtitle={content.benefits.subtitle}
								/>
								<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
									{content.benefits.items.map((item, i) => {
										const Icon = benefitIcons[item.icon] || Zap
										return (
											<motion.div
												key={i}
												initial={{ opacity: 0, y: 30 }}
												whileInView={{ opacity: 1, y: 0 }}
												viewport={{ once: true }}
												transition={{ duration: 0.5, delay: (i % 3) * 0.08 }}
												className="p-6 rounded-2xl border border-[#191970]/30 bg-[#191970]/[0.06] hover:bg-[#191970]/10 hover:border-[#191970]/50 transition-all duration-300 group"
											>
												<div className="w-10 h-10 rounded-xl bg-[#191970]/10 flex items-center justify-center mb-4 group-hover:bg-[#191970]/15 transition-colors duration-300">
													<Icon className="w-5 h-5 text-[#b06e00]" />
												</div>
												<h3 className="text-lg font-bold text-[#12123a] mb-2">{item.title}</h3>
												<p className="text-sm text-neutral-600 leading-relaxed">{item.description}</p>
											</motion.div>
										)
									})}
								</div>
							</div>
						</LandingSection>

						<LandingSection tone="navy">
							<div className="max-w-6xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.culture.eyebrow}
									title={content.culture.title}
									tone="navy"
								/>
								<motion.div
									initial={{ opacity: 0, y: 30 }}
									whileInView={{ opacity: 1, y: 0 }}
									viewport={{ once: true }}
									transition={{ duration: 0.6 }}
									className="max-w-3xl mx-auto space-y-5 mb-14"
								>
									{content.culture.paragraphs.map((paragraph, i) => (
										<p key={i} className="text-sm md:text-base text-white/50 leading-relaxed">
											{paragraph}
										</p>
									))}
								</motion.div>

								<motion.div
									initial={{ opacity: 0, y: 30 }}
									whileInView={{ opacity: 1, y: 0 }}
									viewport={{ once: true }}
									transition={{ duration: 0.6, delay: 0.15 }}
									className="grid grid-cols-2 md:grid-cols-4 gap-4"
								>
									{content.culture.stats.map((stat, i) => (
										<motion.div
											key={i}
											initial={{ opacity: 0, y: 20 }}
											whileInView={{ opacity: 1, y: 0 }}
											viewport={{ once: true }}
											transition={{ duration: 0.5, delay: i * 0.1 }}
											className="text-center p-5 md:p-6 rounded-2xl border border-[#f5a623]/30 bg-[#f5a623]/[0.03] backdrop-blur-sm"
										>
											<div
												className="text-2xl md:text-4xl font-bold text-[#f5a623] mb-2"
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

						<LandingSection tone="light">
							<div className="max-w-5xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.positions.eyebrow}
									title={content.positions.title}
									subtitle={content.positions.subtitle}
								/>
								<div className="space-y-4">
									{content.positions.items.map((item, i) => (
										<motion.div
											key={i}
											initial={{ opacity: 0, y: 30 }}
											whileInView={{ opacity: 1, y: 0 }}
											viewport={{ once: true }}
											transition={{ duration: 0.5, delay: (i % 3) * 0.08 }}
											className="flex flex-col md:flex-row md:items-center justify-between gap-5 p-5 md:p-6 rounded-2xl border border-[#191970]/30 bg-[#191970]/[0.06] hover:bg-[#191970]/10 hover:border-[#191970]/50 transition-all duration-300"
										>
											<div className="min-w-0">
												<h3 className="text-base md:text-lg font-bold text-[#12123a] mb-3">
													{item.title}
												</h3>
												<div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-neutral-500">
													<span className="inline-flex items-center gap-1.5">
														<Briefcase className="w-3.5 h-3.5 text-[#b06e00]" />
														{item.department}
													</span>
													<span className="inline-flex items-center gap-1.5">
														<MapPin className="w-3.5 h-3.5 text-[#b06e00]" />
														{item.location}
													</span>
													<span className="px-2.5 py-1 rounded-full border border-[#191970]/25 bg-[#191970]/[0.06] text-[#12123a]">
														{item.type}
													</span>
												</div>
											</div>
											<Link
												href="/contact"
												className="shrink-0 px-6 py-3 bg-[#f5a623] text-black text-sm font-semibold rounded-xl hover:bg-[#e0931a] hover:shadow-[0_0_30px_rgba(245,166,35,0.3)] transition-all duration-300 text-center"
											>
												{content.positions.apply}
											</Link>
										</motion.div>
									))}
								</div>
							</div>
						</LandingSection>

						<LandingSection tone="navy">
							<div className="max-w-6xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.process.eyebrow}
									title={content.process.title}
									subtitle={content.process.subtitle}
									tone="navy"
								/>
								<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
									{content.process.items.map((step, i) => (
										<motion.div
											key={i}
											initial={{ opacity: 0, y: 30 }}
											whileInView={{ opacity: 1, y: 0 }}
											viewport={{ once: true }}
											transition={{ duration: 0.5, delay: i * 0.1 }}
											className="p-6 rounded-2xl border border-white/10 bg-white/[0.03] hover:border-[#f5a623]/40 transition-all duration-300"
										>
											<span className="text-xs font-mono text-[#f5a623]">{step.number}</span>
											<h3 className="text-base font-bold text-white mt-3 mb-2">{step.title}</h3>
											<p className="text-sm text-white/40 leading-relaxed">{step.description}</p>
										</motion.div>
									))}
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
