import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, BookOpenCheck, Coins, LockKeyhole, MessageCircle, MonitorSmartphone, UserRoundCheck } from 'lucide-react'
import { LOGIN_URL } from '@/content/publicPages'

const features = [
  {
    title: 'Secure member access',
    description: 'Sign in through the separate EVERMONT member portal to reach account-specific services. This public site never displays balances or requests banking credentials.',
    href: LOGIN_URL,
    label: 'Open Member Login',
    external: true,
    icon: LockKeyhole,
  },
  {
    title: 'Membership & onboarding',
    description: 'Review how membership works and begin a membership enquiry. Eligibility, identity checks and account steps are confirmed through the existing process.',
    href: '/open-account',
    label: 'Explore membership',
    external: false,
    icon: UserRoundCheck,
  },
  {
    title: 'Digital banking services',
    description: 'Use the member portal to review available account services once your access is confirmed. Service availability is confirmed there, not on this public site.',
    href: '/services',
    label: 'Review service information',
    external: false,
    icon: MonitorSmartphone,
  },
  {
    title: 'Member support',
    description: 'Reach EVERMONT by email or WhatsApp for general questions, or use the secure support channels inside the member portal for account-specific help.',
    href: '/contact',
    label: 'Contact support',
    external: false,
    icon: MessageCircle,
  },
  {
    title: 'Digital asset information',
    description: 'Review project-supplied token details, read-only Base Mainnet data, attributed market information and clear risk disclosures. No trading or custody is offered here.',
    href: '/digital-assets',
    label: 'Explore digital assets',
    external: false,
    icon: Coins,
  },
  {
    title: 'Financial education',
    description: 'Read plain-language guides on savings, budgeting, planning basics and online security. Educational content only, not financial advice.',
    href: '/resources',
    label: 'Read the resources',
    external: false,
    icon: BookOpenCheck,
  },
] as const

const cardClass = 'group flex h-full flex-col rounded-2xl border border-evermont-border bg-evermont-white p-6 transition duration-200 hover:-translate-y-1 hover:border-evermont-gold hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2'

export const HomeFeatures: React.FC = () => (
  <section id="features" className="border-t border-evermont-border bg-evermont-white" aria-labelledby="home-features-title">
    <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Features at a glance</p>
        <h2 id="home-features-title" className="mt-3 font-serif text-4xl leading-tight text-evermont-dark text-balance sm:text-5xl">Everything you need, in one clear place.</h2>
        <p className="mt-5 max-w-2xl text-base leading-7 text-evermont-muted">A public view of the services and information available here, with account-specific tools kept safely in the separate member portal.</p>
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(({ title, description, href, label, external, icon: Icon }) => {
          const body = (
            <>
              <div className="flex items-start justify-between gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-evermont-dark text-evermont-gold transition group-hover:bg-evermont-blue" aria-hidden="true">
                  <Icon className="size-5" />
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-evermont-muted">Evermont</span>
              </div>
              <h3 className="mt-5 font-serif text-2xl text-evermont-dark">{title}</h3>
              <p className="mt-3 flex-1 text-sm leading-6 text-evermont-muted">{description}</p>
              <span className="mt-6 inline-flex items-center justify-between gap-4 border-t border-evermont-border pt-4 text-sm font-semibold text-evermont-blue">
                {label}
                {external ? <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" /> : <ArrowRight className="size-4 shrink-0 transition group-hover:translate-x-1" aria-hidden="true" />}
              </span>
            </>
          )

          return external
            ? <a key={title} href={href} className={cardClass} aria-label={`${label}: ${title}`}>{body}</a>
            : <Link key={title} to={href} className={cardClass} aria-label={`${label}: ${title}`}>{body}</Link>
        })}
      </div>
    </div>
  </section>
)

export default HomeFeatures
