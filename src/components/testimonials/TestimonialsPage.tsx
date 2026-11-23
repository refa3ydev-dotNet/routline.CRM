'use client'

import { motion } from 'framer-motion'
import { Award, Play, Sparkles, Star, type LucideIcon } from 'lucide-react'
import { LandingShell } from '@/components/landing/LandingShell'
import { LandingHero } from '@/components/landing/LandingHero'
import { LandingSection, SectionHeader } from '@/components/landing/LandingSection'
import { LandingCTA } from '@/components/landing/LandingCTA'
import { testimonialsContent, type TestimonialsLocaleContent } from './testimonials-data'

const highlightIcons: Record<string, LucideIcon> = {
	sparkles: Sparkles,
	star: Star,
	award: Award,
}

export function TestimonialsPage() {
	return (
		<LandingShell>
			{(locale) => {
				const content = testimonialsContent[locale]

				return (
					<>
						<LandingHero
							locale={locale}
							label={content.hero.label}
							title={content.hero.title}
							subtitle={content.hero.subtitle}
						/>

						{/* Overall rating */}
						<LandingSection tone="light">
							<div className="max-w-6xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.rating.eyebrow}
									title={content.rating.title}
									subtitle={content.rating.subtitle}
								/>
								<RatingBlock rating={content.rating} />
							</div>
						</LandingSection>

						{/* Testimonials masonry */}
						<LandingSection tone="navy">
							<div className="max-w-6xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.testimonials.eyebrow}
									title={content.testimonials.title}
									subtitle={content.testimonials.subtitle}
									tone="navy"
								/>
								<div className="columns-1 md:columns-2 lg:columns-3 gap-4">
									{content.testimonials.items.map((item, i) => (
										<motion.div
											key={i}
											initial={{ opacity: 0, y: 30 }}
											whileInView={{ opacity: 1, y: 0 }}
											viewport={{ once: true }}
											transition={{ duration: 0.5, delay: (i % 3) * 0.08 }}
											className="mb-4 break-inside-avoid p-6 rounded-2xl border border-white/10 bg-white/[0.03] hover:border-[#f5a623]/40 transition-all duration-300"
										>
											<div className="flex items-center gap-1 mb-4">
												{[0, 1, 2, 3, 4].map((s) => (
													<Star key={s} className="w-4 h-4 text-[#f5a623] fill-[#f5a623]" />
												))}
											</div>
											<p className="text-sm text-white/60 leading-relaxed mb-5">“{item.quote}”</p>
											<div className="flex items-center gap-3 pt-4 border-t border-white/10">
												<div className="w-9 h-9 rounded-full bg-[#f5a623]/10 border border-[#f5a623]/30 flex items-center justify-center shrink-0">
													<span className="text-[11px] font-bold text-[#f5a623]">{item.initials}</span>
												</div>
												<div className="min-w-0">
													<p className="text-sm font-semibold text-white">{item.name}</p>
													<p className="text-xs text-white/40">
														{item.role} — {item.company}
													</p>
												</div>
											</div>
										</motion.div>
									))}
								</div>
							</div>
						</LandingSection>

						{/* Trusted by + video testimonials */}
						<LandingSection tone="light">
							<div className="max-w-6xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.trusted.eyebrow}
									title={content.trusted.title}
									subtitle={content.trusted.subtitle}
								/>

								<motion.div
									initial={{ opacity: 0, y: 20 }}
									whileInView={{ opacity: 1, y: 0 }}
									viewport={{ once: true }}
									transition={{ duration: 0.6 }}
									className="flex flex-wrap items-center justify-center gap-4 md:gap-6 mb-16"
								>
									{content.trusted.logos.map((logo, i) => (
										<div
											key={i}
											className="px-6 py-3 rounded-2xl border border-[#191970]/30 bg-[#191970]/[0.06] hover:bg-[#191970]/10 transition-colors duration-300"
										>
											<span className="text-sm font-semibold text-[#12123a]/70">{logo}</span>
										</div>
									))}
								</motion.div>

								<div className="text-center mb-8">
									<h3
										className="text-2xl md:text-3xl font-bold text-[#12123a] mb-3"
										style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
									>
										{content.trusted.videos.title}
									</h3>
									<p className="text-sm text-neutral-500/60 max-w-2xl mx-auto leading-relaxed">
										{content.trusted.videos.subtitle}
									</p>
								</div>

								<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
									{content.trusted.videos.items.map((video, i) => (
										<motion.div
											key={i}
											initial={{ opacity: 0, y: 30 }}
											whileInView={{ opacity: 1, y: 0 }}
											viewport={{ once: true }}
											transition={{ duration: 0.5, delay: i * 0.1 }}
											className="rounded-2xl overflow-hidden border border-[#191970]/30 bg-[#191970]/[0.06] hover:bg-[#191970]/10 hover:border-[#191970]/50 transition-all duration-300 group cursor-pointer"
										>
											<div className="relative aspect-video bg-gradient-to-br from-[#191970] via-[#151560] to-[#0a0a38] flex items-center justify-center">
												<div className="w-14 h-14 rounded-full bg-[#f5a623] group-hover:scale-110 transition-transform duration-300 flex items-center justify-center">
													<Play className="w-6 h-6 text-black ml-0.5 rtl:ml-0 rtl:mr-0.5" fill="currentColor" />
												</div>
												<span className="absolute bottom-3 end-3 px-2 py-0.5 rounded bg-black/50 text-[10px] text-white/70 font-mono">
													{video.duration}
												</span>
											</div>
											<div className="p-4">
												<h4 className="text-sm font-bold text-[#12123a] mb-1">{video.title}</h4>
												<p className="text-xs text-neutral-500/60">
													{video.person} — {video.company}
												</p>
											</div>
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

function RatingBlock({ rating }: { rating: TestimonialsLocaleContent['rating'] }) {
	return (
		<>
			<div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
				<motion.div
					initial={{ opacity: 0, y: 30 }}
					whileInView={{ opacity: 1, y: 0 }}
					viewport={{ once: true }}
					transition={{ duration: 0.5 }}
					className="p-8 rounded-2xl border border-[#191970]/30 bg-[#191970]/[0.06] text-center"
				>
					<div className="flex items-center justify-center gap-2 mb-3">
						<span
							className="text-5xl md:text-6xl font-bold text-[#b06e00]"
							style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
						>
							{rating.score}
						</span>
						<span className="text-lg text-neutral-500/60 font-medium">{rating.outOf}</span>
					</div>
					<div className="flex items-center justify-center gap-1 mb-4">
						{[0, 1, 2, 3, 4].map((s) => (
							<Star key={s} className="w-5 h-5 text-[#b06e00] fill-[#b06e00]" />
						))}
					</div>
					<p className="text-sm text-neutral-500/60">
						<span className="font-bold text-[#12123a]">{rating.totalValue}</span> {rating.totalLabel}
					</p>
				</motion.div>

				<motion.div
					initial={{ opacity: 0, y: 30 }}
					whileInView={{ opacity: 1, y: 0 }}
					viewport={{ once: true }}
					transition={{ duration: 0.5, delay: 0.1 }}
					className="p-6 md:p-8 rounded-2xl border border-[#191970]/30 bg-[#191970]/[0.06] lg:col-span-2 space-y-5"
				>
					{rating.breakdown.map((row, i) => (
						<div key={i} className="flex items-center gap-4">
							<div className="flex items-center gap-1 shrink-0 w-20">
								<span className="text-xs font-medium text-[#12123a]">{row.stars}</span>
								<Star className="w-3.5 h-3.5 text-[#b06e00] fill-[#b06e00]" />
								<span className="text-[11px] text-neutral-500/60">{row.label}</span>
							</div>
							<div className="flex-1 h-2 rounded-full bg-[#191970]/10 overflow-hidden">
								<motion.div
									initial={{ width: 0 }}
									whileInView={{ width: `${row.percent}%` }}
									viewport={{ once: true }}
									transition={{ duration: 0.8, delay: 0.2 + i * 0.1 }}
									className="h-full rounded-full bg-[#b06e00]"
								/>
							</div>
							<span className="text-xs font-semibold text-[#12123a] w-10 text-end shrink-0">{row.percent}%</span>
						</div>
					))}
				</motion.div>
			</div>

			<div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
				{rating.highlights.map((item, i) => {
					const Icon = highlightIcons[item.icon] || Sparkles
					return (
						<motion.div
							key={i}
							initial={{ opacity: 0, y: 30 }}
							whileInView={{ opacity: 1, y: 0 }}
							viewport={{ once: true }}
							transition={{ duration: 0.5, delay: 0.2 + i * 0.1 }}
							className="flex items-center gap-4 p-5 rounded-2xl border border-[#191970]/30 bg-[#191970]/[0.06] hover:bg-[#191970]/10 transition-all duration-300"
						>
							<div className="w-10 h-10 rounded-xl bg-[#191970]/10 flex items-center justify-center shrink-0">
								<Icon className="w-5 h-5 text-[#b06e00]" />
							</div>
							<div>
								<div
									className="text-xl font-bold text-[#12123a]"
									style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
								>
									{item.value}
								</div>
								<div className="text-xs text-neutral-500/60">{item.label}</div>
							</div>
						</motion.div>
					)
				})}
			</div>
		</>
	)
}
