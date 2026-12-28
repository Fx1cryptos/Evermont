import { HomeLogo, PortalFooter, PortalHeader } from '@/components/site/PortalFrame'
import React from 'react'
import { Link } from 'react-router-dom'
import { SITE_URL, SITE_TAGLINE, SITE_TAGLINE_SECOND, SUPPORT_EMAIL } from '@/config/site'

/** Shared member-auth layout. No promotional panels. */
export const AuthCard: React.FC<React.PropsWithChildren<{ eyebrow: string; title: string; subtitle: string }>> = ({ eyebrow, title, subtitle, children }) => (
  <div className="private-shell flex min-h-dvh flex-col">
  <PortalHeader className="flex items-center justify-between gap-2 px-5 py-3 md:px-10">
    <HomeLogo to="/" wordmark />
    <Link to="/faq" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#0504AA]">Sign-in help</Link>
  </PortalHeader>
  <main className="grid flex-1 items-center justify-items-center bg-slate-50 p-5 md:grid-cols-2 md:p-10 text-[#07142D]">
    <aside className="private-hero mb-4 flex w-full max-w-xl flex-col justify-between p-6 md:mb-0 md:min-h-[65vh] md:p-10"><div className="mt-6"><p className="text-xs uppercase tracking-[.22em] text-amber-200">Private Wealth Secured Bank</p><p className="mt-4 max-w-md font-serif text-3xl md:text-5xl">{SITE_TAGLINE}</p></div><p className="mt-5 text-sm text-blue-100">{SITE_TAGLINE_SECOND}</p></aside>
    <div className="private-surface w-full max-w-[460px] p-6 md:p-9">
      <p className="mt-8 text-xs font-bold uppercase tracking-[0.22em] text-[#C9A227]">{eyebrow}</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-[#0504AA]">{title}</h1>
      <p className="mt-3 text-sm leading-6 text-slate-500">{subtitle}</p>
      <div className="mt-8">{children}</div>
      <div className="mt-10 border-t border-slate-200 pt-5 text-xs leading-5 text-slate-500">
        <a href={SITE_URL} target="_blank" rel="noopener noreferrer" className="mb-4 inline-flex rounded-lg border border-[#0504AA] px-4 py-2 font-semibold text-[#0504AA]">Visit EVERMONT Website</a>
        <p>{SITE_TAGLINE}</p>
        <p>{SITE_TAGLINE_SECOND}</p>
        <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-2 inline-block font-semibold text-[#0504AA] hover:text-[#C9A227]">Contact support</a>
      </div>
    </div>
  </main>
  <PortalFooter />
  </div>
)
