import React from 'react'
import { Link } from 'react-router-dom'
import { CircleDollarSign, CreditCard, GraduationCap, Landmark, PiggyBank, ShieldCheck, Smartphone, WalletCards } from 'lucide-react'
import { PublicDocument, StatusPill } from '@/components/PageBanner'
import { NextStepsBand, RelatedLinks } from '@/components/PublicSections'

const icons = [Landmark, PiggyBank, Smartphone, CircleDollarSign, CreditCard, ShieldCheck, WalletCards, GraduationCap]

type ServiceItem = { title: string; description: string; href: string; status: string }
type ServiceGroup = { id: string; title: string; intro: string; items: ServiceItem[] }

const serviceGroups: ServiceGroup[] = [
  {
    id: 'everyday-banking',
    title: 'Everyday banking',
    intro: 'Accounts, transfers and payment tools. Account-level availability has not been independently verified here.',
    items: [
      { title: 'Checking accounts', description: 'Everyday account information. Availability, fees, eligibility and terms are not confirmed on this public page.', href: '/checking', status: 'Availability not verified' },
      { title: 'Savings accounts', description: 'Savings information without an unpublished rate or return claim.', href: '/savings', status: 'Availability not verified' },
      { title: 'Digital account management', description: 'Account access continues through the existing member portal; specific functions are not independently verified here.', href: '/open-account', status: 'Portal link available' },
      { title: 'ACH transfers', description: 'Transfer availability, limits, timing and fees must be confirmed through an approved member channel.', href: '/contact', status: 'Availability not verified' },
      { title: 'Domestic and international transfers', description: 'Transfer types, supported destinations, providers and terms are not confirmed on this public site.', href: '/contact', status: 'Availability not verified' },
      { title: 'Bill payments', description: 'Payment functionality and timing are not presented as an active service without confirmation.', href: '/contact', status: 'Availability not verified' },
      { title: 'Check deposits', description: 'Deposit methods, eligibility and processing times must be confirmed before relying on availability.', href: '/contact', status: 'Availability not verified' },
      { title: 'Debit and payment cards', description: 'Card availability, network, pricing, rewards and eligibility are not confirmed here.', href: '/credit-card', status: 'Availability not verified' },
    ],
  },
  {
    id: 'access-and-security',
    title: 'Access, records & security',
    intro: 'Account features and record-keeping details you can ask about. Account-specific data stays inside the member portal.',
    items: [
      { title: 'Beneficiary management', description: 'Beneficiary features and supported account types are not verified on this public site.', href: '/contact', status: 'Availability not verified' },
      { title: 'Transaction history', description: 'Account-specific history is not shown on this site. Portal availability must be confirmed by the member.', href: '/open-account', status: 'Availability not verified' },
      { title: 'Electronic statements', description: 'Statement availability, formats and delivery settings are not confirmed here.', href: '/contact', status: 'Availability not verified' },
      { title: 'Account notifications', description: 'Notification types and delivery settings are not confirmed on this public page.', href: '/contact', status: 'Availability not verified' },
      { title: 'Account security', description: 'This site provides general safety guidance; account-level controls are not independently verified here.', href: '/security', status: 'General information' },
    ],
  },
  {
    id: 'lending-retirement-digital-assets',
    title: 'Lending, retirement & digital assets',
    intro: 'Information-only pages with clear boundaries. No custody, trading, investment advice or plan sponsorship is represented.',
    items: [
      { title: 'Digital asset information', description: 'The public site provides project information for the EVERMONT token on Base. This does not confirm a banking or custody service.', href: '/digital-assets', status: 'Information only' },
      { title: 'Cryptocurrency buy and sell', description: 'No exchange, brokerage, custody or buy/sell service is confirmed on this public site.', href: '/digital-assets', status: 'Availability not verified' },
      { title: 'Crypto-backed lending', description: 'Educational context only. Availability, eligibility, collateral terms and providers are not confirmed.', href: '/loans', status: 'Informational only' },
      { title: 'Retirement and 401(k)', description: 'Educational information only. This site does not claim EVERMONT sponsors or administers a retirement plan.', href: '/retirement', status: 'Informational only' },
    ],
  },
]

