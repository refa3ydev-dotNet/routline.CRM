'use client'

import { motion } from 'framer-motion'
import { ArrowRight, Check, Handshake, Megaphone } from 'lucide-react'
import Image from 'next/image'
import type { Locale } from './landing-data'

const iconMap = {
  megaphone: Megaphone,
  handshake: Handshake,
} as const

interface DashboardShowcaseSectionProps {
  content: {
    sectionTitle: string;
    sectionSubtitle: string;
    description: string;
    steps: readonly {
      title: string;
      description: string;
      icon: keyof typeof iconMap;
    }[];
    checklist: readonly string[];
    imageAlt: string;
  };
  locale: Locale;
}

export function DashboardShowcaseSection({ content, locale }: DashboardShowcaseSectionProps) {
  return (
    <section
      aria-labelledby="dashboard-showcase-title"
      className="relative py-24 overflow-hidden bg-gradient-to-br from-[#191970] via-[#151560] to-[#0a0a38]"
    >
      {/* Divider */}
      <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

      <div className="relative z-10 max-w-7xl mx-auto px-6" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Text column */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-100px' }}
            transition={{ duration: 0.6 }}
          >
            <p className="text-xs uppercase tracking-[0.2em] text-[#f5a623] mb-4">
              {content.sectionTitle}
            </p>
            <h2
              id="dashboard-showcase-title"
              className="text-3xl md:text-4xl lg:text-5xl font-bold text-white leading-tight"
              style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
            >
              {content.sectionSubtitle}
            </h2>
            <p className="mt-4 text-base text-white/60 leading-relaxed max-w-lg">
              {content.description}
            </p>

            {/* Steps */}
            <ol className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-6">
              {content.steps.map((step, index) => {
                const StepIcon = iconMap[step.icon]
                return (
                  <li key={step.title}>
                    <div className="flex items-center gap-3 mb-4">
                      <span className="shrink-0 w-12 h-12 rounded-full border border-[#f5a623]/30 bg-[#f5a623]/10 text-[#f5a623] flex items-center justify-center">
                        <StepIcon className="w-5 h-5" aria-hidden="true" />
                      </span>
                      {index < content.steps.length - 1 && (
                        <ArrowRight
                          aria-hidden="true"
                          className={`hidden sm:block w-5 h-5 text-[#f5a623]/60 ${
                            locale === 'ar' ? 'rotate-180' : ''
                          }`}
                        />
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-white mb-1.5">{step.title}</h3>
                    <p className="text-sm text-white/60 leading-relaxed">{step.description}</p>
                  </li>
                )
              })}
            </ol>

            {/* Checklist */}
            <ul className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {content.checklist.map((item) => (
                <li key={item} className="flex items-center gap-2.5 text-sm text-white/70">
                  <span
                    aria-hidden="true"
                    className="shrink-0 w-5 h-5 rounded-md bg-[#f5a623]/10 text-[#f5a623] flex items-center justify-center"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </motion.div>

          {/* Dashboard visual */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-100px' }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="relative"
          >
            <div
              aria-hidden="true"
              className="absolute -inset-6 rounded-[2rem] bg-[#f5a623]/10 blur-3xl"
            />
            <div className="relative rounded-2xl border border-white/10 bg-white/[0.03] p-2 shadow-2xl shadow-black/50">
              <Image
                src="/screenshots/reports-executive.png"
                alt={content.imageAlt}
                width={1280}
                height={800}
                className="h-auto w-full rounded-xl"
              />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
