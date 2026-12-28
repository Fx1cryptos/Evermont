import React from 'react'
import { Link } from 'react-router-dom'
import { PublicDocument } from '@/components/PageBanner'

const principles = [
  ['Integrity', 'Communicate what is known and leave unverified claims unpublished.'],
  ['Excellence', 'Make each interaction considered, consistent and clear.'],
  ['Privacy', 'Keep credentials and sensitive account details out of public forms and chat.'],
  ['Digital innovation', 'Use digital tools where they are connected and describe their limits.'],
  ['Responsible service', 'Confirm eligibility, availability and terms before anyone relies on them.'],
  ['Responsive support', 'Make direct email and WhatsApp handoff easy to find.'],
] as const

export const AboutPage: React.FC = () => (
  <PublicDocument path="/about" eyebrow="About EVERMONT" title="Built on Integrity. Guided by Excellence." lede="A considered approach to private wealth, financial information, digital access and responsible service." imageAlt="EVERMONT storefront brand artwork with blue signage, a white facade and stone exterior." actions={[{ href: '/services', label: 'Explore Banking Services' }, { href: '/contact', label: 'Contact Us' }]}>
    <section className="bg-evermont-white" aria-labelledby="about-vision">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[.7fr_1.3fr] lg:gap-16 lg:px-12 lg:py-24">
        <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Our approach</p><h2 id="about-vision" className="mt-3 font-serif text-4xl leading-tight text-evermont-dark">Modern financial services, with clarity at the center.</h2></div>
        <div className="space-y-5 text-base leading-8 text-evermont-muted">
          <p>EVERMONT’s private-wealth positioning is grounded in discretion, careful communication and a clear understanding of what is confirmed. The public website explains the brand and its information; account-level services remain in the separate member portal.</p>
          <p>We do not publish unverified rates, guarantees, regulatory approvals, deposit-insurance claims or product availability. Account-specific services and eligibility must be confirmed through the appropriate member or support channel.</p>
          <p className="font-semibold text-evermont-dark">This public page does not make a claim about a banking licence, regulatory approval or institutional history.</p>
        </div>
      </div>
    </section>
    <section className="border-y border-evermont-border bg-evermont-light" aria-labelledby="about-mission">
      <div className="mx-auto grid max-w-7xl md:grid-cols-2">
        <article className="border-b border-evermont-border px-5 py-12 sm:px-8 lg:px-12 lg:py-16 md:border-b-0 md:border-r"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Our mission</p><h2 id="about-mission" className="mt-4 font-serif text-3xl leading-tight text-evermont-dark">Make the next step clear.</h2><p className="mt-4 max-w-xl text-sm leading-7 text-evermont-muted">To communicate financial information responsibly, respect visitor privacy and distinguish confirmed services from information that needs verification.</p></article>
        <article className="bg-evermont-dark px-5 py-12 text-evermont-white sm:px-8 lg:px-12 lg:py-16"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-gold">Our vision</p><h2 className="mt-4 font-serif text-3xl leading-tight">A distinguished experience, grounded in responsibility.</h2><p className="mt-4 max-w-xl text-sm leading-7 text-evermont-white/75">A modern private-wealth brand where digital convenience and human support are paired with straightforward language and careful boundaries.</p></article>
      </div>
    </section>
    <section className="bg-evermont-white" aria-labelledby="about-values">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">What guides us</p><h2 id="about-values" className="mt-3 font-serif text-4xl text-evermont-dark sm:text-5xl">Principles, not promises.</h2>
        <div className="mt-9 grid gap-px border border-evermont-border bg-evermont-border sm:grid-cols-2 lg:grid-cols-3">
          {principles.map(([title, description]) => <article key={title} className="bg-evermont-white p-6 sm:p-7"><h3 className="font-serif text-2xl text-evermont-blue">{title}</h3><p className="mt-3 text-sm leading-6 text-evermont-muted">{description}</p></article>)}
        </div>
      </div>
    </section>
    <section className="bg-evermont-light">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-14 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12 lg:py-16">
        <div><h2 className="font-serif text-3xl text-evermont-dark">Discover the EVERMONT approach.</h2><p className="mt-3 max-w-2xl text-sm leading-7 text-evermont-muted">Explore service information or contact the team to confirm what is currently available.</p></div>
        <Link to="/private-wealth" className="inline-flex min-h-11 items-center justify-center border border-evermont-gold px-6 py-3 text-sm font-semibold text-evermont-dark hover:bg-evermont-white">Private Wealth</Link>
      </div>
    </section>
  </PublicDocument>
)

export default AboutPage