const iconByService = new Map(serviceGroups.flatMap((group) => group.items).map((item, index) => [item.title, icons[index % icons.length]]))

export const ServicesDirectoryPage: React.FC = () => {
  return (
    <PublicDocument
      path="/services"
      eyebrow="Banking Services"
      title="Service information, clearly distinguished."
      lede="The public website confirms only its own informational pages and links to the separate member portal. Account-level service availability has not been independently verified here; ask EVERMONT to confirm before relying on a feature."
      imageAlt="EVERMONT checking campaign artwork with a branded card; illustrative only."
      actions={[{ href: '/contact', label: 'Contact EVERMONT' }, { href: '/open-account', label: 'Membership Enquiry' }]}
    >
      <section className="bg-evermont-white" aria-label="Banking and financial service availability">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-12 lg:py-16">
          <div className="flex items-start gap-3 rounded-2xl border border-evermont-gold/60 bg-evermont-light px-5 py-4 text-sm leading-6 text-evermont-muted">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-evermont-gold" aria-hidden="true" />
            <p><strong className="text-evermont-dark">Availability note:</strong> “Portal link available” means the separate sign-in destination exists; it does not confirm that every listed function is enabled for every member.</p>
          </div>
          <nav aria-label="Service categories" className="mt-7 flex flex-wrap gap-2.5 text-sm font-semibold text-evermont-blue">
            {serviceGroups.map((group) => (
              <a key={group.id} href={`#${group.id}`} className="rounded-full border border-evermont-blue/20 px-4 py-2 transition hover:border-evermont-blue hover:bg-evermont-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2">{group.title}</a>
            ))}
          </nav>

          <div className="mt-12 space-y-14">
            {serviceGroups.map((group) => (
              <section key={group.id} id={group.id} className="scroll-mt-28" aria-labelledby={`${group.id}-title`}>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">{group.items.length} services</p>
                <h2 id={`${group.id}-title`} className="mt-2 font-serif text-3xl leading-tight text-evermont-dark sm:text-4xl">{group.title}</h2>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-evermont-muted">{group.intro}</p>
                <div className="mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {group.items.map((service) => {
                    const Icon = iconByService.get(service.title) ?? Landmark
                    return (
                      <article key={service.title} className="flex min-h-56 flex-col rounded-2xl border border-evermont-border bg-evermont-white p-6 transition duration-200 hover:-translate-y-1 hover:border-evermont-gold hover:shadow-lg">
                        <div className="flex items-start justify-between gap-4">
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-evermont-light text-evermont-blue" aria-hidden="true"><Icon className="size-5" /></span>
                          <StatusPill status={service.status} />
                        </div>
                        <h3 className="mt-5 font-serif text-xl text-evermont-dark">{service.title}</h3>
                        <p className="mt-2 flex-1 text-sm leading-6 text-evermont-muted">{service.description}</p>
                        <Link to={service.href} className="mt-4 inline-flex w-fit items-center text-sm font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4 hover:text-evermont-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2">Learn more<span className="sr-only"> about {service.title}</span></Link>
                      </article>
                    )
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      </section>

      <NextStepsBand
        title="Not sure which page answers your question?"
        body="Tell EVERMONT what you are looking for and the team will point you to the right information or confirm what is currently available."
        actions={[{ href: '/contact', label: 'Contact EVERMONT' }, { href: '/how-it-works', label: 'See how it works' }]}
      />

      <RelatedLinks
        links={[
          { label: 'How it works', description: 'The membership journey, stage by stage.', href: '/how-it-works' },
          { label: 'Membership & open an account', description: 'Eligibility review and how to begin.', href: '/open-account' },
          { label: 'Frequently asked questions', description: 'Answers about services, access and security.', href: '/faq' },
          { label: 'Security & account safety', description: 'Habits that protect your sign-in details.', href: '/security' },
        ]}
      />
    </PublicDocument>
  )
}

export default ServicesDirectoryPage
