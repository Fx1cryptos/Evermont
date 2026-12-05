import React from 'react'
import { ArrowRight, ArrowUpRight, CreditCard, Landmark, LockKeyhole, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BrandAssetImage } from '@/components/BrandAssetImage'
import { SignInLink, OpenAccountButton } from '@/components/PublicChrome'

const serviceHighlights = [
  { title: 'Checking Accounts', description: 'Everyday banking information, with product terms and availability confirmed directly.', asset: 'checking' as const, alt: 'EVERMONT checking campaign artwork featuring a branded card and everyday banking imagery; illustrative only.', href: '/checking', label: 'Explore checking', caption: 'Campaign artwork; not an offer or confirmation of product availability.' },
  { title: 'Digital Assets', description: 'Project information for EVERMONT on Base, with on-chain facts and market data clearly attributed.', asset: 'cryptoStockLogo' as const, alt: 'Official EVERMONT Crypto Stock medallion in blue, white and gold.', href: '/digital-assets', label: 'Explore digital assets', caption: 'Project information only; not an investment offer or a bank deposit.' },
  { title: 'Crypto Loans', description: 'Educational information about digital-asset lending; no current lending availability is represented.', asset: 'cryptoLoans' as const, alt: 'EVERMONT digital-asset lending campaign artwork with an illustrative mobile interface and sample figures.', href: '/loans', label: 'Explore Crypto Loans', caption: 'All balances and loan figures in this campaign image are illustrative, not actual member data or an offer.' },
] as const

const serviceCategories = [
  { title: 'Private Wealth', description: 'Explore EVERMONT’s private-wealth positioning and confirm service availability directly.', href: '/private-wealth', icon: Landmark },
  { title: 'Savings Accounts', description: 'Review savings information; rates, eligibility and availability are confirmed directly.', href: '/savings', icon: Landmark },
  { title: 'Credit Cards', description: 'Review general card information. Availability, pricing, rewards and eligibility are not confirmed here.', href: '/credit-card', icon: CreditCard },
  { title: 'Retirement', description: 'Find educational retirement information. Plan sponsorship or administration is not represented.', href: '/retirement', icon: ShieldCheck },
  { title: 'Transfers and Payments', description: 'Read about service categories and confirm what is currently available.', href: '/services', icon: CreditCard },
] as const

export const HomeHero: React.FC = () => (
  <section className="bg-evermont-dark text-evermont-white" aria-labelledby="home-title">
    <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-14 sm:px-8 sm:py-16 lg:grid-cols-[.9fr_1.1fr] lg:gap-14 lg:px-12 lg:py-20">
      <div>
        <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-evermont-gold"><span className="h-px w-10 bg-evermont-gold" />EVERMONT CREDIT UNION</p>
        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-evermont-white/70">Private Wealth Secured Bank</p>
        <h1 id="home-title" className="mt-5 max-w-2xl font-serif text-5xl leading-[1.06] tracking-tight text-balance sm:text-6xl xl:text-7xl">Where Private Wealth Is Protected.</h1>
        <p className="mt-6 max-w-xl font-serif text-xl leading-8 text-evermont-gold sm:text-2xl">Built on Integrity. Guided by Excellence.</p>
        <p className="mt-5 max-w-xl text-base leading-7 text-evermont-white/80 sm:text-lg sm:leading-8">A considered approach to financial services, personalized attention and digital-asset information—shared with care, discretion and clarity.</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Link to="/services" className="inline-flex min-h-12 items-center justify-center gap-2 bg-evermont-gold px-6 py-3 text-sm font-semibold text-evermont-dark transition hover:bg-evermont-white">Explore Our Services<ArrowRight className="size-4" aria-hidden="true" /></Link>
          <OpenAccountButton className="inline-flex min-h-12 items-center justify-center border border-evermont-white/60 px-6 py-3 text-sm font-semibold text-evermont-white transition hover:bg-evermont-white/10" />
          <SignInLink className="inline-flex min-h-12 items-center justify-center border border-evermont-white/20 px-6 py-3 text-sm font-semibold text-evermont-white transition hover:border-evermont-gold" />
        </div>
        <div className="mt-9 flex max-w-xl items-start gap-3 border-t border-evermont-white/20 pt-5 text-sm leading-6 text-evermont-white/70"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-evermont-gold" aria-hidden="true" /><span>Member account access remains on the separate EVERMONT portal. This public website does not display account information.</span></div>
      </div>
      <figure className="border border-evermont-white/20 bg-evermont-white p-2 sm:p-3">
        <div className="grid grid-cols-[1.1fr_.9fr] items-center gap-2 sm:gap-3">
          <BrandAssetImage asset="homepageBannerTwo" alt="Official EVERMONT private wealth campaign artwork showing the brand identity and an illustrative client meeting." className="w-full" imageClassName="size-full object-contain" loading="eager" />
          <BrandAssetImage asset="homepageBannerOne" alt="Official EVERMONT everyday banking campaign artwork with checking headline, grocery items and a branded card. The image is illustrative and does not confirm product availability." className="w-full" imageClassName="size-full object-contain" loading="eager" />
        </div>
        <figcaption className="px-3 py-3 text-xs leading-5 text-evermont-dark sm:px-4">Official campaign artwork. Image copy, product figures and visual settings are illustrative; confirm availability, terms and locations directly.</figcaption>
      </figure>
    </div>
  </section>
)

