'use client'

import { motion } from 'framer-motion'
import { Factory, GraduationCap, HeartPulse, House, Landmark, Store } from 'lucide-react'
import type { Locale } from './landing-data'

const iconMap = {
  house: House,
  'heart-pulse': HeartPulse,
  'graduation-cap': GraduationCap,
  store: Store,
  factory: Factory,
  landmark: Landmark,
} as const

interface IndustriesSolutionsSectionProps {
  content: {
    sectionTitle: string;
    sectionSubtitle: string;
    description: string;
    listTitle: string;
    items: readonly {
      title: string;
      description: string;
      icon: keyof typeof iconMap;
    }[];
  };
  locale: Locale;
}

export function IndustriesSolutionsSection({ content, locale }: IndustriesSolutionsSectionProps) {
  return (
    <section aria-labelledby="industries-solutions-title" className="relative py-24 overflow-hidden bg-white text-[#12123a]">
      {/* Divider */}
      <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-black/10 to-transparent" />

      <div className="relative z-10 max-w-7xl mx-auto px-6" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
        {/* Section header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.6 }}
          className="mb-10"
        >
          <p className="text-xs uppercase tracking-[0.2em] text-[#b06e00] mb-4">
            {content.sectionTitle}
          </p>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            <h2
              id="industries-solutions-title"
              className="text-3xl md:text-4xl lg:text-5xl font-bold text-[#12123a] leading-tight"
              style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
            >
              {content.sectionSubtitle}
            </h2>
            <p className="text-base text-neutral-600 leading-relaxed lg:pt-2">
              {content.description}
            </p>
          </div>
        </motion.div>

        {/* List heading */}
        <motion.h3
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-lg md:text-xl font-bold text-[#12123a] mb-6"
        >
          {content.listTitle}
        </motion.h3>

        {/* Industry cards */}
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {content.items.map((item, index) => {
            const Icon = iconMap[item.icon]
            return (
              <motion.li
                key={item.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: index * 0.06 }}
                className="group flex flex-col p-6 rounded-2xl border bg-[#191970]/[0.06] border-[#191970]/30 hover:bg-[#191970]/10 hover:border-[#191970]/50 transition-all duration-300"
              >
                <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4 bg-[#191970]/10 text-[#b06e00] group-hover:bg-[#191970]/15 transition-colors duration-300">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <h4 className="text-base font-semibold text-[#12123a] mb-2">{item.title}</h4>
                <p className="text-sm text-neutral-600 leading-relaxed">{item.description}</p>
              </motion.li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
