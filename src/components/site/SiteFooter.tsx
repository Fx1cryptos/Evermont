import { ContactChannels, CONTACT_EMAIL } from './ContactChannels'
import React from 'react'
import marketingTags from './marketing-analytics.html?raw'
import { Link } from 'react-router-dom'
import { SITE_NAME, SUPPORT_EMAIL } from '@/config/site'

const columns = [
  { heading: 'Services', links: [['Checking', '/services/checking'], ['Savings', '/services/savings'], ['Loans & Credit', '/loans'], ['Payments & Transfers', '/transfers-payments'], ['Mortgages (education)', '/mortgages'], ['Wealth Management', '/services/wealth'], ['Digital Assets', '/services/digital-assets'], ['Financial Resources', '/resources']] },
  { heading: 'Membership', links: [['Explore Membership', '/membership'], ['Open an Account', '/open-account'], ['About EVERMONT', '/about'], ['Contact Us', '/contact']] },
  { heading: 'Trust & Safety', links: [['Security', '/security'], ['Privacy Policy', '/privacy'], ['Terms of Use', '/terms'], ['Disclosures', '/disclosures'], ['Accessibility', '/accessibility']] },
]

export const SiteFooter: React.FC = () => <footer className="public-footer">
  <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
    <div className="grid gap-10 border-b border-white/15 pb-10 md:grid-cols-[1.25fr_repeat(3,1fr)]">
      <div>
        <img src="/images/evermont-wordmark-white.svg" alt="Evermont Credit Union — Private Wealth. Personal Service." width="220" height="48" className="h-12 w-auto" />
        <p className="mt-5 max-w-sm text-sm leading-7 text-white/70">Private Wealth. Personal Service. Explore our member-first financial education and eligibility information.</p>
        <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-4 inline-block text-sm font-semibold text-[#D6BA7A] hover:underline">{SUPPORT_EMAIL}</a>
        <p className="my-2 text-sm text-white/70">{CONTACT_EMAIL}</p>
        <ContactChannels />
      </div>
      {columns.map(col => <div key={col.heading}>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#D6BA7A]">{col.heading}</p>
        <ul className="mt-4 flex flex-col gap-3 text-sm text-white/70">{col.links.map(([label, to]) => <li key={to}><Link to={to} className="hover:text-white">{label}</Link></li>)}</ul>
      </div>)}
    </div>
    <div className="flex flex-col gap-3 pt-6 text-xs text-white/55 sm:flex-row sm:items-center sm:justify-between">
      <p>© {new Date().getFullYear()} {SITE_NAME}. All rights reserved.</p>
      <p>Prototype for demonstration. Not a chartered bank. Not FDIC or NCUA insured. No real money movement.</p>
    </div>
  </div>
  {import.meta.env.PROD && <iframe hidden title="Public site analytics" sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={marketingTags} onLoad={event => { event.currentTarget.dataset.analyticsReady = 'true' }} />}
</footer>
