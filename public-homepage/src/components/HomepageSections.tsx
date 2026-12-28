import React from 'react'
import { ArrowRight, ArrowUpRight, BadgeCheck, Banknote, Building2, CreditCard, Globe2, Landmark, LockKeyhole, PiggyBank, ShieldCheck, UserRound, WalletCards } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BrandAssetImage } from '@/components/BrandAssetImage'
import { ResponsivePicture } from '@/components/ResponsivePicture'
import { OpenAccountButton, SignInLink } from '@/components/PublicChrome'
import { EVERMONT_PUBLIC_WALLET, EVERMONT_PUBLIC_WALLET_EXPLORER } from '@/constants/publicWallet'
import { isWelcomeCampaignLive } from '@/config/welcomeCampaign'

const trustPoints = [
  { title: 'Private banking', description: 'A considered approach to personal financial services.', icon: Landmark },
  { title: 'Financial security', description: 'Thoughtful account access and privacy-conscious digital experiences.', icon: ShieldCheck },
  { title: 'Personal service', description: 'Information and support shaped around individual needs.', icon: UserRound },
  { title: 'International services', description: 'Ask about available international banking and transfer services.', icon: Globe2 },
] as const

const services = [
  { title: 'Checking accounts', description: 'Everyday banking information, and the questions to confirm before relying on a checking account.', href: '/checking', label: 'Explore checking', icon: WalletCards },
  { title: 'Savings accounts', description: 'A clear place to start for savings goals, with no unpublished rate or return stated here.', href: '/savings', label: 'Explore savings', icon: PiggyBank },
  { title: 'Mortgages', description: 'General mortgage information and what to clarify before any application.', href: '/mortgages', label: 'Review mortgage information', icon: Building2 },
  { title: 'Loans and credit', description: 'Borrowing considerations, digital-asset collateral risk and how to ask about availability.', href: '/loans', label: 'Review loans and credit', icon: Banknote },
  { title: 'Cards', description: 'Card information, what is not published here and how to confirm current terms.', href: '/credit-card', label: 'Review card information', icon: CreditCard },
  { title: 'Retirement', description: 'Educational planning information for a longer horizon, with no plan sponsorship claimed.', href: '/retirement', label: 'Review retirement information', icon: Landmark },
] as const

const gettingStarted = [
  { title: 'Open your account', description: 'Review membership eligibility and continue through the existing member portal.', icon: UserRound, href: '/open-account', label: 'View membership information' },
  { title: 'Verify your identity', description: 'Complete any identity checks requested through the approved application process.', icon: BadgeCheck, href: '/security', label: 'Review security guidance' },
  { title: 'Complete account funding', description: 'Follow the funding instructions provided through the verified member process.', icon: Banknote, href: '/contact', label: 'Ask about the process' },
  { title: 'Bank with confidence', description: 'Use available member services once your application and access are confirmed.', icon: CreditCard, href: '/services', label: 'Explore service information' },
] as const

export const HomeHero: React.FC = () => (
  <section className="relative isolate overflow-hidden bg-evermont-dark text-evermont-white" aria-labelledby="home-title">
    {isWelcomeCampaignLive() && <div className="seasonal-snowfall" aria-hidden="true" />}
    <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-10 px-5 py-12 sm:px-8 sm:py-16 md:grid-cols-[.98fr_1.02fr] md:gap-8 lg:grid-cols-[.88fr_1.12fr] lg:gap-14 lg:px-12 lg:py-20">
      <div className="relative z-10">
        <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-evermont-gold"><span className="h-px w-9 bg-evermont-gold" />Private wealth. Personal service.</p>
        <h1 id="home-title" className="mt-6 max-w-2xl font-serif text-[2.5rem] leading-[1.08] tracking-tight text-balance sm:text-5xl lg:text-6xl xl:text-7xl">Your Financial Future, Managed With Confidence.</h1>
        <p className="mt-6 max-w-xl text-base leading-7 text-evermont-white/80 sm:text-lg sm:leading-8">Discover a more personal approach to banking, wealth management and modern financial services. Experience thoughtful financial solutions designed around your ambitions.</p>
        <p className="mt-4 max-w-xl text-sm leading-6 text-evermont-white/70">Membership is subject to eligibility review and approval. Start with the information here, then confirm availability, terms and next steps directly.</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <OpenAccountButton className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-evermont-lime px-6 py-3 text-sm font-semibold text-evermont-dark transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-white" />
          <a href="#services" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-evermont-white/55 px-6 py-3 text-sm font-semibold text-evermont-white transition hover:border-evermont-gold hover:text-evermont-gold">Explore Our Services<ArrowRight className="size-4" aria-hidden="true" /></a>
        </div>
        <p className="mt-5 text-sm text-evermont-white/75">Already a member? <SignInLink className="font-semibold text-evermont-lime underline decoration-evermont-lime underline-offset-4 hover:text-evermont-white" /></p>
      </div>
      <div className="relative min-h-[19rem] overflow-hidden rounded-[1.5rem] border border-evermont-white/15 sm:min-h-[26rem] md:min-h-[25rem] lg:min-h-[34rem]">
        <ResponsivePicture base="/images/brand/evermont-advisory-hero" widths={[640, 960, 1264]} width={1264} height={848} alt="Illustrative editorial photograph of a client and financial advisor having a private conversation in a contemporary office lounge; not an EVERMONT branch." sizes="(min-width: 1024px) 620px, 100vw" loading="eager" priority className="absolute inset-0 size-full object-cover object-[62%_center]" />
        <div className="absolute inset-0 bg-gradient-to-r from-evermont-dark/55 via-evermont-dark/10 to-transparent" aria-hidden="true" />
      </div>
    </div>
  </section>
)

