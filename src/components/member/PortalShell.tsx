import {useIncomingCount} from '@/hooks/useInbox'
import React, { useEffect, useRef, useState } from 'react'
import { Bell, CreditCard, FileText, Headphones, LayoutDashboard, LogOut, Menu, Receipt, Send, UserRound, WalletCards, X, Home, ShieldCheck, Settings } from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ROUTES } from '@/constants/routes'
import { MEMBER_LOGO_PATH, SITE_NAME, SITE_POSITIONING, SITE_TAGLINE, SITE_TAGLINE_SECOND, SITE_URL, SUPPORT_EMAIL } from '@/config/site'
import { useAuth } from '@/contexts/AuthContext'

import { NotificationContext, useNotifications } from '@/hooks/useNotifications'

const groups = [
  { label: 'Your wealth', items: [
    { label: 'Overview', to: ROUTES.DASHBOARD, icon: LayoutDashboard },
    { label: 'My Accounts', to: ROUTES.ACCOUNTS, icon: WalletCards },
    { label: 'Digital Assets', to: '/digital-assets/overview', icon: WalletCards },
  ] },
  { label: 'Banking', items: [
    { label: 'Transfers & Payments', to: '/services/ach', icon: Send },
    { label: 'Beneficiaries', to: ROUTES.BENEFICIARIES, icon: UserRound },
    { label: 'Transaction History', to: ROUTES.TRANSACTIONS, icon: Receipt },
    { label: 'Statements', to: '/statements', icon: FileText },
    { label: 'Cards', to: '/services/virtual-card', icon: CreditCard },
  ] },
  { label: 'Your membership', items: [
    { label: 'Activation', to: ROUTES.ACTIVATION, icon: ShieldCheck },
    { label: 'Notifications', to: '/alerts', icon: Bell },
    { label: 'Membership', to: '/membership', icon: WalletCards },
    { label: 'About Us', to: '/about', icon: Home },
    { label: 'Member profile', to: ROUTES.PROFILE, icon: UserRound },
    { label: 'Account Settings', to: ROUTES.SETTINGS, icon: Settings },
  ] },
  { label: 'Support', items: [
    { label: 'Messages', to: ROUTES.SUPPORT, icon: Headphones },
  ] },
]

