import React from 'react'
import { Link } from 'react-router-dom'
import { CircleDollarSign, CreditCard, GraduationCap, Landmark, PiggyBank, ShieldCheck, Smartphone, WalletCards } from 'lucide-react'
import { PublicDocument, StatusPill } from '@/components/PageBanner'

const icons = [Landmark, PiggyBank, Smartphone, CircleDollarSign, CreditCard, ShieldCheck, WalletCards, GraduationCap]

const services = [
  { title: 'Checking accounts', description: 'Everyday account information. Availability, fees, eligibility and terms are not confirmed on this public page.', href: '/checking', status: 'Availability not verified' },
  { title: 'Savings accounts', description: 'Savings information without an unpublished rate or return claim.', href: '/savings', status: 'Availability not verified' },
  { title: 'Digital account management', description: 'Account access continues through the existing member portal; specific functions are not independently verified here.', href: '/open-account', status: 'Portal link available' },
  { title: 'ACH transfers', description: 'Transfer availability, limits, timing and fees must be confirmed through an approved member channel.', href: '/contact', status: 'Availability not verified' },
  { title: 'Domestic and international transfers', description: 'Transfer types, supported destinations, providers and terms are not confirmed on this public site.', href: '/contact', status: 'Availability not verified' },
  { title: 'Bill payments', description: 'Payment functionality and timing are not presented as an active service without confirmation.', href: '/contact', status: 'Availability not verified' },
  { title: 'Check deposits', description: 'Deposit methods, eligibility and processing times must be confirmed before relying on availability.', href: '/contact', status: 'Availability not verified' },
  { title: 'Debit and payment cards', description: 'Card availability, network, pricing, rewards and eligibility are not confirmed here.', href: '/credit-card', status: 'Availability not verified' },
  { title: 'Beneficiary management', description: 'Beneficiary features and supported account types are not verified on this public site.', href: '/contact', status: 'Availability not verified' },
  { title: 'Transaction history', description: 'Account-specific history is not shown on this site. Portal availability must be confirmed by the member.', href: '/open-account', status: 'Availability not verified' },
  { title: 'Electronic statements', description: 'Statement availability, formats and delivery settings are not confirmed here.', href: '/contact', status: 'Availability not verified' },
  { title: 'Account notifications', description: 'Notification types and delivery settings are not confirmed on this public page.', href: '/contact', status: 'Availability not verified' },
  { title: 'Account security', description: 'This site provides general safety guidance; account-level controls are not independently verified here.', href: '/security', status: 'General information' },
  { title: 'Digital asset information', description: 'The public site provides project information for the EVERMONT token on Base. This does not confirm a banking or custody service.', href: '/digital-assets', status: 'Information only' },
  { title: 'Cryptocurrency buy and sell', description: 'No exchange, brokerage, custody or buy/sell service is confirmed on this public site.', href: '/digital-assets', status: 'Availability not verified' },
  { title: 'Crypto-backed lending', description: 'Educational context only. Availability, eligibility, collateral terms and providers are not confirmed.', href: '/loans', status: 'Informational only' },
  { title: 'Retirement and 401(k)', description: 'Educational information only. This site does not claim EVERMONT sponsors or administers a retirement plan.', href: '/retirement', status: 'Informational only' },
] as const

export const ServicesDirectoryPage: React.FC = () => (
  <PublicDocument path="/services" eyebrow="Banking Services" title="Service information, clearly distinguished." lede="The public website confirms only its own informational pages and links to the separate member portal. Account-level service availability has not been independently verified here; ask EVERMONT to confirm before relying on a feature." imageAlt="EVERMONT checking campaign artwork with a branded card; illustrative only." actions={[{ href: '/contact', label: 'Contact EVERMONT' }, { href: '/open-account', label: 'Membership Enquiry' }]}>
    <section className="bg-[#F7F8FA]" aria-label="Banking and financial service availability">
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
        <div className="mb-8 border-l-2 border-[#C9A227] bg-white px-5 py-4 text-sm leading-6 text-slate-600"><strong className="text-[#111B32]">Availability note:</strong> “Portal link available” means the separate sign-in destination exists; it does not confirm that every listed function is enabled for every member.</div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {services.map((service, index) => {
            const Icon = icons[index % icons.length]
            return <article key={service.title} className="flex min-h-56 flex-col border border-slate-200 bg-white p-6 transition hover:border-[#C9A227] hover:shadow-[0_12px_30px_rgba(10,26,54,0.08)]">
              <div className="flex items-start justify-between gap-4"><span className="flex size-10 items-center justify-center bg-[#F4F2EC] text-[#0504AA]"><Icon className="size-5" aria-hidden="true" /></span><StatusPill status={service.status} /></div>
              <h2 className="mt-5 font-serif text-xl text-[#111B32]">{service.title}</h2>
              <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">{service.description}</p>
              <Link to={service.href} className="mt-4 inline-flex items-center text-sm font-semibold text-[#0504AA] underline-offset-4 hover:underline">Learn more<span className="sr-only"> about {service.title}</span></Link>
            </article>
          })}
        </div>
      </div>
    </section>
  </PublicDocument>
)

export default ServicesDirectoryPage
