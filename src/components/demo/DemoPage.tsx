'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import Link from 'next/link'
import {
	ChevronDown,
	CircleCheck,
	Clock,
	MessageCircle,
	Quote,
	Rocket,
	Send,
	Target,
	type LucideIcon,
} from 'lucide-react'
import { LandingShell } from '@/components/landing/LandingShell'
import { LandingHero } from '@/components/landing/LandingHero'
import { LandingSection, SectionHeader } from '@/components/landing/LandingSection'
import { LandingCTA } from '@/components/landing/LandingCTA'
import { demoContent } from './demo-data'

const stepIcons: Record<string, LucideIcon> = {
	clock: Clock,
	target: Target,
	'message-circle': MessageCircle,
	rocket: Rocket,
}

const fieldClassName =
	'w-full px-4 py-3 rounded-lg bg-white border border-[#191970]/25 text-[#12123a] text-sm placeholder:text-neutral-400 focus:outline-none focus:border-[#f5a623] transition-all duration-300'

export function DemoPage() {
	const [submitted, setSubmitted] = useState(false)

	return (
		<LandingShell>
			{(locale) => {
				const content = demoContent[locale]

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
								<span id="form" className="block scroll-mt-28" />
								<SectionHeader
									eyebrow={content.form.eyebrow}
									title={content.form.title}
									subtitle={content.form.subtitle}
								/>
								<motion.div
									initial={{ opacity: 0, y: 30 }}
									whileInView={{ opacity: 1, y: 0 }}
									viewport={{ once: true }}
									transition={{ duration: 0.6 }}
									className="p-6 md:p-8 rounded-2xl border border-[#191970]/30 bg-[#191970]/[0.06]"
								>
									{submitted ? (
										<motion.div
											initial={{ opacity: 0, y: 20 }}
											animate={{ opacity: 1, y: 0 }}
											transition={{ duration: 0.5 }}
											className="text-center py-8"
										>
											<div className="w-14 h-14 rounded-full bg-[#f5a623]/15 flex items-center justify-center mx-auto mb-5">
												<CircleCheck className="w-7 h-7 text-[#b06e00]" />
											</div>
											<h3
												className="text-xl font-bold text-[#12123a] mb-3"
												style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
											>
												{content.form.success.title}
											</h3>
											<p className="text-sm text-neutral-500 max-w-md mx-auto leading-relaxed mb-6">
												{content.form.success.description}
											</p>
											<div className="flex flex-col sm:flex-row items-center justify-center gap-3">
												<button
													type="button"
													onClick={() => setSubmitted(false)}
													className="px-6 py-3 bg-[#f5a623] text-black text-sm font-semibold rounded-xl hover:bg-[#e0931a] hover:shadow-[0_0_30px_rgba(245,166,35,0.3)] transition-all duration-300"
												>
													{content.form.success.reset}
												</button>
												<Link
													href="/features"
													className="px-6 py-3 border border-[#191970]/40 text-[#12123a] text-sm font-semibold rounded-xl hover:bg-[#191970]/5 hover:border-[#191970]/60 transition-all duration-300"
												>
													{content.form.success.secondary}
												</Link>
											</div>
										</motion.div>
									) : (
										<form
											onSubmit={(event) => {
												event.preventDefault()
												setSubmitted(true)
											}}
											className="space-y-4"
										>
											<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
												<div>
													<label className="block text-xs text-neutral-600 mb-2">
														{content.form.fullName}
													</label>
													<input
														type="text"
														required
														placeholder={content.form.fullNamePlaceholder}
														className={fieldClassName}
													/>
												</div>
												<div>
													<label className="block text-xs text-neutral-600 mb-2">
														{content.form.email}
													</label>
													<input
														type="email"
														required
														placeholder={content.form.emailPlaceholder}
														className={fieldClassName}
													/>
												</div>
											</div>

											<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
												<div>
													<label className="block text-xs text-neutral-600 mb-2">
														{content.form.phone}
													</label>
													<input
														type="tel"
														required
														placeholder={content.form.phonePlaceholder}
														className={fieldClassName}
													/>
												</div>
												<div>
													<label className="block text-xs text-neutral-600 mb-2">
														{content.form.company}
													</label>
													<input
														type="text"
														required
														placeholder={content.form.companyPlaceholder}
														className={fieldClassName}
													/>
												</div>
											</div>

											<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
												<div>
													<label className="block text-xs text-neutral-600 mb-2">
														{content.form.teamSize}
													</label>
													<div className="relative">
														<select
															required
															defaultValue=""
															aria-label={content.form.teamSize}
															className={`${fieldClassName} appearance-none cursor-pointer pe-10`}
														>
															<option value="" disabled>
																{content.form.teamSizePlaceholder}
															</option>
															{content.form.teamSizeOptions.map((option) => (
																<option key={option} value={option}>
																	{option}
																</option>
															))}
														</select>
														<ChevronDown className="w-4 h-4 text-neutral-400 absolute end-4 top-1/2 -translate-y-1/2 pointer-events-none" />
													</div>
												</div>
												<div>
													<label className="block text-xs text-neutral-600 mb-2">
														{content.form.date}
													</label>
													<input
														type="date"
														required
														placeholder={content.form.datePlaceholder}
														className={fieldClassName}
													/>
												</div>
											</div>

											<div>
												<label className="block text-xs text-neutral-600 mb-2">
													{content.form.timeSlot}
												</label>
												<div className="relative">
													<select
														required
														defaultValue=""
														aria-label={content.form.timeSlot}
														className={`${fieldClassName} appearance-none cursor-pointer pe-10`}
													>
														<option value="" disabled>
															{content.form.timeSlotPlaceholder}
														</option>
														{content.form.timeSlotOptions.map((option) => (
															<option key={option} value={option}>
																{option}
															</option>
														))}
													</select>
													<ChevronDown className="w-4 h-4 text-neutral-400 absolute end-4 top-1/2 -translate-y-1/2 pointer-events-none" />
												</div>
											</div>

											<div>
												<label className="block text-xs text-neutral-600 mb-2">
													{content.form.message}
												</label>
												<textarea
													rows={4}
													placeholder={content.form.messagePlaceholder}
													className={`${fieldClassName} resize-none`}
												/>
											</div>

											<div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
												<p className="text-[10px] text-neutral-500 max-w-md leading-relaxed">
													{content.form.submitNote}
												</p>
												<button
													type="submit"
													className="px-6 py-3 bg-[#f5a623] text-black text-sm font-semibold rounded-xl hover:bg-[#e0931a] hover:shadow-[0_0_30px_rgba(245,166,35,0.3)] transition-all duration-300 flex items-center gap-2"
												>
													<Send className="w-4 h-4" />
													{content.form.submit}
												</button>
											</div>
										</form>
									)}
								</motion.div>
							</div>
						</LandingSection>

						<LandingSection tone="navy">
							<div className="max-w-6xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.expect.eyebrow}
									title={content.expect.title}
									subtitle={content.expect.subtitle}
									tone="navy"
								/>
								<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
									{content.expect.items.map((item, i) => {
										const Icon = stepIcons[item.icon] || Clock
										return (
											<motion.div
												key={i}
												initial={{ opacity: 0, y: 30 }}
												whileInView={{ opacity: 1, y: 0 }}
												viewport={{ once: true }}
												transition={{ duration: 0.5, delay: i * 0.1 }}
												className="p-6 rounded-2xl border border-white/10 bg-white/[0.03] hover:border-[#f5a623]/40 transition-all duration-300"
											>
												<div className="w-10 h-10 rounded-xl bg-[#f5a623]/10 flex items-center justify-center mb-4">
													<Icon className="w-5 h-5 text-[#f5a623]" />
												</div>
												<span className="text-xs font-mono text-[#f5a623]">{item.number}</span>
												<h3 className="text-base font-bold text-white mt-3 mb-2">{item.title}</h3>
												<p className="text-sm text-white/40 leading-relaxed">{item.description}</p>
											</motion.div>
										)
									})}
								</div>
							</div>
						</LandingSection>

						<LandingSection tone="light">
							<div className="max-w-6xl mx-auto px-6">
								<SectionHeader
									eyebrow={content.quotes.eyebrow}
									title={content.quotes.title}
									subtitle={content.quotes.subtitle}
								/>
								<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
									{content.quotes.items.map((item, i) => (
										<motion.div
											key={i}
											initial={{ opacity: 0, y: 30 }}
											whileInView={{ opacity: 1, y: 0 }}
											viewport={{ once: true }}
											transition={{ duration: 0.5, delay: i * 0.1 }}
											className="p-6 rounded-2xl border border-[#191970]/30 bg-[#191970]/[0.06] hover:bg-[#191970]/10 hover:border-[#191970]/50 transition-all duration-300 flex flex-col"
										>
											<Quote className="w-6 h-6 text-[#b06e00] mb-4" />
											<p className="text-sm text-neutral-600 leading-relaxed mb-6">{item.quote}</p>
											<div className="mt-auto">
												<div className="text-sm font-bold text-[#12123a]">{item.name}</div>
												<div className="text-xs text-neutral-500 mt-1">{item.role}</div>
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