export const HomeStory: React.FC = () => (
  <section className="bg-evermont-white" aria-labelledby="home-story-title">
    <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_1fr] lg:gap-16 lg:px-12 lg:py-28">
      <figure className="border border-evermont-border bg-evermont-light p-2 sm:p-3">
        <BrandAssetImage asset="aboutStorefront" alt="EVERMONT storefront brand artwork, with blue signage, a white facade and stone exterior." className="w-full" imageClassName="size-full object-contain" />
        <figcaption className="px-3 py-3 text-xs leading-5 text-evermont-muted">Supplied brand artwork; it does not verify a particular branch or operating location.</figcaption>
      </figure>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">About EVERMONT</p>
        <h2 id="home-story-title" className="mt-4 max-w-xl font-serif text-4xl leading-tight text-evermont-dark sm:text-5xl">A private-wealth perspective, grounded in clarity.</h2>
        <p className="mt-5 text-lg leading-8 text-evermont-muted">EVERMONT’s public experience is shaped by integrity, discretion and careful communication. We distinguish confirmed information from what needs direct verification, while keeping account access within the separate member portal.</p>
        <Link to="/about" className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-evermont-blue hover:underline">About EVERMONT<ArrowUpRight className="size-4" aria-hidden="true" /></Link>
      </div>
    </div>
  </section>
)

export const HomeServiceHighlights: React.FC = () => (
  <section className="bg-evermont-light" aria-labelledby="home-services-title">
    <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Banking services</p><h2 id="home-services-title" className="mt-3 max-w-xl font-serif text-4xl leading-tight text-evermont-dark sm:text-5xl">A considered view of our services.</h2></div>
        <Link to="/services" className="inline-flex items-center gap-2 text-sm font-semibold text-evermont-blue">View all services<ArrowRight className="size-4" aria-hidden="true" /></Link>
      </div>
      <p className="mt-5 max-w-2xl text-sm leading-7 text-evermont-muted">These pages are informational. Availability, eligibility, terms and approvals are confirmed directly; campaign artwork does not imply an offer.</p>
      <div className="mt-9 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {serviceHighlights.map((item) => (
          <article key={item.title} className="overflow-hidden border border-evermont-border bg-evermont-white">
            <BrandAssetImage asset={item.asset} alt={item.alt} className="w-full" imageClassName="size-full object-contain" />
            <p className="bg-evermont-light px-4 py-3 text-xs leading-5 text-evermont-muted">{item.caption}</p>
            <div className="p-6"><h3 className="font-serif text-2xl text-evermont-dark">{item.title}</h3><p className="mt-3 min-h-14 text-sm leading-6 text-evermont-muted">{item.description}</p><Link to={item.href} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-evermont-blue">{item.label}<ArrowRight className="size-4" aria-hidden="true" /></Link></div>
          </article>
        ))}
        {serviceCategories.map(({ title, description, href, icon: Icon }) => (
          <article key={title} className="flex min-h-64 flex-col border border-evermont-border bg-evermont-white p-7">
            <Icon className="size-6 text-evermont-blue" aria-hidden="true" />
            <h3 className="mt-5 font-serif text-2xl text-evermont-dark">{title}</h3>
            <p className="mt-3 flex-1 text-sm leading-6 text-evermont-muted">{description}</p>
            <Link to={href} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-evermont-blue">Learn more<ArrowRight className="size-4" aria-hidden="true" /></Link>
          </article>
        ))}
      </div>
    </div>
  </section>
)

