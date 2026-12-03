import React from 'react'
import { Link } from 'react-router-dom'
import { PublicDocument } from '@/components/PageBanner'

const principles = [
  ['Integrity', 'Communicate what is known and leave unverified claims unpublished.'],
  ['Excellence', 'Make each interaction considered, consistent and clear.'],
  ['Privacy', 'Keep credentials and sensitive account details out of public forms and chat.'],
  ['Digital innovation', 'Use digital tools where they are connected and clearly describe their limits.'],
  ['Responsible service', 'Confirm eligibility, availability and terms before anyone relies on them.'],
  ['Responsive support', 'Make direct email and WhatsApp handoff easy to find.'],
] as const

export const AboutPage: React.FC = () => (
  <PublicDocument path="/about" eyebrow="About EVERMONT" title="Built on Integrity. Guided by Excellence." lede="Where Private Wealth Is Protected. A considered approach to financial information, digital access and responsible service." imageAlt="EVERMONT Credit Union storefront with a blue sign, white facade and stone exterior." actions={[{ href: '/services', label: 'Explore Banking Services' }, { href: '/contact', label: 'Contact Us' }]}>
    <section className="bg-white" aria-labelledby="about-vision">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[.7fr_1.3fr] lg:gap-16 lg:px-12 lg:py-24">
        <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8D6A13]">Our approach</p><h2 id="about-vision" className="mt-3 font-serif text-4xl leading-tight text-[#111B32]">Modern financial services, with clarity at the center.</h2></div>
        <div className="space-y-5 text-base leading-8 text-slate-600">
          <p>EVERMONT presents a private-wealth-oriented financial experience built around integrity, excellence and thoughtful communication. The public website is informational and provides a clear route to the separate member portal.</p>
          <p>We do not publish unverified rates, guarantees, regulatory approvals, deposit-insurance claims or product availability. Account-specific services and eligibility must be confirmed through the appropriate member or support channel.</p>
          <p className="font-semibold text-[#111B32]">EVERMONT is a brand and public information experience. This page does not make a claim about a banking licence, regulatory approval or institutional history.</p>
        </div>
      </div>
    </section>
    <section className="bg-[#F7F8FA]" aria-labelledby="about-mission">
      <div className="mx-auto grid max-w-7xl gap-px border-y border-slate-200 bg-slate-200 md:grid-cols-2">
        <article className="bg-white px-5 py-12 sm:px-8 lg:px-12 lg:py-16"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8D6A13]">Our mission</p><h2 id="about-mission" className="mt-4 font-serif text-3xl leading-tight text-[#111B32]">Make the next step clear.</h2><p className="mt-4 max-w-xl text-sm leading-7 text-slate-600">To communicate financial information responsibly, respect the privacy of visitors and members, and distinguish confirmed services from information that still needs verification.</p></article>
        <article className="bg-[#10182B] px-5 py-12 text-white sm:px-8 lg:px-12 lg:py-16"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#E3C978]">Our vision</p><h2 className="mt-4 font-serif text-3xl leading-tight">A distinguished experience, grounded in responsibility.</h2><p className="mt-4 max-w-xl text-sm leading-7 text-white/75">A modern private-wealth brand where digital convenience and human support are paired with straightforward language and careful boundaries.</p></article>
      </div>
    </section>
    <section className="bg-white" aria-labelledby="about-values">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8D6A13]">What guides us</p><h2 id="about-values" className="mt-3 font-serif text-4xl text-[#111B32] sm:text-5xl">Principles, not promises.</h2>
        <div className="mt-9 grid gap-px border border-slate-200 bg-slate-200 sm:grid-cols-2 lg:grid-cols-3">
          {principles.map(([title, description]) => <article key={title} className="bg-white p-6 sm:p-7"><h3 className="font-serif text-2xl text-[#0504AA]">{title}</h3><p className="mt-3 text-sm leading-6 text-slate-600">{description}</p></article>)}
        </div>
      </div>
    </section>
    <section className="bg-[#F8F6F0]">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-14 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12 lg:py-16">
        <div><h2 className="font-serif text-3xl text-[#111B32]">Discover the EVERMONT approach.</h2><p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600">Explore service information or contact the team to confirm what is currently available.</p></div>
        <Link to="/private-wealth" className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#C9A227] px-6 py-3 text-sm font-semibold text-[#111B32] hover:bg-white">Private Wealth</Link>
      </div>
    </section>
  </PublicDocument>
)

export default AboutPage
