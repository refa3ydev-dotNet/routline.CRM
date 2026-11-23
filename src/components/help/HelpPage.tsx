'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
	ArrowLeft,
	ArrowRight,
	BarChart3,
	BookOpen,
	CreditCard,
	GitBranch,
	LifeBuoy,
	Mail,
	Phone,
	Rocket,
	Search,
	Shield,
	Users,
	type LucideIcon,
} from 'lucide-react'
import Link from 'next/link'
import { LandingShell, type Locale } from '@/components/landing/LandingShell'
import { LandingHero } from '@/components/landing/LandingHero'
import { LandingSection, SectionHeader } from '@/components/landing/LandingSection'
import { LandingCTA } from '@/components/landing/LandingCTA'
import { helpContent } from './help-data'

const helpIcons: Record<string, LucideIcon> = {
	rocket: Rocket,
	users: Users,
	'git-branch': GitBranch,
	'bar-chart-3': BarChart3,
	'credit-card': CreditCard,
	shield: Shield,
	mail: Mail,
	phone: Phone,
	'book-open': BookOpen,
}

interface HelpExplore {
	eyebrow: string
	title: string
	subtitle: string
	placeholder: string
	emptyTitle: string
	emptyDescription: string
}

interface HelpCategoryItem {
	icon: string
	title: string
	description: string
	count: number
	href: string
}

interface HelpArticle {
	id: string
	title: string
	description: string
}

interface HelpSupportItem {
	icon: string
	title: string
	description: string
	action: string
	href: string
}

interface HelpContent {
	explore: HelpExplore
	categories: {
		eyebrow: string
		title: string
		subtitle: string
		countLabel: string
		items: readonly HelpCategoryItem[]
	}
	popular: {
		eyebrow: string
		title: string
		subtitle: string
		readLabel: string
		items: readonly HelpArticle[]
	}
	support: {
		eyebrow: string
		title: string
		subtitle: string
		items: readonly HelpSupportItem[]
	}
}

