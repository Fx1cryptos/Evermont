import { ContactChannels, CONTACT_EMAIL } from './ContactChannels'
import React from 'react'
import marketingTags from './marketing-analytics.html?raw'
import { Link } from 'react-router-dom'
import { PUBLIC_SITE_NAME, PUBLIC_SITE_TAGLINE, PUBLIC_SITE_TAGLINE_SECOND, SUPPORT_EMAIL } from '@/config/site'

const columns = [
  { heading: 'Banking', links: [['Checking', '/services/checking'], ['Savings', '/services/savings'], ['Credit Cards', '/credit-cards'], ['Digital Assets', '/services/digital-assets']] },
  { heading: 'Borrow & Plan', links: [['Loans', '/loans'], ['Personal Loans', '/loans/personal'], ['Auto Loans', '/loans/auto'], ['Retirement & 401(k)', '/retirement'], ['Private Wealth', '/services/wealth'], ['Investments', '/services/investments']] },
  { heading: 'Company', links: [['Membership', '/membership'], ['About Us', '/about'], ['Contact', '/contact'], ['Security', '/security'], ['Member Sign In', '/login']] },
  { heading: 'Legal', links: [['Privacy', '/privacy'], ['Terms', '/terms'], ['Disclosures', '/disclosures'], ['Accessibility', '/accessibility']] },
]

export const SiteFooter: React.FC = () => (
  <footer className="border-t border-slate-200 bg-white">
    <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
      <div className="grid gap-10 border-b border-slate-200 pb-10 lg:grid-cols-[1.2fr_repeat(4,1fr)]">
        <div>
          <p className="font-semibold tracking-[0.16em] text-[#07142D]">{PUBLIC_SITE_NAME.toUpperCase()}</p>
          <p className="mt-4 max-w-xs text-sm leading-6 text-slate-500">{PUBLIC_SITE_TAGLINE}</p>
          <p className="mt-1 max-w-xs text-sm leading-6 text-slate-500">{PUBLIC_SITE_TAGLINE_SECOND}</p>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-3 inline-block text-sm font-semibold text-[#142541] hover:underline">{SUPPORT_EMAIL}</a><p className="my-3 break-words">{CONTACT_EMAIL}</p><ContactChannels/>
        </div>
        {columns.map(col => (
          <div key={col.heading}>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C9A227]">{col.heading}</p>
            <ul className="mt-4 flex flex-col gap-3 text-sm text-slate-500">
              {col.links.map(([label, to]) => <li key={to}><Link to={to} className="hover:text-[#142541]">{label}</Link></li>)}
            </ul>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <p>© {new Date().getFullYear()} {PUBLIC_SITE_NAME}. All rights reserved.</p>
      </div>
    </div>
    {import.meta.env.PROD && <iframe hidden title="Public site analytics" sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={marketingTags} />}
  </footer>
)
