import React, { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowDownToLine, Menu, X } from 'lucide-react'
import { PWAInstallExperience, requestEvermontInstall } from '@/components/PWAInstallExperience'
import { legalNav, LOGO_PATH, publicNav, quickLinks, serviceLinks, SITE_NAME, SOCIAL_X_URL, SUPPORT_EMAIL, SUPPORT_WHATSAPP_URL, LOGIN_URL } from '@/content/publicPages'

const loginClass = 'inline-flex min-h-11 items-center justify-center rounded-full bg-[#0504AA] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1210C6]'
const membershipClass = 'inline-flex min-h-11 items-center justify-center rounded-full bg-[#C9A227] px-5 py-2.5 text-sm font-semibold text-[#111B32] transition hover:bg-[#E3C978]'

export const SignInLink: React.FC<{ className?: string }> = ({ className = 'inline-flex items-center justify-center rounded-full px-4 py-2.5 text-sm font-semibold text-[#0504AA] hover:bg-[#F7F8FA]' }) => (
  <a href={LOGIN_URL} className={className}>Member Login</a>
)

export const OpenAccountButton: React.FC<{ className?: string }> = ({ className = membershipClass }) => (
  <Link to="/open-account" className={className}>Become a Member</Link>
)

export const MemberLoginLink = SignInLink

export const ContactSupportButton: React.FC = () => (
  <a href={`mailto:${SUPPORT_EMAIL}`} className={loginClass}>Contact EVERMONT Support</a>
)

const openAssistant = () => window.dispatchEvent(new CustomEvent('evermont:open-assistant'))