export const HomeStory: React.FC = () => (
  <section className="bg-evermont-white" aria-labelledby="home-story-title">
    <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">A more personal perspective</p>
        <h2 id="home-story-title" className="mt-4 font-serif text-4xl leading-tight text-evermont-dark text-balance sm:text-5xl">Built around trust. Focused on your future.</h2>
        <p className="mt-5 max-w-2xl text-base leading-7 text-evermont-muted sm:text-lg sm:leading-8">EVERMONT brings together personal service, financial insight and modern digital experiences. Explore the information available here and confirm current services, terms and eligibility directly.</p>
        <Link to="/about" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">About EVERMONT<ArrowUpRight className="size-4" aria-hidden="true" /></Link>
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {trustPoints.map(({ title, description, icon: Icon }) => <article key={title} className="rounded-2xl border border-evermont-border bg-evermont-light/60 p-6"><Icon className="size-5 text-evermont-blue" aria-hidden="true" /><h3 className="mt-5 font-serif text-xl text-evermont-dark">{title}</h3><p className="mt-2 text-sm leading-6 text-evermont-muted">{description}</p></article>)}
      </div>
    </div>
  </section>
)

export const HomeServiceHighlights: React.FC = () => (
  <section id="services" className="scroll-mt-24 bg-evermont-light" aria-labelledby="home-services-title">
    <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Banking services</p><h2 id="home-services-title" className="mt-3 max-w-2xl font-serif text-4xl leading-tight text-evermont-dark text-balance sm:text-5xl">Thoughtful financial services for every day.</h2></div><Link to="/services" className="inline-flex items-center gap-2 text-sm font-semibold text-evermont-blue">View all services<ArrowRight className="size-4" aria-hidden="true" /></Link></div>
      <p className="mt-5 max-w-2xl text-sm leading-7 text-evermont-muted">Explore each service page for what it covers, how it works and what to confirm. Product availability, eligibility and terms are confirmed directly. These pages provide information and do not represent a product offer or approval.</p>
      <div className="mt-9 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {services.map(({ title, description, href, label, icon: Icon }) => <article key={title} className="flex min-h-60 flex-col rounded-2xl border border-evermont-border bg-evermont-white p-6 transition hover:-translate-y-1 hover:shadow-lg"><div className="flex size-12 items-center justify-center rounded-full bg-evermont-dark text-evermont-gold"><Icon className="size-5" aria-hidden="true" /></div><h3 className="mt-5 font-serif text-2xl text-evermont-dark">{title}</h3><p className="mt-3 flex-1 text-sm leading-6 text-evermont-muted">{description}</p><Link to={href} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">{label}<ArrowRight className="size-4" aria-hidden="true" /></Link></article>)}
      </div>
    </div>
  </section>
)