const navClass = ({ isActive }: { isActive: boolean }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-[13px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[#C9A227] ${isActive ? 'bg-[#0504AA] text-white shadow-sm shadow-[#0504AA]/20' : 'text-slate-600 hover:bg-slate-100 hover:text-[#0504AA]'}`

export const PortalShell: React.FC<React.PropsWithChildren<{ title: string; eyebrow?: string }>> = ({ title, eyebrow = 'Member portal', children }) => {
  const { signOut, user, adminRole } = useAuth()
  const incoming = useIncomingCount(user?.id)
  const alerts = useNotifications(user?.id)
  const { unreadCount } = alerts
  const location = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [collapsed,setCollapsed] = useState(false)
  const drawer = useRef<HTMLDialogElement>(null)
  const [signOutError, setSignOutError] = useState(false)
  const handleSignOut = async () => {
    setSignOutError(false)
    try {
      await signOut()
      navigate(ROUTES.LOGIN, { replace: true })
    } catch {
      setSignOutError(true)
    }
  }
  const failure = signOutError && <p role="alert" className="px-4 py-2 text-sm text-rose-800">We could not sign you out. Please try again.</p>
  const displayName = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || 'Member'

  const initials = displayName.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join('')

  useEffect(() => {
    const dialog = drawer.current
    if (!open || !dialog) return
    dialog.showModal()
    const screen = window.matchMedia('(min-width: 1024px)')
    const closeOnDesktop = () => { if (screen.matches) setOpen(false) }
    screen.addEventListener('change', closeOnDesktop)
    return () => { screen.removeEventListener('change', closeOnDesktop); dialog.close() }
  }, [open])

  useEffect(() => {
    setOpen(false)
  }, [location.pathname, location.search])

  const brand = (onNavigate?: () => void) => (
    <Link to={ROUTES.DASHBOARD} onClick={onNavigate} className="flex min-w-0 items-center gap-3" aria-label={`${SITE_NAME} member dashboard`}>
      <img src={MEMBER_LOGO_PATH} alt="" width={42} height={42} className="size-10 shrink-0 rounded-xl object-contain" />
      <span className="min-w-0"><strong className="block truncate text-sm tracking-tight text-[#07142D]">EVERMONT</strong><small className="block truncate text-[9px] font-bold uppercase tracking-[.13em] text-[#786017]">{SITE_POSITIONING}</small></span>
    </Link>
  )

  const linkGroups = (onNavigate?: () => void) => <>
    {adminRole && <NavLink to={ROUTES.ADMIN_DASHBOARD} className={navClass} onClick={onNavigate}>Staff dashboard</NavLink>}
    {groups.map(group => (
    <div key={group.label}>
      <p className="private-overline mb-2 mt-6 px-3">{group.label}</p>
      <div className="grid gap-0.5">{group.items.map(({ label, to, icon: Icon }) => label === 'Transfers & Payments' ? (
        <details key={to} open={['/services/ach','/services/wire','/services/transfer','/services/bill-pay','/services/check-deposit','/services/mobile-deposit'].includes(location.pathname) || undefined}>
          <summary className="cursor-pointer rounded-xl px-3 py-2.5 text-[13px] font-semibold text-slate-700 hover:bg-slate-100"><Icon className="mr-2 inline size-4" />{label}</summary>
          <div className="ml-5 grid border-l border-slate-200 pl-2">{[
            ['ACH payments',to], ['Transfers','/services/transfer'], ['Wire transfers','/services/wire'], ['Pay bills','/services/bill-pay'], ['Check deposits','/services/check-deposit'], ['Mobile deposits','/services/mobile-deposit']
          ].map(([name,path]) => <NavLink key={path} to={path} className={navClass} onClick={onNavigate}>{name}</NavLink>)}</div>
        </details>
      ) : <NavLink key={to} to={to} className={navClass} onClick={onNavigate}><Icon className="size-4 shrink-0" aria-hidden="true" />{label}{to === ROUTES.SUPPORT && incoming != null && <span aria-live="polite">({incoming})</span>}</NavLink>)}</div>
    </div>
  ))}</>

  return <div className="private-shell min-h-screen bg-[#F5F6F9] text-[#07142D]">
    <a href="#member-content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Skip to member content</a>
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-slate-200/80 bg-white px-4 pb-4 pt-5 lg:flex" style={collapsed ? {display:"none"} : undefined}>
      {brand()}
      <div className="mt-5 rounded-xl border border-[#E8E2D2] bg-[#FAF9F5] px-4 py-3.5">
        <p className="text-[11px] font-semibold leading-5 text-[#41485A]">{SITE_TAGLINE}</p>
        <p className="mt-1 text-[10px] leading-4 text-slate-500">{SITE_TAGLINE_SECOND}</p>
      </div>
      <nav className="mt-2 flex-1 overflow-y-auto pb-4" aria-label="Member navigation">
        <a href={SITE_URL} target="_blank" rel="noopener noreferrer" className="mt-4 flex min-h-10 items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#0504AA]"><Home className="size-4" aria-hidden="true" />Visit EVERMONT Website</a>
        {linkGroups()}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-1 flex min-h-10 items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#0504AA]"><Headphones className="size-4" aria-hidden="true" />Contact Us</a>
      </nav>
      <div className="border-t border-slate-100 pt-3">
        <Link to={ROUTES.PROFILE} className="flex min-w-0 items-center gap-3 rounded-xl px-2 py-2 hover:bg-slate-50"><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#0504AA]/10 text-sm font-bold text-[#0504AA]" aria-hidden="true">{initials}</span><span className="min-w-0"><strong className="block truncate text-xs text-[#07142D]">{displayName}</strong><span className="block truncate text-[10px] text-slate-500">Member profile</span></span></Link>
        <button type="button" onClick={() => void handleSignOut()} className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-red-50 hover:text-red-700"><LogOut className="size-4" aria-hidden="true" />Log out</button>
      </div>
    </aside>

    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur " data-sidebar-open={!collapsed}>
      <div className="flex min-h-[68px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" className="hidden rounded-lg border p-2 lg:block" onClick={()=>setCollapsed(!collapsed)} aria-label="Toggle member navigation" aria-expanded={!collapsed}><Menu size={20}/></button>
          <button type="button" onClick={() => setOpen(true)} className="rounded-xl border border-slate-200 p-2 text-[#07142D] lg:hidden" aria-label="Open member navigation" aria-controls="mobile-member-navigation" aria-expanded={open}><Menu className="size-5" /></button>
          <Link to={ROUTES.DASHBOARD} className="shrink-0" aria-label="Evermont member dashboard"><img src={MEMBER_LOGO_PATH} alt="" width={34} height={34} className="size-[34px] rounded-lg object-contain" /></Link>
          <div className="min-w-0"><p className="truncate text-[10px] font-bold uppercase tracking-[.15em] text-[#786017]">{eyebrow}</p><h1 className="truncate text-base font-semibold tracking-tight text-[#07142D] sm:text-lg">{title}</h1></div>
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-3">
          <Link to={ROUTES.PROFILE} aria-label="Member profile" className="hidden items-center gap-2.5 md:flex">
            <span className="flex size-10 items-center justify-center rounded-full bg-[#0504AA] text-xs font-bold text-white">{initials}</span>
            <span className="hidden max-w-36 truncate text-sm font-semibold xl:block">{displayName}</span>
          </Link>
          <Link to={ROUTES.SUPPORT} aria-label={incoming == null ? 'Messages, count unavailable' : 'Messages, '+incoming+' unread'} className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-blue-50 px-2 text-[#0504AA]"><Headphones size={20}/><span aria-live="polite">{incoming}</span></Link><Link to="/alerts" className="relative rounded-xl border border-slate-200 bg-white p-2.5 text-[#0504AA] transition hover:bg-blue-50" aria-label={alerts.error ? "Notifications, count unavailable" : unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}>{unreadCount != null && unreadCount > 0 && <small aria-live="polite" className="absolute right-0 top-0 rounded-full bg-[#0504AA] px-1 text-white">{unreadCount}</small>}<Bell className="size-5" aria-hidden="true" /></Link>
          <span className="hidden items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 sm:flex"><span className="size-1.5 rounded-full bg-emerald-500" />Member session</span>
          <button type="button" onClick={() => void handleSignOut()} className="hidden min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium hover:bg-rose-50 hover:text-rose-700 lg:flex">
            <LogOut className="size-4" aria-hidden="true" />Sign out
          </button>
        </div>
      </div>
      {!open && failure}
    </header>

    <dialog id="mobile-member-navigation" ref={drawer} onCancel={() => setOpen(false)} aria-label="Mobile member navigation" className="member-drawer" onClick={event => { if(event.target === event.currentTarget) setOpen(false) }}>
      <nav className="flex h-full w-[min(86vw,340px)] flex-col bg-white p-4 shadow-2xl" onClick={event => event.stopPropagation()} aria-label="Mobile member navigation" >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">{brand(() => setOpen(false))}<button type="button" onClick={() => setOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close navigation"><X className="size-5 shrink-0" /></button></div>
        <div className="my-3 flex items-center gap-3 rounded-xl bg-[#F5F7FB] p-3"><span className="flex size-9 items-center justify-center rounded-full bg-[#0504AA]/10 text-sm font-bold text-[#0504AA]">{initials}</span><div className="min-w-0"><p className="truncate text-sm font-semibold text-[#07142D]">{displayName}</p><p className="truncate text-xs text-slate-500">Secure member access</p></div></div>
        <div className="flex-1 overflow-y-auto pb-4"><a href={SITE_URL} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)} className="flex min-h-10 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"><Home className="size-4" aria-hidden="true" />Visit EVERMONT Website</a>{linkGroups(() => setOpen(false))}<a href={`mailto:${SUPPORT_EMAIL}`} onClick={() => setOpen(false)} className="flex min-h-10 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"><Headphones className="size-4" aria-hidden="true" />Contact Us</a></div>
        <button type="button" onClick={() => void handleSignOut()} className="mt-3 flex items-center gap-2 border-t border-slate-100 px-3 pt-4 text-sm font-semibold text-slate-600"><LogOut className="size-4" aria-hidden="true" />Log out</button>
        {failure}
      </nav>
    </dialog>

    <div className="flex min-h-[calc(100vh-4.25rem)] flex-col " data-sidebar-open={!collapsed}>
      <main id="member-content" tabIndex={-1} className="flex-1"><div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8"><NotificationContext.Provider value={alerts}>{children}</NotificationContext.Provider></div></main>
      <footer className="border-t border-slate-200/80 bg-white px-4 py-5 sm:px-6 lg:px-8"><div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-3"><img src={MEMBER_LOGO_PATH} alt="" width={32} height={32} className="size-8 rounded-lg object-contain" /><div className="text-[11px] leading-5 text-slate-500"><p className="font-semibold text-[#07142D]">{SITE_NAME}</p><p>{SITE_TAGLINE_SECOND}</p></div></div><a href={`mailto:${SUPPORT_EMAIL}`} className="text-sm font-semibold text-[#0504AA] hover:text-[#C9A227]">Contact support</a></div></footer>
    </div>
  </div>
}

export const SupportCard: React.FC = () => <aside className="rounded-xl border border-slate-200 bg-white p-5"><p className="font-semibold text-[#0504AA]">Support</p><p className="mt-1 text-sm text-slate-600">Message the member support team. This does not submit a transaction.</p><Link to={ROUTES.SUPPORT} className="mt-3 inline-block text-sm font-semibold text-[#0504AA] hover:text-[#C9A227]">Open support</Link></aside>
