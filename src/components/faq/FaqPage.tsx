'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, Mail, Phone } from 'lucide-react'
import Link from 'next/link'
import { LandingShell } from '@/components/landing/LandingShell'
import { LandingHero } from '@/components/landing/LandingHero'
import { LandingSection, SectionHeader } from '@/components/landing/LandingSection'
import { LandingCTA } from '@/components/landing/LandingCTA'
import { faqContent } from './faq-data'

interface FaqCategory {
	key: string
	label: string
}

interface FaqItem {
	category: string
	question: string
	answer: string
}

interface FaqBrowserProps {
	items: readonly FaqItem[]
	categories: readonly FaqCategory[]
	allLabel: string
}

export function FaqPage() {
	return (
		<LandingShell>
			{(locale) => {
				const content = faqContent[locale]

				return (
					<>
						<LandingHero
							locale={locale}
							label={content.hero.label}
							title={content.hero.title}
							subtitle={content.hero.subtitle}
						/>

						<LandingSection tone="light">
							<div className="max-w-4xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.faq.eyebrow}
									title={content.faq.title}
									subtitle={content.faq.subtitle}
								/>
								<FaqBrowser
									items={content.faq.items}
									categories={content.faq.categories}
									allLabel={content.faq.allLabel}
								/>
							</div>
						</LandingSection>

						<LandingSection tone="navy">
							<div className="max-w-4xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.contact.eyebrow}
									title={content.contact.title}
									subtitle={content.contact.subtitle}
									tone="navy"
								/>
								<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
									<motion.div
										initial={{ opacity: 0, y: 30 }}
										whileInView={{ opacity: 1, y: 0 }}
										viewport={{ once: true }}
										transition={{ duration: 0.5 }}
										className="p-6 rounded-2xl border border-white/10 bg-white/[0.03] hover:border-[#f5a623]/40 transition-all duration-300"
									>
										<div className="flex items-center gap-3 mb-4">
											<div className="w-10 h-10 rounded-xl bg-[#f5a623]/10 flex items-center justify-center">
												<Phone className="w-5 h-5 text-[#f5a623]" />
											</div>
											<span className="text-xs uppercase tracking-[0.2em] text-white/40">
												{content.contact.phoneLabel}
											</span>
										</div>
										<a
											href="tel:+201272728222"
											dir="ltr"
											className="block text-lg font-bold text-white hover:text-[#f5a623] transition-colors duration-300"
											style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
										>
											+201272728222
										</a>
										<p className="text-xs text-white/40 mt-2">{content.contact.phoneNote}</p>
									</motion.div>

									<motion.div
										initial={{ opacity: 0, y: 30 }}
										whileInView={{ opacity: 1, y: 0 }}
										viewport={{ once: true }}
										transition={{ duration: 0.5, delay: 0.1 }}
										className="p-6 rounded-2xl border border-white/10 bg-white/[0.03] hover:border-[#f5a623]/40 transition-all duration-300"
									>
										<div className="flex items-center gap-3 mb-4">
											<div className="w-10 h-10 rounded-xl bg-[#f5a623]/10 flex items-center justify-center">
												<Mail className="w-5 h-5 text-[#f5a623]" />
											</div>
											<span className="text-xs uppercase tracking-[0.2em] text-white/40">
												{content.contact.emailLabel}
											</span>
										</div>
										<a
											href="mailto:info@rootline-crm.example.com"
											dir="ltr"
											className="block text-lg font-bold text-white hover:text-[#f5a623] transition-colors duration-300 break-all"
											style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
										>
											info@rootline-crm.example.com
										</a>
										<p className="text-xs text-white/40 mt-2">{content.contact.emailNote}</p>
									</motion.div>
								</div>

								<motion.div
									initial={{ opacity: 0, y: 20 }}
									whileInView={{ opacity: 1, y: 0 }}
									viewport={{ once: true }}
									transition={{ duration: 0.5, delay: 0.2 }}
									className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-10"
								>
									<Link
										href={content.contact.primary.href}
										className="px-8 py-3.5 bg-[#f5a623] text-black text-sm font-semibold rounded-xl hover:bg-[#e0931a] hover:shadow-[0_0_30px_rgba(245,166,35,0.3)] transition-all duration-300"
									>
										{content.contact.primary.label}
									</Link>
									<Link
										href={content.contact.secondary.href}
										className="px-8 py-3.5 border border-white/20 text-white text-sm font-semibold rounded-xl hover:bg-white/10 hover:border-white/40 transition-all duration-300"
									>
										{content.contact.secondary.label}
									</Link>
								</motion.div>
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

function FaqBrowser({ items, categories, allLabel }: FaqBrowserProps) {
	const [activeKey, setActiveKey] = useState('all')
	const [openIndex, setOpenIndex] = useState<number | null>(null)

	const tabs = [{ key: 'all', label: allLabel }, ...categories]
	const filtered = activeKey === 'all' ? items : items.filter((item) => item.category === activeKey)

	const selectTab = (key: string) => {
		setActiveKey(key)
		setOpenIndex(null)
	}

	return (
		<div>
			<motion.div
				initial={{ opacity: 0, y: 20 }}
				whileInView={{ opacity: 1, y: 0 }}
				viewport={{ once: true, margin: '-50px' }}
				transition={{ duration: 0.5 }}
				className="flex flex-wrap items-center justify-center gap-2 mb-10"
			>
				{tabs.map((tab) => {
					const isActive = activeKey === tab.key
					return (
						<button
							key={tab.key}
							onClick={() => selectTab(tab.key)}
							className={`px-4 py-2 rounded-full text-xs md:text-sm font-medium transition-all duration-300 cursor-pointer ${
								isActive
									? 'bg-[#f5a623] text-black shadow-[0_0_20px_rgba(245,166,35,0.25)]'
									: 'bg-[#191970]/[0.06] text-[#12123a] border border-[#191970]/25 hover:bg-[#191970]/10 hover:border-[#191970]/50'
							}`}
						>
							{tab.label}
						</button>
					)
				})}
			</motion.div>

			<div className="space-y-3">
				{filtered.map((item, index) => {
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
								className="w-full flex items-center justify-between gap-4 p-5 text-start cursor-pointer"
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
		</div>
	)
}