export function HelpPage() {
	return (
		<LandingShell>
			{(locale) => {
				const content = helpContent[locale]

				return (
					<>
						<LandingHero
							locale={locale}
							label={content.hero.label}
							title={content.hero.title}
							subtitle={content.hero.subtitle}
						/>

						<HelpExplorer locale={locale} content={content} />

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

function HelpExplorer({ locale, content }: { locale: Locale; content: HelpContent }) {
	const [query, setQuery] = useState('')

	const term = query.trim().toLowerCase()
	const visibleCategories =
		term === ''
			? content.categories.items
			: content.categories.items.filter((item) =>
					`${item.title} ${item.description}`.toLowerCase().includes(term),
				)
	const visibleArticles =
		term === ''
			? content.popular.items
			: content.popular.items.filter((item) => `${item.title} ${item.description}`.toLowerCase().includes(term))

	const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight

	return (
		<>
			<LandingSection tone="light">
				<div className="max-w-6xl mx-auto px-6">
					<SectionHeader
						eyebrow={content.explore.eyebrow}
						title={content.explore.title}
						subtitle={content.explore.subtitle}
					/>

					<motion.div
						initial={{ opacity: 0, y: 20 }}
						whileInView={{ opacity: 1, y: 0 }}
						viewport={{ once: true, margin: '-100px' }}
						transition={{ duration: 0.5 }}
						className="relative max-w-xl mx-auto mb-12"
					>
						<Search className="absolute start-4 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
						<input
							type="text"
							value={query}
							onChange={(event) => setQuery(event.target.value)}
							placeholder={content.explore.placeholder}
							aria-label={content.explore.placeholder}
							className="w-full ps-11 pe-4 py-3.5 rounded-xl bg-white border border-[#191970]/25 text-[#12123a] text-sm placeholder:text-neutral-400 focus:outline-none focus:border-[#f5a623] transition-all duration-300"
						/>
					</motion.div>

					<SectionHeader
						eyebrow={content.categories.eyebrow}
						title={content.categories.title}
						subtitle={content.categories.subtitle}
					/>

					{visibleCategories.length > 0 ? (
						<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
							{visibleCategories.map((item, i) => {
								const Icon = helpIcons[item.icon] || LifeBuoy
								const body = (
									<>
										<div className="w-10 h-10 rounded-xl bg-[#191970]/10 flex items-center justify-center mb-4 group-hover:bg-[#191970]/15 transition-colors duration-300">
											<Icon className="w-5 h-5 text-[#b06e00]" />
										</div>
										<h3 className="text-lg font-bold text-[#12123a] mb-2">{item.title}</h3>
										<p className="text-sm text-neutral-600 leading-relaxed mb-4">{item.description}</p>
										<div className="mt-auto flex items-center justify-between gap-3">
											<span className="text-xs text-neutral-500">
												{item.count} {content.categories.countLabel}
											</span>
											<Arrow className="w-4 h-4 text-neutral-400 group-hover:text-[#b06e00] transition-colors duration-300" />
										</div>
									</>
								)
								const className =
									'block h-full p-6 rounded-2xl border border-[#191970]/30 bg-[#191970]/[0.06] hover:bg-[#191970]/10 hover:border-[#191970]/50 transition-all duration-300 group'
								return (
									<motion.div
										key={item.title}
										initial={{ opacity: 0, y: 30 }}
										whileInView={{ opacity: 1, y: 0 }}
										viewport={{ once: true }}
										transition={{ duration: 0.5, delay: (i % 3) * 0.08 }}
										className="flex"
									>
										{item.href.startsWith('/') ? (
											<Link href={item.href} className={className}>
												{body}
											</Link>
										) : (
											<a href={item.href} className={className}>
												{body}
											</a>
										)}
									</motion.div>
								)
							})}
						</div>
					) : (
						<div className="p-8 rounded-2xl border border-[#191970]/30 bg-[#191970]/[0.06] text-center">
							<h3 className="text-lg font-bold text-[#12123a] mb-2">{content.explore.emptyTitle}</h3>
							<p className="text-sm text-neutral-500/60 leading-relaxed">{content.explore.emptyDescription}</p>
						</div>
					)}
				</div>
			</LandingSection>

			<LandingSection tone="navy" id="popular">
				<div className="max-w-4xl mx-auto px-6">
					<SectionHeader
						eyebrow={content.popular.eyebrow}
						title={content.popular.title}
						subtitle={content.popular.subtitle}
						tone="navy"
					/>
					{visibleArticles.length > 0 ? (
						<div className="space-y-4">
							{visibleArticles.map((item, i) => (
								<motion.div
									key={item.id}
									initial={{ opacity: 0, y: 20 }}
									whileInView={{ opacity: 1, y: 0 }}
									viewport={{ once: true, margin: '-50px' }}
									transition={{ duration: 0.4, delay: i * 0.08 }}
								>
									<Link
										id={`article-${item.id}`}
										href="/faq"
										className="block p-5 rounded-2xl border border-white/10 bg-white/[0.03] hover:border-[#f5a623]/40 hover:bg-white/[0.06] transition-all duration-300 group"
									>
										<div className="flex items-start gap-4">
											<span className="text-xs font-mono text-[#f5a623] mt-1">
												{String(i + 1).padStart(2, '0')}
											</span>
											<div className="flex-1 min-w-0">
												<h3 className="text-sm md:text-base font-bold text-white mb-2 group-hover:text-[#f5a623] transition-colors duration-300">
													{item.title}
												</h3>
												<p className="text-sm text-white/40 leading-relaxed">{item.description}</p>
												<span className="inline-flex items-center gap-2 text-xs text-[#f5a623] mt-3">
													{content.popular.readLabel}
													<Arrow className="w-3.5 h-3.5" />
												</span>
											</div>
										</div>
									</Link>
								</motion.div>
							))}
						</div>
					) : (
						<div className="p-8 rounded-2xl border border-white/10 bg-white/[0.03] text-center">
							<h3 className="text-lg font-bold text-white mb-2">{content.explore.emptyTitle}</h3>
							<p className="text-sm text-white/40 leading-relaxed">{content.explore.emptyDescription}</p>
						</div>
					)}
				</div>
			</LandingSection>

			<LandingSection tone="light" id="support">
				<div className="max-w-6xl mx-auto px-6">
					<SectionHeader
						eyebrow={content.support.eyebrow}
						title={content.support.title}
						subtitle={content.support.subtitle}
					/>
					<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
						{content.support.items.map((item, i) => {
							const Icon = helpIcons[item.icon] || LifeBuoy
							const linkClass =
								'inline-flex items-center gap-2 text-sm font-medium text-[#b06e00] hover:text-[#f5a623] transition-colors duration-300 break-all'
							const body = (
								<>
									{item.action}
									<Arrow className="w-3.5 h-3.5 shrink-0" />
								</>
							)
							return (
								<motion.div
									key={item.title}
									initial={{ opacity: 0, y: 30 }}
									whileInView={{ opacity: 1, y: 0 }}
									viewport={{ once: true }}
									transition={{ duration: 0.5, delay: i * 0.1 }}
									className="p-6 rounded-2xl border border-[#191970]/30 bg-[#191970]/[0.06] hover:bg-[#191970]/10 hover:border-[#191970]/50 transition-all duration-300 flex flex-col"
								>
									<div className="w-10 h-10 rounded-xl bg-[#191970]/10 flex items-center justify-center mb-4">
										<Icon className="w-5 h-5 text-[#b06e00]" />
									</div>
									<h3 className="text-lg font-bold text-[#12123a] mb-2">{item.title}</h3>
									<p className="text-sm text-neutral-600 leading-relaxed mb-4">{item.description}</p>
									<div className="mt-auto text-start" dir={item.href.startsWith('/') ? undefined : 'ltr'}>
										{item.href.startsWith('/') ? (
											<Link href={item.href} className={linkClass}>
												{body}
											</Link>
										) : (
											<a href={item.href} className={linkClass}>
												{body}
											</a>
										)}
									</div>
								</motion.div>
							)
						})}
					</div>
				</div>
			</LandingSection>
		</>
	)
}