export const HomeMembershipCallout: React.FC = () => (
  <section id="how-it-works" className="scroll-mt-24 bg-evermont-white" aria-labelledby="membership-callout-title">
    <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
      <div className="max-w-3xl"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">How it works <span className="text-evermont-muted">·</span> Getting started</p><h2 id="membership-callout-title" className="mt-3 font-serif text-4xl leading-tight text-evermont-dark text-balance sm:text-5xl">Your banking journey starts here.</h2><p className="mt-4 text-base leading-7 text-evermont-muted">Membership is subject to eligibility review and approval. Registration or an enquiry does not confirm that an account has been opened. Follow the four steps below to see where each stage takes place.</p></div>
      <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {gettingStarted.map(({ title, description, icon: Icon, href, label }, index) => <li key={title} className="flex flex-col border-t border-evermont-border pt-5"><span className="inline-flex size-9 items-center justify-center rounded-full bg-evermont-dark text-sm font-semibold text-evermont-lime" aria-label={`Step ${index + 1}`}>{index + 1}</span><Icon className="ml-3 inline size-5 text-evermont-blue" aria-hidden="true" /><h3 className="mt-4 font-serif text-xl text-evermont-dark">{title}</h3><p className="mt-2 flex-1 text-sm leading-6 text-evermont-muted">{description}</p><Link to={href} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">{label}<ArrowRight className="size-4" aria-hidden="true" /></Link></li>)}
      </ol>
      <div className="mt-9 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center">
        <OpenAccountButton className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-evermont-lime px-6 py-3 text-sm font-semibold text-evermont-dark transition hover:brightness-95" />
        <Link to="/how-it-works" className="inline-flex items-center gap-2 text-sm font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">See the full membership journey<ArrowRight className="size-4" aria-hidden="true" /></Link>
        <Link to="/faq" className="inline-flex items-center gap-2 text-sm font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">Read the FAQs<ArrowUpRight className="size-4" aria-hidden="true" /></Link>
      </div>
    </div>
  </section>
)

export const HomeCryptoStockFeature: React.FC = () => (
  <section className="bg-evermont-dark text-evermont-white" aria-labelledby="crypto-stock-feature-title">
    <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[1fr_.65fr] lg:gap-16 lg:px-12 lg:py-24">
      <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-gold">Digital assets · Base</p><h2 id="crypto-stock-feature-title" className="mt-4 font-serif text-4xl leading-tight text-balance sm:text-5xl">A digital asset ecosystem, with the details in view.</h2><p className="mt-5 max-w-xl text-base leading-7 text-evermont-white/80">Explore EVERMONT&apos;s digital asset project information, network reference and verified on-chain details where available.</p><p className="mt-4 max-w-xl text-sm leading-6 text-evermont-white/65">Digital assets can be volatile and may lose value. They are not bank deposits and do not represent a promise of returns.</p><p className="mt-4 text-xs leading-5 text-evermont-white/75">Official public project wallet · Base<br /><a href={EVERMONT_PUBLIC_WALLET_EXPLORER} target="_blank" rel="noopener noreferrer" className="break-all font-mono underline decoration-evermont-gold underline-offset-4">{EVERMONT_PUBLIC_WALLET}</a></p><Link to="/digital-assets" className="mt-7 inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-evermont-gold px-6 py-3 text-sm font-semibold text-evermont-gold transition hover:bg-evermont-gold hover:text-evermont-dark">Explore Digital Assets<ArrowRight className="size-4" aria-hidden="true" /></Link></div>
      <div className="mx-auto w-full max-w-sm rounded-[2rem] border border-evermont-gold/30 bg-evermont-white p-3 shadow-2xl"><BrandAssetImage asset="cryptoStockLogo" alt="$EVERMONT token artwork: a blue, white and gold medallion on a royal blue field." className="w-full rounded-[1.6rem]" imageClassName="size-full object-contain" /></div>
    </div>
  </section>
)

export const HomeWealthFeature: React.FC = () => (
  <section className="bg-evermont-white" aria-labelledby="home-wealth-title">
    <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[.85fr_1.15fr] lg:gap-16 lg:px-12 lg:py-24">
      <div className="relative min-h-[22rem] overflow-hidden rounded-3xl bg-evermont-light sm:min-h-[30rem]"><ResponsivePicture base="/images/brand/evermont-wealth-editorial" widths={[480, 800, 928]} width={928} height={1152} alt="Illustrative editorial image of a contemporary city office lounge overlooking a modern skyline; not an EVERMONT branch or service location." sizes="(min-width: 1024px) 520px, 100vw" loading="lazy" className="absolute inset-0 size-full object-cover" /></div>
      <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Wealth management</p><h2 id="home-wealth-title" className="mt-4 font-serif text-4xl leading-tight text-evermont-dark text-balance sm:text-5xl">Private Wealth. Personal Service.</h2><p className="mt-5 text-base leading-7 text-evermont-muted sm:text-lg sm:leading-8">Financial relationships deserve a more thoughtful approach. EVERMONT brings together personal service, financial insight and modern digital experiences.</p><ul className="mt-6 grid gap-3 text-sm leading-6 text-evermont-dark sm:grid-cols-2"><li className="flex items-center gap-3"><span className="size-1.5 rounded-full bg-evermont-gold" />Wealth management</li><li className="flex items-center gap-3"><span className="size-1.5 rounded-full bg-evermont-gold" />Financial planning</li><li className="flex items-center gap-3"><span className="size-1.5 rounded-full bg-evermont-gold" />Relationship-focused service</li><li className="flex items-center gap-3"><span className="size-1.5 rounded-full bg-evermont-gold" />Family wealth enquiries</li></ul><Link to="/private-wealth" className="mt-8 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-evermont-dark px-6 py-3 text-sm font-semibold text-evermont-white transition hover:bg-evermont-blue">Discover Wealth Management<ArrowRight className="size-4" aria-hidden="true" /></Link></div>
    </div>
  </section>
)

export const HomePrinciples: React.FC = () => (
  <section className="bg-evermont-light" aria-labelledby="home-principles-title">
    <div className="mx-auto grid max-w-7xl items-start gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[.7fr_1.3fr] lg:gap-16 lg:px-12 lg:py-24">
      <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Security &amp; member confidence</p><h2 id="home-principles-title" className="mt-3 font-serif text-4xl leading-tight text-evermont-dark text-balance sm:text-5xl">Privacy and responsibility, by design.</h2><p className="mt-5 text-sm leading-7 text-evermont-muted">Account-specific information stays within the separate member portal. This public site does not display private member financial information.</p></div>
      <div className="grid gap-4 sm:grid-cols-2"><article className="rounded-2xl border border-evermont-border bg-evermont-white p-6"><LockKeyhole className="size-5 text-evermont-blue" aria-hidden="true" /><h3 className="mt-4 font-serif text-xl text-evermont-dark">Account access</h3><p className="mt-2 text-sm leading-6 text-evermont-muted">Use the existing member portal for sign-in and account-specific services.</p></article><article className="rounded-2xl border border-evermont-border bg-evermont-white p-6"><ShieldCheck className="size-5 text-evermont-blue" aria-hidden="true" /><h3 className="mt-4 font-serif text-xl text-evermont-dark">Protect your information</h3><p className="mt-2 text-sm leading-6 text-evermont-muted">Never share passwords, one-time codes, recovery phrases or private keys through public channels.</p></article><article className="rounded-2xl border border-evermont-border bg-evermont-white p-6"><Building2 className="size-5 text-evermont-blue" aria-hidden="true" /><h3 className="mt-4 font-serif text-xl text-evermont-dark">Privacy-conscious services</h3><p className="mt-2 text-sm leading-6 text-evermont-muted">Public information is kept separate from authenticated member financial information.</p></article><article className="rounded-2xl border border-evermont-border bg-evermont-white p-6"><Landmark className="size-5 text-evermont-blue" aria-hidden="true" /><h3 className="mt-4 font-serif text-xl text-evermont-dark">Support and assistance</h3><p className="mt-2 text-sm leading-6 text-evermont-muted">Contact EVERMONT through its published support channels for help and service questions.</p></article></div>
      <Link to="/security" className="lg:col-start-2 inline-flex items-center gap-2 text-sm font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">Read security information<ArrowUpRight className="size-4" aria-hidden="true" /></Link>
    </div>
  </section>
)

export const HomeContactStrip: React.FC = () => (
  <section className="bg-evermont-dark text-evermont-white" aria-labelledby="home-contact-title">
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-16 sm:px-8 sm:py-20 md:flex-row md:items-center md:justify-between lg:px-12 lg:py-24">
      <div className="max-w-3xl"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-gold">A considered next step</p><h2 id="home-contact-title" className="mt-4 font-serif text-4xl leading-tight text-balance sm:text-5xl">Make Your Next Financial Move With EVERMONT.</h2><p className="mt-5 max-w-2xl text-base leading-7 text-evermont-white/75">Discover a more personal banking experience built around your financial ambitions.</p></div>
      <div className="flex shrink-0 flex-col gap-3 sm:flex-row"><OpenAccountButton className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-evermont-lime px-6 py-3 text-sm font-semibold text-evermont-dark transition hover:brightness-95" /><SignInLink className="inline-flex min-h-12 items-center justify-center rounded-full border border-evermont-white/45 px-6 py-3 text-sm font-semibold text-evermont-white transition hover:border-evermont-gold hover:text-evermont-gold" /></div>
    </div>
  </section>
)
