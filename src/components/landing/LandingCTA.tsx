'use client'

import { motion } from 'framer-motion'
import Link from 'next/link'

interface LandingCTAProps {
	title: string
	subtitle: string
	primary: { label: string; href: string }
	secondary?: { label: string; href: string }
	badges?: readonly string[]
}

export function LandingCTA({ title, subtitle, primary, secondary, badges }: LandingCTAProps) {
	return (
		<section className="relative py-20 md:py-24 bg-white text-[#12123a]">
			<div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-black/10 to-transparent" />
			<div className="max-w-4xl mx-auto px-6 text-center">
				<motion.div
					initial={{ opacity: 0, y: 30 }}
					whileInView={{ opacity: 1, y: 0 }}
					viewport={{ once: true }}
					transition={{ duration: 0.6 }}
				>
					<h2
						className="text-3xl md:text-4xl lg:text-5xl font-bold text-[#12123a] mb-4"
						style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
					>
						{title}
					</h2>
					<p className="text-base text-neutral-500 max-w-2xl mx-auto mb-10 leading-relaxed">{subtitle}</p>

					<div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-10">
						<Link
							href={primary.href}
							className="px-8 py-3.5 bg-[#f5a623] text-black text-sm font-semibold rounded-xl hover:bg-[#e0931a] hover:shadow-[0_0_30px_rgba(245,166,35,0.3)] transition-all duration-300"
						>
							{primary.label}
						</Link>
						{secondary && (
							<Link
								href={secondary.href}
								className="px-8 py-3.5 border border-[#191970]/40 text-[#12123a] text-sm font-semibold rounded-xl hover:bg-[#191970]/5 hover:border-[#191970]/60 transition-all duration-300"
							>
								{secondary.label}
							</Link>
						)}
					</div>

					{badges && badges.length > 0 && (
						<div className="flex flex-wrap items-center justify-center gap-6">
							{badges.map((badge, i) => (
								<motion.div
									key={i}
									initial={{ opacity: 0, y: 10 }}
									whileInView={{ opacity: 1, y: 0 }}
									viewport={{ once: true }}
									transition={{ duration: 0.4, delay: 0.3 + i * 0.1 }}
									className="flex items-center gap-2"
								>
									<div className="w-4 h-4 rounded-full border border-[#f5a623]/40 flex items-center justify-center">
										<div className="w-1.5 h-1.5 rounded-full bg-[#f5a623]" />
									</div>
									<span className="text-xs text-neutral-500">{badge}</span>
								</motion.div>
							))}
						</div>
					)}
				</motion.div>
			</div>
		</section>
	)
}
