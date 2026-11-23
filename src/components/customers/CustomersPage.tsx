'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Briefcase, Clock, Quote, TrendingUp, Users, type LucideIcon } from 'lucide-react'
import { LandingShell } from '@/components/landing/LandingShell'
import { LandingHero } from '@/components/landing/LandingHero'
import { LandingSection, SectionHeader } from '@/components/landing/LandingSection'
import { LandingCTA } from '@/components/landing/LandingCTA'
import {
	customersContent,
	type CaseStudy,
	type CustomersLocaleContent,
	type StudyLabels,
} from './customers-data'

const statIcons: Record<string, LucideIcon> = {
	'trending-up': TrendingUp,
	clock: Clock,
	briefcase: Briefcase,
	users: Users,
}

export function CustomersPage() {
	return (
		<LandingShell>
			{(locale) => {
				const content = customersContent[locale]

				return (
					<>
						<LandingHero
							locale={locale}
							label={content.hero.label}
							title={content.hero.title}
							subtitle={content.hero.subtitle}
						/>

						{/* Stats band */}
						<LandingSection tone="light">
							<div className="max-w-6xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.stats.eyebrow}
									title={content.stats.title}
									subtitle={content.stats.subtitle}
								/>
								<div className="grid grid-cols-2 md:grid-cols-4 gap-4">
									{content.stats.items.map((stat, i) => (
										<motion.div
											key={i}
											initial={{ opacity: 0, y: 30 }}
											whileInView={{ opacity: 1, y: 0 }}
											viewport={{ once: true }}
											transition={{ duration: 0.5, delay: i * 0.1 }}
											className="p-6 rounded-2xl border border-[#191970]/30 bg-[#191970]/[0.06] hover:bg-[#191970]/10 hover:border-[#191970]/50 transition-all duration-300 text-center"
										>
											<StatIcon icon={stat.icon} />
											<div
												className="text-2xl md:text-4xl font-bold text-[#b06e00] mb-2"
												style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
											>
												{stat.value}
											</div>
											<div className="text-xs text-neutral-500/60 uppercase tracking-wider">{stat.label}</div>
										</motion.div>
									))}
								</div>
							</div>
						</LandingSection>

						{/* Case studies */}
						<LandingSection tone="navy">
							<div className="max-w-6xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.studies.eyebrow}
									title={content.studies.title}
									subtitle={content.studies.subtitle}
									tone="navy"
								/>
								<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
									{content.studies.items.map((study, i) => (
										<CaseStudyCard
											key={study.company}
											study={study}
											labels={content.studies.labels}
											tone="navy"
											index={i}
										/>
									))}
								</div>
							</div>
						</LandingSection>

						{/* Industry filter */}
						<CustomersFilterSection
							studies={content.studies.items}
							labels={content.studies.labels}
							filter={content.filter}
						/>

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

function StatIcon({ icon }: { icon: string }) {
	const Icon = statIcons[icon] || TrendingUp
	return (
		<div className="w-10 h-10 rounded-xl bg-[#191970]/10 flex items-center justify-center mx-auto mb-4">
			<Icon className="w-5 h-5 text-[#b06e00]" />
		</div>
	)
}

interface CaseStudyCardProps {
	study: CaseStudy
	labels: StudyLabels
	tone: 'navy' | 'light'
	index: number
}

function CaseStudyCard({ study, labels, tone, index }: CaseStudyCardProps) {
	const isNavy = tone === 'navy'

	return (
		<motion.div
			initial={{ opacity: 0, y: 30 }}
			whileInView={{ opacity: 1, y: 0 }}
			viewport={{ once: true }}
			transition={{ duration: 0.5, delay: (index % 3) * 0.08 }}
			className={`p-6 rounded-2xl border flex flex-col transition-all duration-300 ${
				isNavy
					? 'border-white/10 bg-white/[0.03] hover:border-[#f5a623]/40'
					: 'border-[#191970]/30 bg-[#191970]/[0.06] hover:bg-[#191970]/10 hover:border-[#191970]/50'
			}`}
		>
			<div className="flex items-center gap-3 mb-4">
				<div
					className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
						isNavy ? 'bg-[#f5a623]/10 border border-[#f5a623]/30' : 'bg-[#191970]/10 border border-[#191970]/25'
					}`}
				>
					<span className={`text-sm font-bold ${isNavy ? 'text-[#f5a623]' : 'text-[#191970]'}`}>{study.initials}</span>
				</div>
				<div className="min-w-0">
					<h3 className={`text-base font-bold ${isNavy ? 'text-white' : 'text-[#12123a]'}`}>{study.company}</h3>
					<span className={`text-xs ${isNavy ? 'text-white/40' : 'text-neutral-500/60'}`}>{study.industryLabel}</span>
				</div>
			</div>

			<div className="space-y-3 mb-4">
				<div>
					<p className={`text-[11px] uppercase tracking-[0.15em] mb-1 ${isNavy ? 'text-[#f5a623]' : 'text-[#b06e00]'}`}>
						{labels.challenge}
					</p>
					<p className={`text-sm leading-relaxed ${isNavy ? 'text-white/50' : 'text-neutral-500/60'}`}>{study.challenge}</p>
				</div>
				<div>
					<p className={`text-[11px] uppercase tracking-[0.15em] mb-1 ${isNavy ? 'text-[#f5a623]' : 'text-[#b06e00]'}`}>
						{labels.solution}
					</p>
					<p className={`text-sm leading-relaxed ${isNavy ? 'text-white/50' : 'text-neutral-500/60'}`}>{study.solution}</p>
				</div>
			</div>

			<div className="flex flex-wrap gap-2 mb-4">
				{study.metrics.map((metric, j) => (
					<span
						key={j}
						className={`px-2.5 py-1 rounded-full text-[11px] font-medium ${
							isNavy
								? 'border border-[#f5a623]/30 bg-[#f5a623]/[0.06] text-[#f5a623]'
								: 'border border-[#191970]/30 bg-[#191970]/[0.06] text-[#191970]'
						}`}
					>
						{metric}
					</span>
				))}
			</div>

			<div className={`mt-auto pt-4 border-t ${isNavy ? 'border-white/10' : 'border-[#191970]/15'}`}>
				<Quote className={`w-4 h-4 mb-2 ${isNavy ? 'text-[#f5a623]/60' : 'text-[#b06e00]/60'}`} />
				<p className={`text-sm italic leading-relaxed mb-2 ${isNavy ? 'text-white/60' : 'text-neutral-500/60'}`}>
					{study.quote}
				</p>
				<p className={`text-xs ${isNavy ? 'text-white/40' : 'text-neutral-500/60'}`}>
					{study.quoteAuthor} — {study.quoteRole}
				</p>
			</div>
		</motion.div>
	)
}

interface CustomersFilterSectionProps {
	studies: CaseStudy[]
	labels: StudyLabels
	filter: CustomersLocaleContent['filter']
}

function CustomersFilterSection({ studies, labels, filter }: CustomersFilterSectionProps) {
	const [active, setActive] = useState('all')
	const visible = active === 'all' ? studies : studies.filter((study) => study.industry === active)

	return (
		<LandingSection tone="light">
			<div className="max-w-6xl mx-auto px-6">
				<SectionHeader eyebrow={filter.eyebrow} title={filter.title} subtitle={filter.subtitle} />

				<div className="flex flex-wrap items-center justify-center gap-3 mb-10">
					<FilterChip label={filter.all} active={active === 'all'} onClick={() => setActive('all')} />
					{filter.industries.map((industry) => (
						<FilterChip
							key={industry.key}
							label={industry.label}
							active={active === industry.key}
							onClick={() => setActive(industry.key)}
						/>
					))}
				</div>

				{visible.length === 0 ? (
					<motion.p
						initial={{ opacity: 0 }}
						whileInView={{ opacity: 1 }}
						viewport={{ once: true }}
						transition={{ duration: 0.4 }}
						className="text-center text-sm text-neutral-500/60"
					>
						{filter.empty}
					</motion.p>
				) : (
					<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
						{visible.map((study, i) => (
							<motion.div
								key={study.company}
								initial={{ opacity: 0, y: 30 }}
								whileInView={{ opacity: 1, y: 0 }}
								viewport={{ once: true }}
								transition={{ duration: 0.5, delay: (i % 3) * 0.08 }}
								className="p-5 rounded-2xl border border-[#191970]/30 bg-[#191970]/[0.06] hover:bg-[#191970]/10 hover:border-[#191970]/50 transition-all duration-300"
							>
								<div className="flex items-center gap-3 mb-4">
									<div className="w-10 h-10 rounded-xl bg-[#191970]/10 border border-[#191970]/25 flex items-center justify-center shrink-0">
										<span className="text-sm font-bold text-[#191970]">{study.initials}</span>
									</div>
									<div className="min-w-0">
										<h3 className="text-sm font-bold text-[#12123a]">{study.company}</h3>
										<span className="text-xs text-neutral-500/60">{study.industryLabel}</span>
									</div>
								</div>

								<div className="flex flex-wrap gap-2 mb-4">
									{study.metrics.map((metric, j) => (
										<span
											key={j}
											className="px-2.5 py-1 rounded-full text-[11px] font-medium border border-[#191970]/30 bg-[#191970]/[0.06] text-[#191970]"
										>
											{metric}
										</span>
									))}
								</div>

								<div className="pt-4 border-t border-[#191970]/15">
									<p className="text-sm text-neutral-500/60 italic leading-relaxed mb-2">{study.quote}</p>
									<p className="text-xs text-neutral-500/60">
										{labels.quote}: {study.quoteAuthor} — {study.quoteRole}
									</p>
								</div>
							</motion.div>
						))}
					</div>
				)}
			</div>
		</LandingSection>
	)
}

function FilterChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
	return (
		<button
			type="button"
			onClick={onClick}
			className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-300 cursor-pointer ${
				active
					? 'bg-[#f5a623] text-black border border-[#f5a623] hover:bg-[#e0931a]'
					: 'border border-[#191970]/30 bg-[#191970]/[0.06] text-[#12123a] hover:bg-[#191970]/10 hover:border-[#191970]/50'
			}`}
		>
			{label}
		</button>
	)
}
