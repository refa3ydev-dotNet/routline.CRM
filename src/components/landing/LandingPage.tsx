'use client'

import { useLandingLocale } from './LandingShell'
import Footer4Col from './footer-column'
import { landingContent } from './landing-data'
import { HeroSection } from './HeroSection'

import { HowWeWorkSection } from './HowWeWorkSection'
import { FAQSection } from './FAQSection'
import { ContactSection } from './ContactSection'
import { CTASection } from './CTASection'
import { Header } from '@/components/ui/header-3'
import { BrandScroller, BrandScrollerReverse } from '@/components/ui/brand-scoller'
import { ProblemSolutionSection } from './ProblemSolutionSection'
import { DashboardShowcaseSection } from './DashboardShowcaseSection'
import { IndustriesSolutionsSection } from './IndustriesSolutionsSection'
import { ChatWidget } from './ChatWidget'

export function LandingPage() {
  const { locale, toggleLocale } = useLandingLocale()

  const content = landingContent[locale]

  return (
    <div lang={locale} className="min-h-screen bg-[#0a0a0f] text-white" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <Header locale={locale} onToggleLocale={toggleLocale} />

      {/* Sections */}
      <HeroSection content={content.hero} locale={locale} />

      {/* Brand scroller */}
      <section aria-label="Trusted brands" className="relative z-10 bg-white py-8 text-[#12123a]" dir="ltr">
        <div className="mx-auto max-w-7xl px-6">
          <BrandScroller />
          <BrandScrollerReverse />
        </div>
      </section>

      <ProblemSolutionSection content={content.problemSolution} locale={locale} />

      <DashboardShowcaseSection content={content.dashboardShowcase} locale={locale} />

      <IndustriesSolutionsSection content={content.industries} locale={locale} />

      <HowWeWorkSection content={content.howWeWork} locale={locale} />
      <FAQSection content={content.faq} locale={locale} />
      <ContactSection content={content.contact} locale={locale} />
      <CTASection content={content.cta} locale={locale} />

      {/* Footer */}
      <Footer4Col locale={locale} />

      <ChatWidget locale={locale} />
    </div>
  )
}
