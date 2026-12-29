import { HomeLogo, PortalFooter, PortalHeader } from '@/components/site/PortalFrame'
import {useInboxUpdates} from '@/hooks/useInbox'
import { StaffEvents } from './StaffEvents'
import useSWR from 'swr'
import { supportRequest } from '@/services/adminSupportRequest'
import React from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useAdminAuth } from '@/contexts/AdminAuthContext'
import { Link, NavLink } from 'react-router-dom'
import { Activity, Archive, BookOpen, CircleDollarSign, ClipboardList, Gauge, Headphones, KeyRound, PanelLeftClose, ShieldCheck, UserRound, Wallet, MessageCircle, LogOut, Menu, X } from 'lucide-react'

interface AdminLayoutProps {
  children: React.ReactNode
  staffName?: string
  staffRole?: string
  onLogout?: () => void
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  children,
  staffName: suppliedName,
  staffRole: suppliedRole,
  onLogout,
}) => {
  const { user, signOut } = useAuth()
  const { role } = useAdminAuth()
  const canViewSupport = role && ['SUPER_ADMIN','ADMIN','OPERATIONS','SUPPORT'].includes(role)
  useInboxUpdates(canViewSupport ? user?.id : undefined, true)
  const {data: counts, error: countError} = useSWR(
    canViewSupport && user ? ['admin-support-unread',user.id] : null,
    () => supportRequest<{unread:number; waiting:number | null}>('/api/support?summary=unread',{},user?.id),
    { refreshInterval: 10000 },
  )
  const unread = countError ? undefined : counts?.unread
  const waiting = countError ? undefined : counts?.waiting
  const staffName = user?.firstName || user?.email || suppliedName || 'Staff'
  const staffRole = role || suppliedRole || 'Staff'
  const [logoutError, setLogoutError] = React.useState(false)
  const [sidebarOpen, setSidebarOpen] = React.useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false)

  const adminMenuItems = [
    {label:'Admin overview',path:'/admin/dashboard',icon:Gauge},
    ...(role==='SUPER_ADMIN' ? [
      {label:'Member directory',path:'/admin/members',icon:UserRound},
      {label:'Institution accounts',path:'/admin/accounts',icon:Wallet},
      ...(import.meta.env.VITE_REVIEW_BALANCE_WORKSPACE === 'true' ? [{label:'Account opening',path:'/admin/account-opening',icon:Wallet},{label:'Balance management',path:'/admin/balance-management',icon:Wallet},
      {label:'Funding reconciliation',path:'/admin/funding-reconciliation',icon:CircleDollarSign}] : []),
      {label:'Financial operations',path:'/admin/transactions',icon:Activity},
      {label:'Transaction register',path:'/admin/register',icon:ClipboardList},
      {label:'Service requests',path:'/admin/requests',icon:ClipboardList},
      {label:'Administrative audit',path:'/admin/audit-logs',icon:Archive},
    ] : []),
    ...(canViewSupport ? [{label:'Support inbox',path:'/admin/support',icon:Headphones}] : []),
    ...(role==='SUPER_ADMIN'||role==='ADMIN' ? [{label:'AI training center',path:'/admin/ai-training',icon:BookOpen},{label:'Automation health',path:'/admin/automation',icon:ShieldCheck},{label:'Notification queue',path:'/admin/notification-queue',icon:ShieldCheck}] : []),
    {label:'Role & permissions',path:'/admin/roles',icon:BookOpen},
    {label:'Security settings',path:'/admin/security',icon:ShieldCheck},
    {label:'Staff settings',path:'/admin/settings',icon:KeyRound},
  ]
  const links = (expanded:boolean) => adminMenuItems.map(({label,path,icon:Icon})=>(
    <NavLink key={path} to={path} aria-label={label} onClick={()=>setMobileMenuOpen(false)}
      className={({isActive})=>'mb-1 flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm '+(isActive?'bg-[#0504AA] text-white ring-1 ring-[#C9A227]':'text-slate-200 hover:bg-white/10')}>
      <Icon size={18} aria-hidden="true"/>{expanded && label}
    </NavLink>))
  return (
    <div className="flex h-dvh bg-evermont-light">
      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'w-64' : 'w-20'
        } bg-[#07143D] text-white transition-all duration-300 flex flex-col hidden md:flex`}
      >
        <div className="p-4 border-b border-blue-700">
          <div className="flex items-center gap-3">
            <HomeLogo to="/admin/dashboard" label="Staff dashboard" />
            {sidebarOpen && <span className="font-bold">EVERMONT · Staff</span>}
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-4">
          {links(sidebarOpen)}
        </nav>

        <div className="p-4 border-t border-blue-700">
          <button
            aria-label={sidebarOpen ? "Collapse navigation" : "Expand navigation"}
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="w-full flex items-center justify-center px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            <PanelLeftClose size={18} />
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="min-w-0 flex-1 flex flex-col overflow-y-auto">
        {/* Header */}
        <PortalHeader className="bg-white border-b border-evermont-border px-3 sm:px-6 py-3 flex flex-wrap gap-2 items-center justify-between">
          <div className="flex items-center gap-1 sm:gap-4">
            <button
              aria-label="Open administration navigation" aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 hover:bg-gray-100 rounded"
            >
              {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
            <HomeLogo to="/dashboard" label="Member dashboard" />
            <h1 className="hidden sm:block text-base sm:text-xl font-bold text-evermont-blue">Staff portal</h1>
          </div>

          <div className="flex items-center gap-1 sm:gap-4">
            {canViewSupport && <Link to={unread ? '/admin/support?unread=1' : '/admin/support'} className="relative inline-flex min-h-11 min-w-11 items-center justify-center gap-2 p-2 rounded hover:bg-gray-100"
              aria-label={unread == null ? 'Support inbox, unread count unavailable' : `Support inbox, ${unread} unread messages, ${waiting == null ? 'handoff count unavailable' : waiting + ' handoffs awaiting staff'}`}>
              {Boolean(waiting) && <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">{waiting} waiting</span>}
              <MessageCircle size={22} aria-hidden="true" className="text-[#0504AA]" />
              {unread != null && unread > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-red-700 px-1.5 text-xs font-bold text-white">{unread}</span>}
            </Link>}

            <div className="hidden sm:flex items-center gap-3 pl-4 border-l border-evermont-border">
              <div className="hidden max-w-44 truncate lg:block text-right">
                <div className="font-medium text-sm text-gray-900">{staffName}</div>
                <div className="text-xs text-gray-500">{staffRole}</div>
              </div>
              <div className="w-8 h-8 rounded-full bg-evermont-gold text-evermont-blue flex items-center justify-center font-bold">
                {staffName.charAt(0)}
              </div>
            </div>

            <button
              onClick={onLogout ?? (() => { void signOut().catch(() => setLogoutError(true)) })}
              className="p-2 hover:bg-gray-100 rounded text-gray-600"
              title="Logout"
            >
              <LogOut size={20} />
            </button>
          </div>
          {logoutError && <p role="alert">Sign out failed. Please try again.</p>}
        </PortalHeader>

        {/* Page content */}
        <main className="flex-1 p-3 sm:p-6">{canViewSupport && user && <StaffEvents staff={user.id}/>} {children}</main>
        <PortalFooter />
      </div>

      {/* Mobile menu */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-black bg-opacity-50">
          <aside className="w-64 h-full overflow-y-auto bg-[#07143D] text-white">
            <button autoFocus aria-label="Close navigation" onClick={()=>setMobileMenuOpen(false)} className="m-3 rounded p-2"><X/></button>
            <nav className="p-4 space-y-2">
              {links(true)}
            </nav>
          </aside>
        </div>
      )}
    </div>
  )
}
