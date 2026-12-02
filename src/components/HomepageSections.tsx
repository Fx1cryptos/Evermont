import React from 'react'
import { ArrowRight, ArrowUpRight, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { SignInLink } from '@/components/PublicChrome'

const brandValues = [
  ['Integrity', 'Clear information, careful language and no claims beyond what can be confirmed.'],
  ['Excellence', 'A considered experience shaped around clarity, consistency and care.'],
  ['Privacy', 'A public site that does not ask for passwords or account credentials.'],
  ['Digital innovation', 'Useful digital experiences, with availability stated honestly.'],
  ['Responsible service', 'Eligibility, terms and approvals are confirmed before anyone relies on them.'],
  ['Responsive support', 'Direct email and WhatsApp handoff when a person is needed.'],
] as const

const serviceHighlights = [
  { title: 'Everyday banking', description: 'Checking, savings and account-service information with availability clearly labeled.', image: '/images/banners/personal.webp', alt: 'Contemporary stone and timber interior', href: '/personal-banking', label: 'Explore banking' },
  { title: 'Private wealth', description: 'A more considered experience, subject to eligibility review and approval.', image: '/images/banners/wealth.webp', alt: 'City skyline at dusk reflected across calm water', href: '/private-wealth', label: 'Discover private wealth' },
  { title: 'Digital assets', description: 'Project information for the EVERMONT token on Base, with sourced data and risk notes.', image: '/images/banners/services.webp', alt: 'Minimal writing desk against a deep blue wall', href: '/digital-assets', label: 'View EVERMONT Crypto' },
] as const

export const HomeHero: React.FC = () => (
  <section className="relative isolate flex min-h-[620px] items-center overflow-hidden bg-[#071329] text-white sm:min-h-[680px]" aria-labelledby="home-title">
    <img src="/images/banners/home.webp" alt="" aria-hidden="true" loading="eager" decoding="async" className="absolute inset-0 -z-20 size-full object-cover object-center" />
    <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#06132B]/95 via-[#06132B]/78 to-[#06132B]/25" aria-hidden="true" />
    <div className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
      <div className="max-w-3xl">
        <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.24em] text-[#D8B451]"><span className="h-px w-10 bg-[#C9A227]" /> EVERMONT CREDIT UNION</p>
        <h1 id="home-title" className="mt-7 max-w-3xl font-serif text-5xl leading-[1.04] tracking-tight sm:text-6xl lg:text-7xl">Private Wealth.<br /><span className="text-[#E3C978]">Elevated Banking.</span></h1>
        <p className="mt-6 max-w-2xl text-base leading-7 text-white/85 sm:text-lg sm:leading-8">Discover a more considered approach to private wealth banking with EVERMONT. Experience modern financial services, digital convenience and responsive support within a distinguished financial ecosystem.</p>
        <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Link to="/services" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#C9A227] px-6 py-3 text-sm font-semibold text-[#10182B] transition hover:bg-[#E3C978]">Explore Our Services <ArrowRight className="size-4" aria-hidden="true" /></Link>
          <Link to="/open-account" className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/65 px-6 py-3 text-sm font-semibold text-white transition hover:border-white hover:bg-white/10">Become a Member</Link>
          <SignInLink className="inline-flex min-h-12 items-center justify-center rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#0504AA] transition hover:bg-slate-100" />
        </div>
        <div className="mt-12 flex max-w-xl items-start gap-3 border-t border-white/20 pt-5 text-sm leading-6 text-white/75"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#D8B451]" aria-hidden="true" /><span>Account access continues through the separate EVERMONT member portal. This public site does not display account information.</span></div>
      </div>
    </div>
  </section>
)

export const HomeStory: React.FC = () => (
  <section className="bg-white" aria-labelledby="home-story-title">
    <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_1fr] lg:gap-16 lg:px-12 lg:py-28">
      <figure className="overflow-hidden rounded-sm bg-[#E8E5DF]">
        <img src="/images/banners/about.webp" alt="Book-lined reading room with long timber tables and tall windows" loading="lazy" decoding="async" className="aspect-[4/3] size-full object-cover" />
      </figure>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8D6A13]">A considered perspective</p>
        <h2 id="home-story-title" className="mt-4 font-serif text-4xl leading-tight text-[#111B32] sm:text-5xl">Where Private Wealth Is Protected.</h2>
        <p className="mt-5 text-lg leading-8 text-slate-600">EVERMONT is guided by a simple standard: communicate with integrity, serve with care and make the next step clear. Our public website explains the brand and its information; account-level services continue through the separate member portal.</p>
        <p className="mt-5 text-sm font-semibold uppercase tracking-[0.16em] text-[#0504AA]">Built on Integrity. Guided by Excellence.</p>
        <Link to="/about" className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-[#0504AA] hover:underline">About EVERMONT <ArrowUpRight className="size-4" aria-hidden="true" /></Link>
      </div>
    </div>
  </section>
)

