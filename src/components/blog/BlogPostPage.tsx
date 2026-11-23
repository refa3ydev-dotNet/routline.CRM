'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, CalendarDays, Clock, User } from 'lucide-react'
import { LandingShell } from '@/components/landing/LandingShell'
import { LandingSection, SectionHeader } from '@/components/landing/LandingSection'
import { LandingCTA } from '@/components/landing/LandingCTA'
import { blogContent, getPosts, type BlogPost } from './blog-data'

interface BlogPostPageProps {
	post: BlogPost
}

export function BlogPostPage({ post }: BlogPostPageProps) {
	return (
		<LandingShell>
			{(locale) => {
				const content = blogContent[locale]
				const related = getPosts(locale)
					.filter((item) => item.slug !== post.slug)
					.slice(0, 3)
				const BackIcon = locale === 'ar' ? ArrowRight : ArrowLeft

				return (
					<>
						<section className="relative pt-32 pb-16 overflow-hidden bg-gradient-to-br from-[#191970] via-[#151560] to-[#0a0a38]">
							<div className="absolute inset-0 bg-gradient-to-b from-[#f5a623]/[0.03] to-transparent" />
							<div className="relative z-10 max-w-4xl mx-auto px-6">
								<motion.div
									initial={{ opacity: 0, y: 30 }}
									animate={{ opacity: 1, y: 0 }}
									transition={{ duration: 0.7 }}
								>
									<nav className="flex flex-wrap items-center gap-2 text-xs text-white/30 mb-6">
										<Link href="/" className="hover:text-white/60 transition-colors">
											{locale === 'ar' ? 'الرئيسية' : 'Home'}
										</Link>
										<span>/</span>
										<Link href="/blog" className="hover:text-white/60 transition-colors">
											{content.hero.label}
										</Link>
										<span>/</span>
										<span className="text-white/60">{post.title}</span>
									</nav>

									<span className="inline-block px-3 py-1 rounded-full text-[11px] font-medium border border-[#f5a623]/30 bg-[#f5a623]/[0.06] text-[#f5a623] mb-5">
										{post.category}
									</span>

									<h1
										className="text-3xl md:text-4xl lg:text-5xl font-bold text-white leading-tight mb-6"
										style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
									>
										{post.title}
									</h1>

									<div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-xs text-white/40">
										<span className="flex items-center gap-1.5">
											<User className="w-3.5 h-3.5 text-[#f5a623]" />
											{post.author} — {post.authorRole}
										</span>
										<span className="flex items-center gap-1.5">
											<CalendarDays className="w-3.5 h-3.5 text-[#f5a623]" />
											{post.date}
										</span>
										<span className="flex items-center gap-1.5">
											<Clock className="w-3.5 h-3.5 text-[#f5a623]" />
											{post.readTime}
										</span>
									</div>
								</motion.div>
							</div>
						</section>

						<LandingSection tone="light">
							<div className="max-w-3xl mx-auto px-6">
								<motion.div
									initial={{ opacity: 0, y: 30 }}
									whileInView={{ opacity: 1, y: 0 }}
									viewport={{ once: true }}
									transition={{ duration: 0.6 }}
								>
									{post.body.map((paragraph, i) => (
										<p key={i} className="text-base md:text-lg text-neutral-500/60 leading-relaxed mb-6">
											{paragraph}
										</p>
									))}
								</motion.div>

								<motion.div
									initial={{ opacity: 0, y: 20 }}
									whileInView={{ opacity: 1, y: 0 }}
									viewport={{ once: true }}
									transition={{ duration: 0.5, delay: 0.1 }}
									className="mt-10 pt-8 border-t border-[#191970]/15"
								>
									<p className="text-xs uppercase tracking-[0.2em] text-[#b06e00] mb-4">{content.article.tagsLabel}</p>
									<div className="flex flex-wrap gap-2">
										{post.tags.map((tag) => (
											<span
												key={tag}
												className="px-3 py-1.5 rounded-xl text-xs font-medium border border-[#191970]/30 bg-[#191970]/[0.06] text-[#12123a]"
											>
												{tag}
											</span>
										))}
									</div>

									<Link
										href="/blog"
										className="inline-flex items-center gap-2 mt-8 text-sm font-semibold text-[#b06e00] hover:text-[#12123a] transition-colors duration-300 group"
									>
										<BackIcon className="w-4 h-4 group-hover:scale-110 transition-transform duration-300" />
										{content.article.backToBlog}
									</Link>
								</motion.div>
							</div>

							{related.length > 0 && (
								<div className="max-w-6xl mx-auto px-6 mt-16 pt-12 border-t border-[#191970]/15">
									<SectionHeader title={content.article.relatedTitle} />
									<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
										{related.map((item, i) => (
											<Link key={item.slug} href={`/blog/${item.slug}`} className="group flex">
												<motion.div
													initial={{ opacity: 0, y: 30 }}
													whileInView={{ opacity: 1, y: 0 }}
													viewport={{ once: true }}
													transition={{ duration: 0.5, delay: i * 0.08 }}
													className="w-full h-full rounded-2xl overflow-hidden border border-[#191970]/30 bg-[#191970]/[0.06] hover:bg-[#191970]/10 hover:border-[#191970]/50 transition-all duration-300 flex flex-col"
												>
													<div className="relative aspect-video bg-gradient-to-br from-[#191970] via-[#151560] to-[#0a0a38] flex items-end p-4">
														<span className="px-2.5 py-1 rounded-full text-[11px] font-medium border border-white/20 text-white/70">
															{item.category}
														</span>
													</div>
													<div className="p-5 flex flex-col flex-1">
														<h3 className="text-base font-bold text-[#12123a] mb-2 group-hover:text-[#b06e00] transition-colors duration-300">
															{item.title}
														</h3>
														<p className="text-sm text-neutral-500/60 leading-relaxed mb-4">{item.excerpt}</p>
														<div className="mt-auto flex items-center gap-3 text-[11px] text-neutral-500/60">
															<span>{item.date}</span>
															<span className="flex items-center gap-1">
																<Clock className="w-3 h-3" />
																{item.readTime}
															</span>
														</div>
													</div>
												</motion.div>
											</Link>
										))}
									</div>
								</div>
							)}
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
