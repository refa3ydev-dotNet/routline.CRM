'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Send, Circle, Zap } from 'lucide-react'
import type { Locale } from './landing-data'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface ContactSectionProps {
  content: {
    sectionTitle: string
    sectionSubtitle: string
    description: string
    pipeline: {
      company: string
      pipelineLabel: string
      stages: readonly { name: string; status: string }[]
      note: string
    }
    nextSteps: {
      title: string
      items: readonly {
        number: string
        title: string
        description: string
      }[]
    }
    form: {
      fullName: string
      fullNamePlaceholder: string
      phone: string
      phonePlaceholder: string
      email: string
      emailPlaceholder: string
      lookingFor: string
      lookingForPlaceholder: string
      lookingForOptions: readonly string[]
      companyName: string
      companyNamePlaceholder: string
      heardAbout: string
      heardAboutPlaceholder: string
      heardAboutOptions: readonly string[]
      goals: string
      goalsPlaceholder: string
      submit: string
      responseNote: string
    }
  }
  locale: Locale
}

const CARD = 'rounded-2xl border border-[#f5a623]/30 bg-[#f5a623]/[0.03] p-6'
const INPUT = 'w-full px-3 py-2.5 rounded-lg bg-[#f5a623]/[0.03] border border-[#f5a623]/30 text-white text-sm placeholder:text-white/45 focus:outline-none focus:border-[#f5a623]/50 transition-all duration-300'
const SELECT_INPUT = `${INPUT} data-placeholder:text-white/45 [&_[data-slot=select-value]]:text-white [&_svg]:text-white/60`
const SELECT_MENU = 'p-1.5 min-w-[15rem] rounded-xl border border-[#f5a623]/30 bg-[#0d0d3f]/95 backdrop-blur-md shadow-2xl shadow-black/40'
const SELECT_OPTION = 'rounded-lg px-3 py-2.5 text-sm text-white/85 cursor-pointer transition-colors hover:bg-[#f5a623]/20 hover:text-white focus:bg-[#f5a623]/20 focus:text-white data-[highlighted]:bg-[#f5a623]/20 data-[highlighted]:text-white [&_svg]:text-[#f5a623]'

