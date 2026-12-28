import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { BrandAssetImage } from '@/components/BrandAssetImage'
import { PageMeta } from '@/components/PageMeta'
import { PublicChrome } from '@/components/PublicChrome'
import { pageByPath, REGISTER_URL } from '@/content/publicPages'

const principles = [
  ['Integrity', 'Communicate what is known and leave unverified claims unpublished.'],
  ['Excellence', 'Make each interaction considered, consistent and clear.'],
  ['Privacy', 'Keep credentials and sensitive account details out of public forms and chat.'],
  ['Digital innovation', 'Use digital tools where they are connected and describe their limits.'],
  ['Responsible service', 'Confirm eligibility, availability and terms before anyone relies on them.'],
  ['Responsive support', 'Make direct email and WhatsApp handoff easy to find.'],
] as const

const membershipPoints = [
  {
    title: 'Eligibility review',
    body: 'Membership is subject to eligibility review and approval. An enquiry or portal registration does not automatically create an account or guarantee membership.',
  },
  {
    title: 'A separate member portal',
    body: 'Registration, sign-in and account-specific services take place in the existing member portal at app.evermontcredit.online. This public website does not receive or approve an application.',
  },
  {
    title: 'Services and availability',
    body: 'Checking, savings, transfers, payments, lending, retirement and digital-asset services may depend on eligibility, provider arrangements and approval. Contact EVERMONT to confirm what is currently available.',
  },
] as const

