import React, { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowDownToLine, Menu, X } from 'lucide-react'
import { PWAInstallExperience, requestEvermontInstall } from '@/components/PWAInstallExperience'
import { CampaignStrip, WelcomeCampaignDialog } from '@/components/WelcomeCampaign'
import { legalNav, LOGO_PATH, publicNav, quickLinks, serviceLinks, SITE_NAME, SOCIAL_X_URL, SUPPORT_EMAIL, SUPPORT_WHATSAPP_URL, LOGIN_URL } from '@/content/publicPages'

const loginClass = 'inline-flex min-h-11 items-center justify-center rounded-full border border-evermont-blue px-4 py-2.5 text-sm font-semibold text-evermont-blue transition hover:bg-evermont-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold'
const membershipClass = 'inline-flex min-h-11 items-center justify-center rounded-full bg-evermont-lime px-5 py-2.5 text-sm font-semibold text-evermont-dark transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold'

export const SignInLink: React.FC<{ className?: string }> = ({ className = loginClass }) => (
  <a href={LOGIN_URL} aria-label="Open the EVERMONT member portal sign-in" className={className}>Member Login</a>
)

export const OpenAccountButton: React.FC<{ className?: string }> = ({ className = membershipClass }) => (
  <Link to="/open-account" className={className}>Open an Account</Link>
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
    setOpen(false)
  }, [pathname])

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
    <div className="min-h-screen bg-evermont-white text-evermont-dark">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-evermont-white focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-evermont-blue">Skip to content</a>
      <CampaignStrip />
      <header className="sticky top-0 z-50 border-b border-evermont-border bg-evermont-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-2 py-2.5 sm:px-6 lg:px-8">
          <Link to="/" className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-3" aria-label={`${SITE_NAME} home`}>
            <img src={LOGO_PATH} alt="" width="48" height="48" className="size-8 object-contain sm:size-12" />
            <span className="hidden min-w-0 min-[380px]:block"><span className="block whitespace-nowrap font-serif text-sm font-semibold tracking-[0.06em] text-evermont-dark sm:text-lg">EVERMONT</span><span className="hidden text-[9px] font-semibold uppercase tracking-[0.2em] text-evermont-muted sm:block">Credit Union</span></span>
          </Link>
          <nav className="hidden items-center gap-4 text-xs font-semibold text-evermont-muted xl:flex 2xl:gap-5" aria-label="Primary navigation">
            {publicNav.map((item) => <Link key={item.href} to={item.href} aria-current={current(item.href) ? 'page' : undefined} className={`whitespace-nowrap transition hover:text-evermont-blue ${current(item.href) ? 'text-evermont-blue underline decoration-evermont-gold decoration-2 underline-offset-8' : ''}`}>{item.label}</Link>)}
          </nav>
          <div className="hidden shrink-0 items-center gap-2 xl:flex">
            <SignInLink className={loginClass} />
            <OpenAccountButton className={membershipClass} />
          </div>
          <div className="flex shrink-0 items-center gap-1.5 xl:hidden">
            <SignInLink className="hidden min-h-11 items-center justify-center whitespace-nowrap rounded-full border border-evermont-blue px-3 text-xs font-semibold text-evermont-blue transition hover:bg-evermont-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold sm:inline-flex" />
            <OpenAccountButton className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full bg-evermont-lime px-3 text-xs font-semibold text-evermont-dark transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold sm:px-3.5" />
            <button type="button" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-evermont-border text-evermont-blue transition hover:bg-evermont-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-controls="mobile-navigation" aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}>
              {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
            </button>
          </div>
        </div>
        {open && (
          <nav id="mobile-navigation" className="border-t border-evermont-border bg-evermont-white px-4 py-3 shadow-lg xl:hidden" aria-label="Mobile navigation">
            {publicNav.map((item) => <Link key={item.href} to={item.href} onClick={() => setOpen(false)} aria-current={current(item.href) ? 'page' : undefined} className={`block px-3 py-3 text-sm font-semibold transition ${current(item.href) ? 'bg-evermont-light text-evermont-blue' : 'text-evermont-dark hover:bg-evermont-light'}`}>{item.label}</Link>)}
            <button type="button" onClick={launchChat} className="block w-full px-3 py-3 text-left text-sm font-semibold text-evermont-blue hover:bg-evermont-light">Chat with us</button>
            <div className="mt-3 grid gap-2 border-t border-evermont-border pt-3">
              <OpenAccountButton className={`${membershipClass} w-full`} />
              <SignInLink className={`${loginClass} w-full`} />
              <button type="button" onClick={() => { setOpen(false); requestEvermontInstall() }} className="inline-flex min-h-11 w-full items-center justify-center gap-2 border border-evermont-border px-4 py-2.5 text-sm font-semibold text-evermont-dark"><ArrowDownToLine className="size-4" aria-hidden="true" />Install EVERMONT</button>
            </div>
          </nav>
        )}
      </header>
      {children}
      <footer className="border-t border-evermont-border bg-evermont-light">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-2 lg:grid-cols-[1.2fr_.8fr_.9fr_1fr] lg:px-12">
          <div>
            <Link to="/" className="inline-flex items-center gap-3" aria-label={`${SITE_NAME} home`}><img src={LOGO_PATH} alt="" width="48" height="48" className="size-12 object-contain" /><span className="font-serif text-lg font-semibold tracking-[0.08em] text-evermont-dark">EVERMONT</span></Link>
            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-evermont-blue">Private Wealth. Personal Service.</p>
            <p className="mt-2 max-w-xs font-serif text-xl leading-7 text-evermont-dark">A thoughtful approach to financial services.</p>
            <p className="mt-2 max-w-xs text-sm leading-6 text-evermont-muted">Explore public information and confirm availability directly.</p>
            <div className="mt-5 flex flex-wrap gap-2"><SignInLink className={loginClass} /><OpenAccountButton className={membershipClass} /></div>
          </div>
          <nav aria-label="Explore EVERMONT"><h2 className="text-sm font-semibold text-evermont-dark">Explore</h2><ul className="mt-3 grid gap-2 text-sm">{quickLinks.map((item) => <li key={item.href}><Link to={item.href} className="text-evermont-muted transition hover:text-evermont-blue">{item.label}</Link></li>)}</ul></nav>
          <nav aria-label="Service information"><h2 className="text-sm font-semibold text-evermont-dark">Services &amp; information</h2><ul className="mt-3 grid gap-2 text-sm">{serviceLinks.map((item) => <li key={item.href}><Link to={item.href} className="text-evermont-muted transition hover:text-evermont-blue">{item.label}</Link></li>)}</ul></nav>
          <div><h2 className="text-sm font-semibold text-evermont-dark">Contact</h2><address className="mt-3 space-y-2 text-sm not-italic text-evermont-muted"><p><a href={`mailto:${SUPPORT_EMAIL}`} className="break-all font-semibold text-evermont-blue hover:underline">{SUPPORT_EMAIL}</a></p><p><a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-evermont-blue hover:underline">WhatsApp support</a></p><p><a href={SOCIAL_X_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-evermont-blue hover:underline">EVERMONT on X</a></p></address>
            <ul className="mt-5 grid gap-2 text-sm">{legalNav.map((item) => <li key={item.href}><Link to={item.href} className="text-evermont-muted hover:text-evermont-blue">{item.label}</Link></li>)}<li><Link to="/security" className="text-evermont-muted hover:text-evermont-blue">Security information</Link></li><li><button type="button" onClick={requestEvermontInstall} className="inline-flex items-center gap-2 font-semibold text-evermont-blue hover:underline"><ArrowDownToLine className="size-4" aria-hidden="true" />Install EVERMONT</button></li></ul>
          </div>
        </div>
        <div className="border-t border-evermont-border"><p className="mx-auto max-w-7xl px-5 py-6 text-xs leading-5 text-evermont-muted sm:px-8 lg:px-12">© {new Date().getFullYear()} EVERMONT Credit Union. Public information only; service availability, eligibility and terms require direct confirmation. This site does not provide account-specific support or financial advice.</p></div>
      </footer>
      <PWAInstallExperience />
      <WelcomeCampaignDialog />
    </div>
  )
}