export function ContactSection({ content, locale }: ContactSectionProps) {
  const [lookingFor, setLookingFor] = useState('')
  const [heardAbout, setHeardAbout] = useState('')
  return (
      <section className="relative py-24 overflow-hidden bg-gradient-to-br from-[#191970] via-[#151560] to-[#0a0a38]">
      <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

      <div className="relative z-10 max-w-7xl mx-auto px-6" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.6 }}
          className="mb-12"
        >
          <p className="text-xs uppercase tracking-[0.2em] text-[#f5a623] mb-4">{content.sectionTitle}</p>
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white leading-tight mb-4" style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}>
            {content.sectionSubtitle}
          </h2>
          <p className="text-base text-white/70 max-w-xl leading-relaxed">{content.description}</p>
        </motion.div>

        {/* Two columns */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Pipeline + Next Steps */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="space-y-6"
          >
            {/* Pipeline Card */}
            <div className={CARD}>
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#f5a623]/10 flex items-center justify-center">
                    <Zap className="w-4 h-4 text-[#f5a623]" />
                  </div>
                  <span className="text-sm font-semibold text-white">{content.pipeline.company}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Circle className="w-2 h-2 fill-[#22c55e] text-[#22c55e]" />
                  <span className="text-[10px] uppercase tracking-wider text-[#22c55e]">Active</span>
                </div>
              </div>

              <p className="text-[10px] uppercase tracking-[0.15em] text-white/55 mb-4">{content.pipeline.pipelineLabel}</p>

              <div className="space-y-3">
                {content.pipeline.stages.map((stage, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.3, delay: 0.3 + i * 0.08 }}
                    className="flex items-center justify-between px-4 py-3 rounded-lg bg-[#f5a623]/[0.03] border border-[#f5a623]/30"
                  >
                    <span className="text-sm text-white/90">{stage.name}</span>
                    <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded ${
                      stage.status === 'ACTIVE'
                        ? 'bg-[#22c55e]/10 text-[#22c55e]'
                        : 'bg-[#f5a623]/10 text-[#f5a623]'
                    }`}>
                      {stage.status}
                    </span>
                  </motion.div>
                ))}
              </div>

              <p className="text-xs text-white/55 text-center mt-4">{content.pipeline.note}</p>
            </div>

            {/* What Happens Next */}
            <div className={CARD}>
              <h3 className="text-lg font-bold text-white mb-6">{content.nextSteps.title}</h3>
              <div className="space-y-4">
                {content.nextSteps.items.map((item, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.3, delay: 0.4 + i * 0.1 }}
                    className="flex items-start gap-4"
                  >
                    <div className="w-8 h-8 rounded-full bg-[#f5a623]/10 flex items-center justify-center shrink-0">
                      <span className="text-xs font-bold text-[#f5a623]">{item.number}</span>
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-white mb-1">{item.title}</h4>
                      <p className="text-xs text-white/65 leading-relaxed">{item.description}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>

          {/* Right: Form */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.3 }}
          >
            <form className={`${CARD} space-y-5`}>
              {/* Row 1: Full Name + Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-white/75 mb-2">{content.form.fullName} *</label>
                  <input type="text" placeholder={content.form.fullNamePlaceholder} className={INPUT} />
                </div>
                <div>
                  <label className="block text-xs text-white/75 mb-2">{content.form.phone} *</label>
                  <div className="flex min-w-0">
                    <div className="flex items-center gap-1.5 px-2.5 py-2.5 rounded-l-lg bg-[#f5a623]/[0.03] border border-r-0 border-[#f5a623]/30 shrink-0">
                      <span className="text-base">🇪🇬</span>
                      <span className="text-[11px] text-white/75">+20</span>
                    </div>
                    <input type="tel" placeholder={content.form.phonePlaceholder} className={`${INPUT} flex-1 min-w-0 rounded-l-none`} />
                  </div>
                </div>
              </div>

              {/* Row 2: Email + Looking For */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-white/75 mb-2">{content.form.email} *</label>
                  <input type="email" placeholder={content.form.emailPlaceholder} className={INPUT} />
                </div>
                <div>
                  <label className="block text-xs text-white/75 mb-2">{content.form.lookingFor} *</label>
                  <Select value={lookingFor} onValueChange={setLookingFor}>
                    <SelectTrigger className={`${SELECT_INPUT} appearance-none cursor-pointer`}>
                      <SelectValue placeholder={content.form.lookingForPlaceholder} />
                    </SelectTrigger>
                    <SelectContent className={SELECT_MENU} sideOffset={8}>
                      {content.form.lookingForOptions.map((opt, i) => (
                        <SelectItem key={i} value={opt} className={SELECT_OPTION}>{opt}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Row 3: Company + Heard About */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-white/75 mb-2">{content.form.companyName}</label>
                  <input type="text" placeholder={content.form.companyNamePlaceholder} className={INPUT} />
                </div>
                <div>
                  <label className="block text-xs text-white/75 mb-2">{content.form.heardAbout}</label>
                  <Select value={heardAbout} onValueChange={setHeardAbout}>
                    <SelectTrigger className={`${SELECT_INPUT} appearance-none cursor-pointer`}>
                      <SelectValue placeholder={content.form.heardAboutPlaceholder} />
                    </SelectTrigger>
                    <SelectContent className={SELECT_MENU} sideOffset={8}>
                      {content.form.heardAboutOptions.map((opt, i) => (
                        <SelectItem key={i} value={opt} className={SELECT_OPTION}>{opt}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Goals */}
              <div>
                <label className="block text-xs text-white/75 mb-2">{content.form.goals}</label>
                <textarea placeholder={content.form.goalsPlaceholder} rows={4} className={`${INPUT} resize-none`} />
              </div>

              {/* Submit */}
              <button type="button" className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-[#f5a623] border border-[#f5a623] text-black text-sm font-semibold rounded-lg hover:bg-[#e0931a] transition-all duration-300 cursor-pointer shadow-[0_0_20px_rgba(245,166,35,0.2)] hover:shadow-[0_0_30px_rgba(245,166,35,0.4)]">
                {content.form.submit}
                <Send className="w-4 h-4" />
              </button>

              {/* Note */}
              <p className="text-xs text-white/55 text-center">{content.form.responseNote}</p>
            </form>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