export const AboutPage: React.FC = () => {
  const seo = pageByPath('/about')!

  return (
    <PublicChrome>
      <PageMeta title={seo.title} description={seo.description} path={seo.path} image={seo.image} jsonLd={seo.jsonLd} />
      <main id="main">
        <nav aria-label="Breadcrumb" className="mx-auto flex max-w-7xl items-center gap-2 px-5 py-3 text-xs text-evermont-muted sm:px-8 lg:px-12">
          <Link to="/" className="font-semibold text-evermont-blue underline-offset-4 hover:underline">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="truncate">{seo.title.split('|')[0].trim()}</span>
        </nav>

        <section className="relative isolate overflow-hidden bg-evermont-dark text-evermont-white" aria-labelledby="about-title">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_90%_0%,rgba(5,4,170,.35),transparent_38%)]" aria-hidden="true" />
          <div className="relative mx-auto max-w-7xl px-5 pb-36 pt-12 sm:px-8 sm:pb-40 sm:pt-16 lg:px-12 lg:pb-44 lg:pt-20">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-evermont-gold">About EVERMONT Credit Union</p>
            <h1 id="about-title" className="mt-6 max-w-5xl font-serif text-5xl leading-[1.03] tracking-tight text-balance sm:text-6xl lg:text-7xl">Built on Integrity.<br className="hidden sm:block" /> Guided by Excellence.</h1>
            <div className="mt-8 flex max-w-4xl flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <p className="max-w-2xl text-base leading-7 text-evermont-white/82 sm:text-lg sm:leading-8">A considered approach to private wealth, financial information, digital access and responsible service — shaped around clarity, privacy and the confidence to take the next step.</p>
              <p className="shrink-0 border-l-2 border-evermont-gold pl-4 text-xs font-semibold uppercase tracking-[0.18em] text-evermont-gold lg:mb-1">Private Wealth.<br />Personal Service.</p>
            </div>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link to="/open-account" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-evermont-gold px-6 py-3 text-sm font-semibold text-evermont-dark transition hover:bg-evermont-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-white">Explore Membership<ArrowRight className="size-4" aria-hidden="true" /></Link>
              <Link to="/contact" className="inline-flex min-h-11 items-center justify-center rounded-full border border-evermont-white/45 px-6 py-3 text-sm font-semibold text-evermont-white transition hover:border-evermont-gold hover:text-evermont-gold">Contact Us</Link>
            </div>
          </div>
        </section>

        <div className="relative z-10 mx-auto -mt-24 max-w-6xl px-5 sm:-mt-28 sm:px-8 lg:-mt-32 lg:px-12">
          <figure className="overflow-hidden rounded-[1.75rem] border border-evermont-border bg-evermont-light shadow-2xl sm:rounded-[2.25rem]">
            <BrandAssetImage
              asset="aboutStorefront"
              alt="EVERMONT Credit Union storefront artwork with blue signage, white stone facade and glass entrance."
              className="w-full"
              imageClassName="size-full object-cover"
              objectFit="cover"
              loading="eager"
              sizes="(min-width: 1152px) 1056px, 100vw"
            />
          </figure>
        </div>

        <section className="bg-evermont-white" aria-labelledby="about-purpose">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[.68fr_1.32fr] lg:gap-20 lg:px-12 lg:py-24">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Our purpose</p>
              <h2 id="about-purpose" className="mt-3 font-serif text-4xl leading-tight text-evermont-dark text-balance sm:text-5xl">Make the next financial step clear.</h2>
            </div>
            <div className="space-y-5 text-base leading-8 text-evermont-muted">
              <p className="text-lg leading-8 text-evermont-dark sm:text-xl sm:leading-9">EVERMONT Credit Union brings together personal service, financial insight and modern digital access in one considered public experience.</p>
              <p>This website introduces the EVERMONT brand, the financial-service information available here and the separate member portal. It is designed to help visitors understand the next step without overstating what is confirmed.</p>
              <p>Our purpose is to communicate responsibly, respect visitor privacy and distinguish confirmed services from information that still requires verification. We do not publish unverified rates, guarantees, regulatory approvals, deposit-insurance claims or product availability on this public site.</p>
            </div>
          </div>
        </section>

        <section className="border-y border-evermont-border bg-evermont-light" aria-labelledby="about-commitment">
          <div className="mx-auto grid max-w-7xl gap-5 px-5 py-14 sm:px-8 lg:grid-cols-2 lg:px-12 lg:py-20">
            <article className="flex flex-col justify-between rounded-[2rem] bg-evermont-dark p-7 text-evermont-white sm:p-10">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-gold">Our mission</p>
                <h2 id="about-commitment" className="mt-4 max-w-md font-serif text-4xl leading-tight text-balance">Clarity at the center of every interaction.</h2>
              </div>
              <p className="mt-10 max-w-xl text-sm leading-7 text-evermont-white/75">To communicate financial information responsibly, respect visitor privacy and distinguish confirmed services from information that needs verification — so each visitor can make an informed next step.</p>
            </article>
            <article className="flex flex-col justify-between rounded-[2rem] border border-evermont-border bg-evermont-white p-7 sm:p-10">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Our commitment</p>
                <h2 className="mt-4 max-w-md font-serif text-4xl leading-tight text-evermont-dark text-balance">A distinguished experience, grounded in responsibility.</h2>
              </div>
              <p className="mt-10 max-w-xl text-sm leading-7 text-evermont-muted">Digital convenience and human support are paired with straightforward language, careful boundaries and respect for the people behind every enquiry.</p>
            </article>
          </div>
        </section>

        <section className="bg-evermont-white" aria-labelledby="about-membership">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Membership &amp; financial services</p>
              <h2 id="about-membership" className="mt-3 font-serif text-4xl leading-tight text-evermont-dark text-balance sm:text-5xl">Membership, explained plainly.</h2>
              <p className="mt-4 text-base leading-7 text-evermont-muted">EVERMONT is designed for individuals seeking a more considered financial experience. Membership and service availability are confirmed through the appropriate review process.</p>
            </div>
            <div className="mt-10 grid gap-8 border-t border-evermont-border pt-8 md:grid-cols-3">
              {membershipPoints.map((point) => (
                <article key={point.title}>
                  <h3 className="font-serif text-2xl text-evermont-dark">{point.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-evermont-muted">{point.body}</p>
                </article>
              ))}
            </div>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link to="/open-account" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-evermont-dark px-6 py-3 text-sm font-semibold text-evermont-white transition hover:bg-evermont-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2">View membership steps<ArrowRight className="size-4" aria-hidden="true" /></Link>
              <a href={REGISTER_URL} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-evermont-blue px-6 py-3 text-sm font-semibold text-evermont-blue transition hover:bg-evermont-light">Continue to member registration<ArrowUpRight className="size-4" aria-hidden="true" /></a>
            </div>
          </div>
        </section>

        <section className="border-y border-evermont-border bg-evermont-light" aria-labelledby="about-values">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">What guides us</p>
              <h2 id="about-values" className="mt-3 font-serif text-4xl leading-tight text-evermont-dark text-balance sm:text-5xl">Principles, not promises.</h2>
              <p className="mt-4 text-sm leading-7 text-evermont-muted">The standards that shape how EVERMONT communicates, handles information and approaches service.</p>
            </div>
            <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {principles.map(([title, description]) => (
                <article key={title} className="border-t border-evermont-gold/70 pt-5">
                  <h3 className="font-serif text-2xl text-evermont-dark">{title}</h3>
                  <p className="mt-2 text-sm leading-7 text-evermont-muted">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-evermont-white" aria-labelledby="about-next">
          <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-14 sm:px-8 md:flex-row md:items-end md:justify-between lg:px-12 lg:py-16">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Take the next step</p>
              <h2 id="about-next" className="mt-3 font-serif text-4xl leading-tight text-evermont-dark text-balance">Discover the EVERMONT approach.</h2>
              <p className="mt-3 text-sm leading-7 text-evermont-muted">Explore private wealth and service information, or contact the team to confirm what is currently available.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/private-wealth" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-evermont-dark px-6 py-3 text-sm font-semibold text-evermont-white transition hover:bg-evermont-blue">Private Wealth<ArrowRight className="size-4" aria-hidden="true" /></Link>
              <Link to="/services" className="inline-flex min-h-11 items-center justify-center rounded-full border border-evermont-border px-6 py-3 text-sm font-semibold text-evermont-blue transition hover:border-evermont-blue">Explore Services</Link>
            </div>
          </div>
        </section>
      </main>
    </PublicChrome>
  )
}

export default AboutPage
