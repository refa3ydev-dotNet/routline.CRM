'use client'

import { useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Clock } from 'lucide-react'
import { LandingShell } from '@/components/landing/LandingShell'
import { LandingHero } from '@/components/landing/LandingHero'
import { LandingSection, SectionHeader } from '@/components/landing/LandingSection'
import { LandingCTA } from '@/components/landing/LandingCTA'
import { blogContent, getPosts, type BlogLocaleContent, type BlogPost, type Locale } from './blog-data'

export function BlogPage() {
	return (
		<LandingShell>
			{(locale) => {
				const content = blogContent[locale]

				return (
					<>
						<LandingHero
							locale={locale}
							label={content.hero.label}
							title={content.hero.title}
							subtitle={content.hero.subtitle}
						/>

						<BlogListingSection content={content.listing} posts={getPosts(locale)} locale={locale} />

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

interface BlogListingSectionProps {
	content: BlogLocaleContent['listing']
	posts: BlogPost[]
	locale: Locale
}

function BlogListingSection({ content, posts, locale }: BlogListingSectionProps) {
	const [category, setCategory] = useState('all')
	const featured = posts[0]
	const categories = Array.from(new Set(posts.map((post) => post.category)))
	const rest = category === 'all' ? posts.slice(1) : posts.slice(1).filter((post) => post.category === category)
	const ArrowIcon = locale === 'ar' ? ArrowLeft : ArrowRight

	return (
		<LandingSection tone="light">
			<div className="max-w-6xl mx-auto px-6">
				<SectionHeader eyebrow={content.eyebrow} title={content.title} subtitle={content.subtitle} />

				{featured && (
					<Link href={`/blog/${featured.slug}`} className="block group mb-12">
						<motion.div
							initial={{ opacity: 0, y: 30 }}
							whileInView={{ opacity: 1, y: 0 }}
							viewport={{ once: true }}
							transition={{ duration: 0.6 }}
							className="grid grid-cols-1 md:grid-cols-2 rounded-2xl overflow-hidden border border-[#191970]/30 bg-[#191970]/[0.06] hover:bg-[#191970]/10 hover:border-[#191970]/50 transition-all duration-300"
						>
							<div className="relative min-h-[220px] bg-gradient-to-br from-[#191970] via-[#151560] to-[#0a0a38] flex items-center justify-center">
								<span className="absolute top-4 start-4 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#f5a623] text-black">
									{content.featuredBadge}
								</span>
								<span className="px-4 py-1.5 rounded-full text-xs font-medium border border-white/20 text-white/60">
									{featured.category}
								</span>
							</div>
							<div className="p-6 md:p-8 flex flex-col justify-center">
								<div className="flex items-center gap-3 text-[11px] text-neutral-500/60 mb-3">
									<span>{featured.date}</span>
									<span className="flex items-center gap-1">
										<Clock className="w-3 h-3" />
										{featured.readTime}
									</span>
								</div>
								<h3
									className="text-xl md:text-2xl font-bold text-[#12123a] mb-3 group-hover:text-[#b06e00] transition-colors duration-300"
									style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
								>
									{featured.title}
								</h3>
								<p className="text-sm text-neutral-500/60 leading-relaxed mb-5">{featured.excerpt}</p>
								<div className="flex items-center justify-between gap-3">
									<div className="flex items-center gap-2">
										<div className="w-7 h-7 rounded-full bg-[#191970]/10 border border-[#191970]/25 flex items-center justify-center">
											<span className="text-[10px] font-bold text-[#191970]">{authorInitials(featured.author)}</span>
										</div>
										<span className="text-xs text-neutral-500/60">
											{featured.author} — {featured.authorRole}
										</span>
									</div>
									<span className="flex items-center gap-1.5 text-xs font-semibold text-[#b06e00] shrink-0">
										{content.readMore}
										<ArrowIcon className="w-4 h-4 group-hover:scale-110 transition-transform duration-300" />
									</span>
								</div>
							</div>
						</motion.div>
					</Link>
				)}

				<div className="flex flex-wrap items-center justify-center gap-3 mb-10">
					<button
						type="button"
						onClick={() => setCategory('all')}
						className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-300 cursor-pointer ${
							category === 'all'
								? 'bg-[#f5a623] text-black border border-[#f5a623] hover:bg-[#e0931a]'
								: 'border border-[#191970]/30 bg-[#191970]/[0.06] text-[#12123a] hover:bg-[#191970]/10 hover:border-[#191970]/50'
						}`}
					>
						{content.all}
					</button>
					{categories.map((item) => (
						<button
							key={item}
							type="button"
							onClick={() => setCategory(item)}
							className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-300 cursor-pointer ${
								category === item
									? 'bg-[#f5a623] text-black border border-[#f5a623] hover:bg-[#e0931a]'
									: 'border border-[#191970]/30 bg-[#191970]/[0.06] text-[#12123a] hover:bg-[#191970]/10 hover:border-[#191970]/50'
							}`}
						>
							{item}
						</button>
					))}
				</div>

				{rest.length === 0 ? (
					<motion.p
						initial={{ opacity: 0 }}
						whileInView={{ opacity: 1 }}
						viewport={{ once: true }}
						transition={{ duration: 0.4 }}
						className="text-center text-sm text-neutral-500/60"
					>
						{content.empty}
					</motion.p>
				) : (
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
						{rest.map((post, i) => (
							<Link key={post.slug} href={`/blog/${post.slug}`} className="group flex">
								<motion.div
									initial={{ opacity: 0, y: 30 }}
									whileInView={{ opacity: 1, y: 0 }}
									viewport={{ once: true }}
									transition={{ duration: 0.5, delay: (i % 3) * 0.08 }}
									className="w-full h-full rounded-2xl overflow-hidden border border-[#191970]/30 bg-[#191970]/[0.06] hover:bg-[#191970]/10 hover:border-[#191970]/50 transition-all duration-300 flex flex-col"
								>
									<div className="relative aspect-video bg-gradient-to-br from-[#191970] via-[#151560] to-[#0a0a38] flex items-end p-4">
										<span className="px-2.5 py-1 rounded-full text-[11px] font-medium border border-white/20 text-white/70">
											{post.category}
										</span>
									</div>
									<div className="p-5 flex flex-col flex-1">
										<h3 className="text-base font-bold text-[#12123a] mb-2 group-hover:text-[#b06e00] transition-colors duration-300">
											{post.title}
										</h3>
										<p className="text-sm text-neutral-500/60 leading-relaxed mb-4">{post.excerpt}</p>
										<div className="mt-auto pt-4 border-t border-[#191970]/15">
											<div className="flex items-center gap-3 text-[11px] text-neutral-500/60 mb-3">
												<span>{post.date}</span>
												<span className="flex items-center gap-1">
													<Clock className="w-3 h-3" />
													{post.readTime}
												</span>
											</div>
											<div className="flex items-center justify-between gap-3">
												<div className="flex items-center gap-2 min-w-0">
													<div className="w-6 h-6 rounded-full bg-[#191970]/10 border border-[#191970]/25 flex items-center justify-center shrink-0">
														<span className="text-[9px] font-bold text-[#191970]">{authorInitials(post.author)}</span>
													</div>
													<span className="text-xs text-neutral-500/60 truncate">{post.author}</span>
												</div>
												<ArrowIcon className="w-4 h-4 text-[#b06e00] group-hover:scale-110 transition-transform duration-300 shrink-0" />
											</div>
										</div>
									</div>
								</motion.div>
							</Link>
						))}
					</div>
				)}
			</div>
		</LandingSection>
	)
}

function authorInitials(name: string): string {
	return name
		.split(' ')
		.filter(Boolean)
		.slice(0, 2)
		.map((word) => word.charAt(0))
		.join('')
}
