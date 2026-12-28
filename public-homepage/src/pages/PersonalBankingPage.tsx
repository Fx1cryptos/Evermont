import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CreditCard, Landmark, ShieldCheck } from 'lucide-react'
import { PublicDocument, StatusPill } from '@/components/PageBanner'

const categories = [
  { title: 'Checking', status: 'Availability not verified', text: 'Review the informational overview. Product terms and fees are not published on this page.', href: '/checking', icon: Landmark },
  { title: 'Savings', status: 'Information only', text: 'Savings information without an unpublished rate, yield or return claim.', href: '/savings', icon: Landmark },
  { title: 'Transfers and payments', status: 'Availability not verified', text: 'Transfer availability, limits, timing and fees must be confirmed through an approved member channel.', href: '/services', icon: CreditCard },
  { title: 'Account access', status: 'Separate member portal', text: 'Sign-in remains on the existing member portal. This public website does not show balances.', href: '/open-account', icon: ShieldCheck },
]

export const PersonalBankingPage: React.FC = () => (
  <PublicDocument path="/personal-banking" eyebrow="Personal Banking" title="Personal financial services, clearly described." lede="These pages explain service categories and the next step. A description does not confirm that a product, rate or feature is currently available." imageAlt="EVERMONT checking campaign artwork with branded everyday banking imagery; illustrative only." actions={[{ href: '/services', label: 'View the directory' }, { href: '/contact', label: 'Contact Our Team' }]}>
    <section className="bg-evermont-light" aria-label="Personal banking information">
      <div className="mx-auto grid max-w-6xl gap-5 px-5 py-16 sm:grid-cols-2 lg:px-8">
        {categories.map(({ title, status, text, href, icon: Icon }) => (
          <article key={title} className="flex min-h-56 flex-col border border-evermont-border bg-evermont-white p-7">
            <div className="flex items-center justify-between gap-4"><Icon className="size-6 text-evermont-blue" aria-hidden="true" /><StatusPill status={status} /></div>
            <h2 className="mt-5 font-serif text-2xl text-evermont-dark">{title}</h2>
            <p className="mt-3 flex-1 text-sm leading-7 text-evermont-muted">{text}</p>
            <Link to={href} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-evermont-blue">Learn more <ArrowRight className="size-4" aria-hidden="true" /></Link>
          </article>
        ))}
      </div>
    </section>
  </PublicDocument>
)

export default PersonalBankingPage
