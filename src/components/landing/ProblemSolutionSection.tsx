'use client'

import { motion } from 'framer-motion'
import { ArrowRight, BellOff, Check, Clock, CopyX, EyeOff, FileSpreadsheet, MessageSquare, Users } from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'
import type { Locale } from './landing-data'

const problemIcons = [FileSpreadsheet, EyeOff, Clock, BellOff, MessageSquare, Users, CopyX]

interface ProblemSolutionSectionProps {
  content: {
    sectionTitle: string;
    sectionSubtitle: string;
    description: string;
    problemLabel: string;
    solutionLabel: string;
    items: readonly {
      problem: {
        title: string;
        description: string;
      };
      solution: {
        title: string;
        description: string;
      };
    }[];
    cta: string;
  };
  locale: Locale;
}

export function ProblemSolutionSection({ content, locale }: ProblemSolutionSectionProps) {
  return (
    <section aria-labelledby="problem-solution-title" className="relative py-24 overflow-hidden bg-white text-[#12123a]">
      {/* Divider */}
      <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-black/10 to-transparent" />

      <div className="relative z-10 max-w-7xl mx-auto px-6" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
        {/* Section header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.6 }}
          className="mb-16"
        >
          <p className="text-xs uppercase tracking-[0.2em] text-[#b06e00] mb-4">
            {content.sectionTitle}
          </p>
          <div className="grid grid-cols-1 gap-4 items-start">
            <h2
              id="problem-solution-title"
              className="text-3xl md:text-4xl lg:text-5xl font-bold text-[#12123a] leading-tight"
              style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
            >
              {content.sectionSubtitle}
            </h2>
            <p className="text-base text-neutral-600 leading-relaxed max-w-xl">
              {content.description}
            </p>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-12 items-start" dir="ltr">
          <div dir={locale === 'ar' ? 'rtl' : 'ltr'}>
        {/* Column labels (desktop only) */}
        <div className="hidden md:grid grid-cols-2 gap-x-12 mb-4">
          <p className="text-xs uppercase tracking-[0.15em] text-red-500/80">{content.problemLabel}</p>
          <p className="text-xs uppercase tracking-[0.15em] text-[#b06e00]/80">{content.solutionLabel}</p>
        </div>

        {/* Problem / Solution pairs */}
        <ul className="space-y-2">
          {content.items.map((item, index) => {
            const ProblemIcon = problemIcons[index % problemIcons.length]
            return (
              <motion.li
                key={item.problem.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ duration: 0.5, delay: index * 0.08 }}
                className="relative grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-10 items-stretch"
              >
                {/* Problem */}
                <div className="rounded-2xl border border-transparent bg-red-500/[0.05] px-3 py-2 md:px-4 md:py-2.5">
                  <div className="flex items-start gap-2.5">
                    <span className="shrink-0 w-7 h-7 rounded-lg bg-red-500/10 text-red-500 flex items-center justify-center">
                      <ProblemIcon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-[#12123a] mb-1 leading-snug">{item.problem.title}</h3>
                      <p className="text-[13px] text-neutral-600 leading-snug">{item.problem.description}</p>
                    </div>
                  </div>
                </div>

                {/* Connector between the pair (desktop only) */}
                <span
                  aria-hidden="true"
                  className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 items-center justify-center rounded-full border border-[#b06e00]/40 bg-white text-[#b06e00]"
                >
                  <ArrowRight className={`w-4 h-4 ${locale === 'ar' ? 'rotate-180' : ''}`} />
                </span>

                {/* Solution */}
                <div className="rounded-2xl border border-transparent bg-[#191970]/[0.06] px-3 py-2 md:px-4 md:py-2.5">
                  <div className="flex items-start gap-2.5">
                    <span className="shrink-0 w-7 h-7 rounded-lg bg-[#191970]/10 text-[#b06e00] flex items-center justify-center">
                      <Check className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-[#12123a] mb-1 leading-snug">{item.solution.title}</h3>
                      <p className="text-[13px] text-neutral-600 leading-snug">{item.solution.description}</p>
                    </div>
                  </div>
                </div>
              </motion.li>
            )
          })}
        </ul>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="mt-14"
        >
          <Link
            href="/login"
            className="group inline-flex items-center gap-3 px-8 py-4 bg-[#f5a623] text-black font-semibold text-base rounded-xl hover:bg-[#e0931a] transition-all duration-300 shadow-[0_0_30px_rgba(245,166,35,0.25)] hover:shadow-[0_0_50px_rgba(245,166,35,0.4)]"
          >
            <span>{content.cta}</span>
            <ArrowRight
              className={`w-5 h-5 transition-transform duration-300 ${
                locale === 'ar' ? 'rotate-180 group-hover:-translate-x-1' : 'group-hover:translate-x-1'
              }`}
            />
          </Link>
          </motion.div>
          </div>

          {/* Right: visual */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-100px' }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="lg:mt-8 lg:sticky lg:top-28"
          >
            <Image
              src="/Solutions.png"
              alt="Rootline CRM problem and solution overview"
              width={1122}
              height={1402}
              className="h-auto w-full rounded-2xl shadow-[0_20px_60px_rgba(10,145,178,0.18)]"
            />
          </motion.div>
        </div>
      </div>
    </section>
  )
}
