import { useAuth } from '@/contexts/AuthContext'
import React, { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { SITE_NAME } from '@/config/site'
import { SeasonalAnnouncement, SeasonalPopup, trackPublicEvent } from './ChristmasCampaign'

const PORTAL = 'https://app.evermontcredit.online'

export const PRIMARY_NAV = [
  { label: 'Home', to: '/' },
  { label: 'About Us', to: '/about' },
  { label: 'Services', to: '/services/checking' },
  { label: 'Wealth Management', to: '/services/wealth' },
  { label: 'Digital Assets', to: '/services/digital-assets' },
  { label: 'Resources', to: '/resources' },
  { label: 'Contact Us', to: '/contact' },
]

const linkClass = ({ isActive }: { isActive: boolean }) => `public-nav-link transition-colors ${isActive ? 'is-active' : ''}`

export const SiteHeader: React.FC = () => {
  const {user,loading}=useAuth()
  return <SiteHeaderView signedIn={Boolean(user)} loading={loading} />
}

export function SiteHeaderView({ signedIn, loading }: { signedIn:boolean; loading:boolean }) {
  const [open, setOpen] = useState(false)
  return <>
    <header className="public-header sticky top-0 z-40">
      <SeasonalAnnouncement />
      <div className="public-header__inner mx-auto flex max-w-7xl items-center justify-between px-5 py-3 lg:px-8">
        <Link to="/" className="shrink-0" aria-label={`${SITE_NAME} home`}>
          <img src="/images/evermont-wordmark-navy.svg" alt="Evermont Credit Union — Private Wealth. Personal Service." width="220" height="48" className="h-11 w-auto" />
        </Link>
        <nav className="hidden items-center gap-5 text-xs font-semibold xl:flex" aria-label="Primary navigation">
          {PRIMARY_NAV.map(item => <NavLink key={item.to} to={item.to} className={linkClass}>{item.label}</NavLink>)}
        </nav>
        <div className="hidden items-center gap-2 xl:flex">
        {loading ? <span role="status">Checking session…</span> : signedIn ? <Link to="/dashboard" className="public-login-link" onClick={()=>setOpen(false)}>Member portal</Link> : <a href={`${PORTAL}/login`} className="public-login-link">Member Login</a>}
          <a href={`${PORTAL}/register`} onClick={() => trackPublicEvent('account_opening_cta')} className="public-button public-button--small">Open an Account</a>
        </div>
        <button type="button" className="public-menu-button rounded-md p-2 xl:hidden" onClick={() => setOpen(!open)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="public-mobile-nav">{open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}</button>
      </div>
      {open && <nav id="public-mobile-nav" className="public-mobile-nav flex flex-col gap-1 px-5 py-3 xl:hidden" aria-label="Mobile navigation">
        {PRIMARY_NAV.map(item => <Link key={item.to} to={item.to} onClick={() => setOpen(false)}>{item.label}</Link>)}
        <Link to="/membership" onClick={() => setOpen(false)}>Explore Membership</Link>
        {loading ? <span role="status">Checking session…</span> : signedIn ? <Link to="/dashboard" className="public-login-link" onClick={()=>setOpen(false)}>Member portal</Link> : <a href={`${PORTAL}/login`} onClick={() => setOpen(false)}>Member Login</a>}
        <a className="public-button" href={`${PORTAL}/register`} onClick={() => { trackPublicEvent('account_opening_cta'); setOpen(false) }}>Open an Account</a>
      </nav>}
    </header>
    <SeasonalPopup />
  </>
}
