'use client'

import Image from 'next/image'
import Link from 'next/link'
import type { Locale } from './landing-data'

interface HeroSectionProps {
  content: {
    badge: string;
    title: string;
    subtitle: string;
    cta: string;
  };
  locale: Locale;
}

const STATS = [
  { value: '10K+', label: 'Active Users' },
  { value: '35%', label: 'Higher Conversion' },
  { value: '24/7', label: 'Automation' },
] as const

export function HeroSection(_props: HeroSectionProps) {
  return (
    <section
      className="relative overflow-hidden bg-gradient-to-br from-[#191970] via-[#151560] to-[#0a0a38] pt-48 pb-24 md:pt-64"
      dir="ltr"
    >
      {/* Ambient glows */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 right-0 h-[520px] w-[520px] rounded-full bg-[#f5a623]/10 blur-[130px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-0 left-1/4 h-[340px] w-[340px] rounded-full bg-[#8b8bdc]/10 blur-[120px]"
      />

      <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-center gap-14 px-6 lg:grid-cols-[1.05fr_1fr]">
        {/* Copy */}
        <div>
          <p className="text-sm font-medium text-[#f5a623]">
            More Leads. More Sales. Less Hassle.
          </p>

          <h1
            className="mt-4 text-4xl font-bold leading-[1.08] tracking-tight text-white md:text-5xl lg:text-6xl"
            style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
          >
            The All-in-One CRM for Your Business
          </h1>

          <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/60">
            Manage your leads, track your sales, and grow your business — all in one powerful
            platform.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href="/login"
              className="inline-flex items-center rounded-lg bg-[#f5a623] px-7 py-3.5 text-sm font-semibold text-black transition-all duration-300 hover:bg-[#e0931a]"
            >
              Start Free Trial
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center rounded-lg border border-[#f5a623] bg-transparent px-6 py-3 text-sm font-semibold text-white transition-all duration-300 hover:bg-[#f5a623]/20"
            >
              Contact Us
            </Link>
          </div>

          {/* Stats */}
          <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6">
            {STATS.map((stat) => (
              <div key={stat.label}>
                <dt className="sr-only">{stat.label}</dt>
                <dd className="text-3xl font-bold text-white">{stat.value}</dd>
                <dd className="mt-1 text-sm text-white/50">{stat.label}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Product visual */}
        <div className="relative">
          {/* browser frame */}
          <div className="relative rounded-2xl border border-white/10 bg-white/[0.03] p-2 shadow-2xl shadow-black/50">
            <div className="flex items-center gap-1.5 px-2 pb-2">
              <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-white/15" />
              <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-white/15" />
              <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-white/15" />
              <span
                aria-hidden
                dir="ltr"
                className="ms-2 h-6 min-w-0 flex-1 truncate rounded-md bg-white/5 px-2 text-[10px] leading-6 text-white/40"
              >
                app.rootline-crm.com/reports
              </span>
            </div>
            <Image
              src="/screenshots/reports-executive.png"
              alt="Rootline CRM reports dashboard"
              width={1280}
              height={800}
              priority
              className="h-auto w-full rounded-xl"
            />
          </div>

          {/* phone mock */}
          <div
            aria-hidden
            className="absolute -bottom-10 -right-4 hidden w-40 overflow-hidden rounded-[2rem] border-[6px] border-white/10 bg-black shadow-2xl shadow-black/60 md:block lg:-right-10 lg:w-44"
          >
            <div className="flex justify-center bg-black py-1.5">
              <span className="h-1.5 w-16 rounded-full bg-white/20" />
            </div>
            <Image
              src="/screenshots/contacts-table.png"
              alt=""
              width={1280}
              height={800}
              className="h-64 w-full object-cover object-top"
            />
          </div>
        </div>
      </div>
    </section>
  )
}
