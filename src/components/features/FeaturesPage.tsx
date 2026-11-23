'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
	BarChart3,
	CheckSquare,
	ChevronDown,
	FileText,
	GitBranch,
	LifeBuoy,
	Plug,
	Shield,
	ShoppingCart,
	Users,
	Zap,
	type LucideIcon,
} from 'lucide-react'
import { LandingShell } from '@/components/landing/LandingShell'
import { LandingHero } from '@/components/landing/LandingHero'
import { LandingSection, SectionHeader } from '@/components/landing/LandingSection'
import { LandingCTA } from '@/components/landing/LandingCTA'
import { featuresContent } from './features-data'

const featureIcons: Record<string, LucideIcon> = {
	users: Users,
	'git-branch': GitBranch,
	'check-square': CheckSquare,
	'bar-chart-3': BarChart3,
	zap: Zap,
	'file-text': FileText,
	'shopping-cart': ShoppingCart,
	'life-buoy': LifeBuoy,
	shield: Shield,
	plug: Plug,
}

export function FeaturesPage() {
	return (
		<LandingShell>
			{(locale) => {
				const content = featuresContent[locale]

				return (
					<>
						<LandingHero
							locale={locale}
							label={content.hero.label}
							title={content.hero.title}
							subtitle={content.hero.subtitle}
						/>

						{/* Stats band */}
						<section className="relative pb-16 bg-gradient-to-br from-[#191970] via-[#151560] to-[#0a0a38]">
							<div className="max-w-6xl mx-auto px-6">
								<motion.div
									initial={{ opacity: 0, y: 30 }}
									whileInView={{ opacity: 1, y: 0 }}
									viewport={{ once: true }}
									transition={{ duration: 0.6 }}
									className="grid grid-cols-2 md:grid-cols-4 gap-4"
								>
									{content.hero.stats.map((stat, i) => (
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
						</section>

						{/* Feature grid */}
						<LandingSection tone="light">
							<div className="max-w-6xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.grid.eyebrow}
									title={content.grid.title}
									subtitle={content.grid.subtitle}
								/>
								<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
									{content.grid.items.map((item, i) => {
										const Icon = featureIcons[item.icon] || Zap
										return (
											<motion.div
												key={i}
												initial={{ opacity: 0, y: 30 }}
												whileInView={{ opacity: 1, y: 0 }}
												viewport={{ once: true }}
												transition={{ duration: 0.5, delay: (i % 3) * 0.08 }}
												className="p-6 rounded-2xl border border-[#191970]/30 bg-[#191970]/[0.06] hover:bg-[#191970]/10 hover:border-[#191970]/50 transition-all duration-300 group flex flex-col"
											>
												<div className="w-10 h-10 rounded-xl bg-[#191970]/10 flex items-center justify-center mb-4 group-hover:bg-[#191970]/15 transition-colors duration-300">
													<Icon className="w-5 h-5 text-[#b06e00]" />
												</div>
												<h3 className="text-lg font-bold text-[#12123a] mb-2">{item.title}</h3>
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

						{/* Steps */}
						<LandingSection tone="navy">
							<div className="max-w-6xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.steps.eyebrow}
									title={content.steps.title}
									subtitle={content.steps.subtitle}
									tone="navy"
								/>
								<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
									{content.steps.items.map((step, i) => (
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
								<div className="text-center mt-10">
									<motion.div
										initial={{ opacity: 0, y: 20 }}
										whileInView={{ opacity: 1, y: 0 }}
										viewport={{ once: true }}
										transition={{ duration: 0.5, delay: 0.3 }}
									>
										<a
											href="/login"
											className="inline-flex items-center gap-2 px-8 py-3.5 bg-[#f5a623] text-black text-sm font-semibold rounded-xl hover:bg-[#e0931a] hover:shadow-[0_0_30px_rgba(245,166,35,0.3)] transition-all duration-300"
										>
											{content.steps.cta}
										</a>
									</motion.div>
								</div>
							</div>
						</LandingSection>

						{/* FAQ */}
						<LandingSection tone="light">
							<div className="max-w-4xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.faq.sectionTitle}
									title={content.faq.title}
									subtitle={content.faq.subtitle}
								/>
								<FAQAccordion items={content.faq.items} />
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

function FAQAccordion({ items }: { items: readonly { question: string; answer: string }[] }) {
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
								: 'bg-[#f5a623]/[0.05] border-[#f5a623]/30 hover:bg-[#f5a623]/10 hover:border-[#f5a623]/50'
						}`}
					>
						<button
							onClick={() => setOpenIndex(isOpen ? null : index)}
							className="w-full flex items-center justify-between gap-4 p-5 text-left cursor-pointer"
						>
							<span className="font-medium text-[#12123a] text-sm md:text-base">{item.question}</span>
							<ChevronDown
								className={`w-5 h-5 text-neutral-400 shrink-0 transition-transform duration-300 ${
									isOpen ? 'rotate-180 text-[#b06e00]' : ''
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
									<div className="px-5 pb-5 pt-1 text-sm text-neutral-600 leading-relaxed">{item.answer}</div>
								</motion.div>
							)}
						</AnimatePresence>
					</motion.div>
				)
			})}
		</div>
	)
}