export const PublicChrome: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const current = (href: string) => (href === '/' ? pathname === '/' : pathname === href)

  useEffect(() => {
    document.documentElement.classList.toggle('evermont-mobile-navigation-open', open)
    return () => document.documentElement.classList.remove('evermont-mobile-navigation-open')
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const launchChat = () => {
    setOpen(false)
    openAssistant()
  }

  return (
    <div className="min-h-screen bg-white text-[#111B32]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#0504AA]">Skip to content</a>
      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link to="/" className="flex min-w-0 shrink-0 items-center gap-2.5" aria-label={`${SITE_NAME} home`}>
            <img src={LOGO_PATH} alt="" className="size-10 rounded-sm object-cover sm:size-11" />
            <span className="min-w-0"><span className="block whitespace-nowrap font-serif text-base font-semibold tracking-[0.08em] text-[#111B32] sm:text-lg">EVERMONT</span><span className="hidden text-[9px] font-semibold uppercase tracking-[0.22em] text-slate-500 sm:block">Credit Union</span></span>
          </Link>
          <nav className="hidden items-center gap-4 text-[12px] font-medium text-slate-600 xl:flex 2xl:gap-5" aria-label="Primary">
            {publicNav.map((item) => <Link key={item.href} to={item.href} aria-current={current(item.href) ? 'page' : undefined} className={`whitespace-nowrap transition ${current(item.href) ? 'text-[#0504AA] underline decoration-[#C9A227] decoration-2 underline-offset-8' : 'hover:text-[#0504AA]'}`}>{item.label}</Link>)}
          </nav>
          <div className="hidden shrink-0 items-center gap-2 xl:flex">
            <button type="button" onClick={openAssistant} className="rounded-full px-3 py-2 text-xs font-semibold text-[#0504AA] transition hover:bg-[#F7F8FA]">Chat With Us</button>
            <SignInLink className={loginClass} />
            <OpenAccountButton className={membershipClass} />
          </div>
          <button type="button" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-slate-200 text-[#0504AA] transition hover:bg-[#F7F8FA] xl:hidden" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-controls="mobile-navigation" aria-label={open ? 'Close menu' : 'Open menu'}>
            {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
        </div>
        {open && (
          <nav id="mobile-navigation" className="border-t border-slate-100 bg-white px-4 py-3 shadow-lg xl:hidden" aria-label="Mobile">
            {publicNav.map((item) => <Link key={item.href} to={item.href} onClick={() => setOpen(false)} aria-current={current(item.href) ? 'page' : undefined} className={`block rounded-sm px-3 py-2.5 text-sm font-semibold ${current(item.href) ? 'bg-[#F7F8FA] text-[#0504AA]' : 'text-[#111B32] hover:bg-[#F7F8FA]'}`}>{item.label}</Link>)}
            <button type="button" onClick={launchChat} className="block w-full rounded-sm px-3 py-2.5 text-left text-sm font-semibold text-[#0504AA] hover:bg-[#F7F8FA]">Chat With Us</button>
            <div className="mt-3 grid gap-2 border-t border-slate-100 pt-3">
              <OpenAccountButton className={`${membershipClass} w-full`} />
              <SignInLink className={`${loginClass} w-full`} />
              <button type="button" onClick={() => { setOpen(false); requestEvermontInstall() }} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[#C9A227]/70 px-4 py-2.5 text-sm font-semibold text-[#111B32]"><ArrowDownToLine className="size-4" aria-hidden="true" /> Install EVERMONT</button>
            </div>
          </nav>
        )}
      </header>
      {children}
      <footer className="border-t border-slate-200 bg-[#F7F8FA]">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-2 lg:grid-cols-[1.1fr_.8fr_.9fr_1fr] lg:px-12">
          <div>
            <Link to="/" className="inline-flex items-center gap-3" aria-label={`${SITE_NAME} home`}><img src={LOGO_PATH} alt="" className="size-12 rounded-sm object-cover" /><span className="font-serif text-lg font-semibold tracking-[0.08em] text-[#111B32]">EVERMONT</span></Link>
            <p className="mt-4 max-w-xs text-sm leading-6 text-slate-600">Where Private Wealth Is Protected. Built on Integrity. Guided by Excellence.</p>
            <div className="mt-5 flex flex-wrap gap-2"><SignInLink className={loginClass} /><OpenAccountButton className={membershipClass} /></div>
          </div>
          <nav aria-label="Quick links"><h2 className="text-sm font-semibold text-[#111B32]">Explore</h2><ul className="mt-3 space-y-2 text-sm">{quickLinks.map((item) => <li key={item.href}><Link to={item.href} className="text-slate-600 hover:text-[#0504AA]">{item.label}</Link></li>)}</ul></nav>
          <nav aria-label="Service information"><h2 className="text-sm font-semibold text-[#111B32]">Information</h2><ul className="mt-3 space-y-2 text-sm">{serviceLinks.map((item) => <li key={item.href}><Link to={item.href} className="text-slate-600 hover:text-[#0504AA]">{item.label}</Link></li>)}</ul></nav>
          <div><h2 className="text-sm font-semibold text-[#111B32]">Contact</h2><address className="mt-3 space-y-2 text-sm not-italic text-slate-600"><p><a href={`mailto:${SUPPORT_EMAIL}`} className="break-all font-semibold text-[#0504AA] hover:underline">{SUPPORT_EMAIL}</a></p><p><a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#0504AA] hover:underline">WhatsApp support</a></p><p><a href={SOCIAL_X_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#0504AA] hover:underline">EVERMONT on X</a></p></address>
            <ul className="mt-5 space-y-2 text-sm">{legalNav.map((item) => <li key={item.href}><Link to={item.href} className="text-slate-600 hover:text-[#0504AA]">{item.label}</Link></li>)}<li><Link to="/security" className="text-slate-600 hover:text-[#0504AA]">Security information</Link></li><li><button type="button" onClick={requestEvermontInstall} className="inline-flex items-center gap-2 font-semibold text-[#0504AA] hover:underline"><ArrowDownToLine className="size-4" aria-hidden="true" />Install EVERMONT</button></li></ul>
          </div>
        </div>
        <div className="border-t border-slate-200"><p className="mx-auto max-w-7xl px-5 py-6 text-xs leading-5 text-slate-500 sm:px-8 lg:px-12">© {new Date().getFullYear()} EVERMONT Credit Union. Service availability, eligibility and terms are subject to confirmation. This public website does not provide account-specific support or financial advice.</p></div>
      </footer>
      <PWAInstallExperience />
    </div>
  )
}