export const HomeCryptoStockFeature: React.FC = () => (
  <section className="bg-evermont-dark text-evermont-white" aria-labelledby="crypto-stock-feature-title">
    <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_.8fr] lg:gap-16 lg:px-12 lg:py-24">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-gold">Digital assets · Base</p>
        <h2 id="crypto-stock-feature-title" className="mt-4 font-serif text-4xl leading-tight sm:text-5xl">EVERMONT Digital Assets</h2>
        <p className="mt-4 text-lg font-semibold text-evermont-white/85">Project information, with on-chain details in view.</p>
        <p className="mt-5 max-w-xl text-base leading-7 text-evermont-white/75">Explore the EVERMONT token on Base, live on-chain contract reads and market data from attributed public sources. This is not a trading, investment or custody service.</p>
        <p className="mt-4 text-sm leading-6 text-evermont-white/65">Base Mainnet · chain ID 8453. Digital assets can be volatile and are not bank deposits or a promise of returns.</p>
        <Link to="/digital-assets" className="mt-7 inline-flex items-center gap-2 border border-evermont-gold px-6 py-3 text-sm font-semibold text-evermont-gold transition hover:bg-evermont-gold hover:text-evermont-dark">View Digital Assets<ArrowRight className="size-4" aria-hidden="true" /></Link>
      </div>
      <figure className="mx-auto w-full max-w-sm border border-evermont-white/15 bg-evermont-blue p-3">
        <BrandAssetImage asset="cryptoStockLogo" alt="Official EVERMONT Crypto Stock token medallion with blue, gold and white branding." className="w-full" imageClassName="size-full object-contain" />
        <figcaption className="px-2 py-3 text-xs leading-5 text-evermont-white/75">Official token artwork; market value and availability are not implied.</figcaption>
      </figure>
    </div>
  </section>
)

export const HomePrinciples: React.FC = () => (
  <section className="bg-evermont-white" aria-labelledby="home-principles-title">
    <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
      <div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Security and trust</p><h2 id="home-principles-title" className="mt-3 font-serif text-4xl text-evermont-dark sm:text-5xl">Privacy and responsibility, by design.</h2><p className="mt-5 text-base leading-7 text-evermont-muted">We keep public information separate from account access, use careful language around availability, and encourage visitors to protect their credentials. No security certification, regulatory approval or insurance coverage is claimed on this page.</p></div>
      <div className="mt-9 grid gap-5 md:grid-cols-3">
        <article className="border border-evermont-border p-6"><LockKeyhole className="size-5 text-evermont-blue" aria-hidden="true" /><h3 className="mt-4 font-serif text-2xl text-evermont-dark">Privacy</h3><p className="mt-3 text-sm leading-6 text-evermont-muted">Do not send passwords, PINs, one-time codes, recovery phrases or private keys through public channels.</p></article>
        <article className="border border-evermont-border p-6"><ShieldCheck className="size-5 text-evermont-blue" aria-hidden="true" /><h3 className="mt-4 font-serif text-2xl text-evermont-dark">Account security</h3><p className="mt-3 text-sm leading-6 text-evermont-muted">Use the separate member portal for account-specific information and contact support if access appears unusual.</p></article>
        <article className="border border-evermont-border p-6"><Landmark className="size-5 text-evermont-blue" aria-hidden="true" /><h3 className="mt-4 font-serif text-2xl text-evermont-dark">Responsible service</h3><p className="mt-3 text-sm leading-6 text-evermont-muted">Confirm service availability, eligibility and terms directly before acting on any financial information.</p></article>
      </div>
    </div>
  </section>
)

export const HomeMembershipCallout: React.FC = () => (
  <section className="border-y border-evermont-gold/30 bg-evermont-light" aria-labelledby="membership-callout-title">
    <div className="mx-auto flex max-w-7xl flex-col gap-7 px-5 py-14 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12 lg:py-16">
      <div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Membership</p><h2 id="membership-callout-title" className="mt-3 font-serif text-3xl leading-tight text-evermont-dark sm:text-4xl">Private wealth begins with a thoughtful relationship.</h2><p className="mt-3 text-sm leading-7 text-evermont-muted">Membership begins with an eligibility review and may require an invitation. An enquiry or registration does not guarantee approval.</p></div>
      <div className="flex flex-col gap-3 sm:flex-row"><OpenAccountButton className="inline-flex min-h-12 items-center justify-center bg-evermont-blue px-6 py-3 text-sm font-semibold text-evermont-white transition hover:bg-evermont-dark" /><SignInLink className="inline-flex min-h-12 items-center justify-center border border-evermont-blue/30 px-6 py-3 text-sm font-semibold text-evermont-blue transition hover:bg-evermont-white" /></div>
    </div>
  </section>
)

export const HomeContactStrip: React.FC = () => (
  <section className="bg-evermont-white" aria-labelledby="home-contact-title">
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-16 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12">
      <div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Contact EVERMONT</p><h2 id="home-contact-title" className="mt-3 font-serif text-3xl leading-tight text-evermont-dark sm:text-4xl">A thoughtful conversation can be a good place to start.</h2><p className="mt-3 text-sm leading-7 text-evermont-muted">Reach the team by email, WhatsApp or X. Never share account credentials or wallet recovery information in a public message.</p></div>
      <Link to="/contact" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 border border-evermont-gold px-6 py-3 text-sm font-semibold text-evermont-dark transition hover:bg-evermont-light">Contact Us<ArrowRight className="size-4" aria-hidden="true" /></Link>
    </div>
  </section>
)
