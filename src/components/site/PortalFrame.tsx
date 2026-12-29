import type { ComponentProps, PropsWithChildren } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { MEMBER_LOGO_PATH, SITE_NAME } from '@/config/site'
import { ROUTES } from '@/constants/routes'

export function PortalHeader({ className = '', ...props }: ComponentProps<'header'>) {
  return <header {...props} className={`portal-header sticky top-0 z-20 shrink-0 border-b border-slate-200 bg-white ${className}`} />
}

export function HomeLogo({ to, label, wordmark = false }: { to: string; label?: string; wordmark?: boolean }) {
  return <Link to={to} aria-label={label ?? `${SITE_NAME} home`} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg">
    <img src={MEMBER_LOGO_PATH} alt="" className="h-10 w-auto max-w-16 object-contain" />
    {wordmark && <span className="text-sm font-bold tracking-wider text-[#0504AA]">EVERMONT</span>}
  </Link>
}

const links = [
  ['Contact Us', '/contact'], ['Member Support', ROUTES.SUPPORT], ['Privacy Policy', '/privacy'],
  ['Terms and Conditions', '/terms'], ['Security', '/security'], ['About Evermont', '/about'],
]

export function PortalFooter({ children }: PropsWithChildren) {
  return <footer className="portal-footer mt-auto shrink-0 border-t-2 border-[#C9A227] bg-[#07142D] text-white">
    <div className="mx-auto max-w-7xl px-5 py-7 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs font-bold tracking-[.16em] text-[#E7CA80]">2026 EVERMONT PRIVATE WEALTH</p>
        <Link to="/faq" className="inline-flex min-h-11 items-center gap-3 rounded-full bg-[#F4E6C4] px-5 text-sm font-bold text-[#07142D] hover:bg-white active:bg-amber-100">
          FAQ <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <nav aria-label="Help and policies" className="mt-3 flex flex-wrap gap-x-5 border-b border-white/15 pb-3">
        {links.map(([label, to]) => <Link key={to} to={to} className="inline-flex min-h-11 items-center text-sm text-slate-100 underline-offset-4 hover:text-amber-200 hover:underline">{label}</Link>)}
      </nav>
      {children}
      <p className="mt-4 text-xs leading-5 text-slate-300">©️ 2026 Evermont Private Wealth. All rights reserved.</p>
    </div>
  </footer>
}

export function AccessFrame({ children }: PropsWithChildren) {
  return <div className="flex min-h-dvh flex-col bg-slate-50">
    <PortalHeader className="px-5 py-3"><HomeLogo to="/" wordmark /></PortalHeader>
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center text-[#07142D]">{children}</main>
    <PortalFooter />
  </div>
}