export const HomeServiceHighlights: React.FC = () => (
  <section className="bg-[#F7F8FA]" aria-labelledby="home-services-title">
    <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8D6A13]">Banking Services</p><h2 id="home-services-title" className="mt-3 max-w-xl font-serif text-4xl leading-tight text-[#111B32] sm:text-5xl">Information with a clear next step.</h2></div>
        <Link to="/services" className="inline-flex items-center gap-2 text-sm font-semibold text-[#0504AA]">View all services <ArrowRight className="size-4" aria-hidden="true" /></Link>
      </div>
      <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-600">The public site describes service categories. Availability, eligibility and terms are not assumed unless they are confirmed directly.</p>
      <div className="mt-9 grid gap-5 md:grid-cols-3">
        {serviceHighlights.map((item) => (
          <article key={item.title} className="group overflow-hidden border border-slate-200 bg-white transition hover:border-[#C9A227] hover:shadow-[0_18px_45px_rgba(10,26,54,0.10)]">
            <img src={item.image} alt={item.alt} loading="lazy" decoding="async" className="aspect-[16/10] w-full object-cover transition duration-500 group-hover:scale-[1.02]" />
            <div className="p-6"><h3 className="font-serif text-2xl text-[#111B32]">{item.title}</h3><p className="mt-3 min-h-14 text-sm leading-6 text-slate-600">{item.description}</p><Link to={item.href} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#0504AA]">{item.label} <ArrowRight className="size-4" aria-hidden="true" /></Link></div>
          </article>
        ))}
      </div>
    </div>
  </section>
)

export const HomeWealthFeature: React.FC = () => (
  <section className="bg-[#10182B] text-white" aria-labelledby="wealth-feature-title">
    <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[1.05fr_.95fr] lg:gap-16 lg:px-12 lg:py-24">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#E3C978]">Private Wealth</p>
        <h2 id="wealth-feature-title" className="mt-4 font-serif text-4xl leading-tight sm:text-5xl">A more considered financial experience.</h2>
        <p className="mt-5 max-w-xl text-base leading-7 text-white/75">EVERMONT is designed for individuals seeking a more considered financial experience. Membership is subject to eligibility review and approval.</p>
        <Link to="/private-wealth" className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-[#E3C978] hover:underline">Explore private wealth <ArrowRight className="size-4" aria-hidden="true" /></Link>
      </div>
      <figure className="overflow-hidden border border-white/15">
        <img src="/images/banners/wealth.webp" alt="City skyline at dusk reflected across calm water" loading="lazy" decoding="async" className="aspect-[4/3] size-full object-cover" />
      </figure>
    </div>
  </section>
)

export const HomePrinciples: React.FC = () => (
  <section className="bg-white" aria-labelledby="home-principles-title">
    <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
      <div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8D6A13]">Our principles</p><h2 id="home-principles-title" className="mt-3 font-serif text-4xl text-[#111B32] sm:text-5xl">Service shaped by responsibility.</h2></div>
      <div className="mt-9 grid gap-px border border-slate-200 bg-slate-200 sm:grid-cols-2 lg:grid-cols-3">
        {brandValues.map(([title, description], index) => <article key={title} className="bg-white p-6 sm:p-7"><p className="text-xs font-semibold tracking-[0.16em] text-[#9B7B2A]">0{index + 1}</p><h3 className="mt-4 font-serif text-2xl text-[#111B32]">{title}</h3><p className="mt-3 text-sm leading-6 text-slate-600">{description}</p></article>)}
      </div>
    </div>
  </section>
)

export const HomeMembershipCallout: React.FC = () => (
  <section className="border-y border-[#E8E2D3] bg-[#F8F6F0]" aria-labelledby="membership-callout-title">
    <div className="mx-auto flex max-w-7xl flex-col gap-7 px-5 py-14 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12 lg:py-16">
      <div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8D6A13]">Membership</p><h2 id="membership-callout-title" className="mt-3 font-serif text-3xl leading-tight text-[#111B32] sm:text-4xl">Start with a thoughtful conversation.</h2><p className="mt-3 text-sm leading-7 text-slate-600">Membership is subject to eligibility review and approval. An enquiry or portal registration does not guarantee membership.</p></div>
      <div className="flex flex-col gap-3 sm:flex-row"><Link to="/open-account" className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#0504AA] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#1210C6]">Become a Member</Link><SignInLink className="inline-flex min-h-12 items-center justify-center rounded-full border border-[#0504AA]/25 px-6 py-3 text-sm font-semibold text-[#0504AA] transition hover:bg-white" /></div>
    </div>
  </section>
)

export const HomeContactStrip: React.FC = () => (
  <section className="bg-white" aria-labelledby="home-contact-title">
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-16 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12">
      <div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8D6A13]">Contact EVERMONT</p><h2 id="home-contact-title" className="mt-3 font-serif text-3xl leading-tight text-[#111B32] sm:text-4xl">A conversation can be a good place to start.</h2><p className="mt-3 text-sm leading-7 text-slate-600">Reach the team by email or WhatsApp. Never include passwords, PINs, one-time codes, card security codes, seed phrases or private keys.</p></div>
      <Link to="/contact" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full border border-[#C9A227] px-6 py-3 text-sm font-semibold text-[#111B32] transition hover:bg-[#F8F6F0]">Contact Us <ArrowRight className="size-4" aria-hidden="true" /></Link>
    </div>
  </section>
)
