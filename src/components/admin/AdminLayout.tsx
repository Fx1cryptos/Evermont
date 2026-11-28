import useSWR from 'swr'
import { supportRequest } from '@/services/adminSupportRequest'
import { LOGO_PATH } from '@/config/site'
import React from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useAdminAuth } from '@/contexts/AdminAuthContext'
import { Bell, LogOut, Menu, X } from 'lucide-react'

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
  const {data: counts, error: countError} = useSWR(
    canViewSupport && user ? ['admin-support-unread',user.id] : null,
    () => supportRequest<{unread:number; waiting:number}>('/api/support?summary=unread'),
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
    { label: 'Dashboard', path: '/admin', icon: '📊' },
    { label: 'Members', path: '/admin/members', icon: '👥' },
    { label: 'Accounts', path: '/admin/accounts', icon: '💰' },
    { label: 'Transactions', path: '/admin/transactions', icon: '📝' },
    { label: 'Automation', path: '/admin/automation', icon: '⚙️' },
    { label: 'Support', path: '/admin/support', icon: '🎧' },
    { label: 'Audit Logs', path: '/admin/audit-logs', icon: '📋' },
    { label: 'Security', path: '/admin/security', icon: '🔒' },
    { label: 'Settings', path: '/admin/settings', icon: '⚙️' },
  ]

  return (
    <div className="flex h-screen bg-evermont-light">
      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'w-64' : 'w-20'
        } bg-[#07142D] text-white transition-all duration-300 flex flex-col hidden md:flex`}
      >
        <div className="p-4 border-b border-blue-700">
          <div className="flex items-center gap-3">
            <img src={LOGO_PATH} alt="EVERMONT Credit Union" className="size-10 rounded-lg" />
            {sidebarOpen && <span className="font-bold">EVERMONT · Staff</span>}
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-4">
          {adminMenuItems.map((item) => (
            <a
              key={item.path}
              href={item.path}
              className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-blue-700 transition-colors mb-2"
            >
              <span className="text-xl">{item.icon}</span>
              {sidebarOpen && <span className="text-sm">{item.label}</span>}
            </a>
          ))}
        </nav>

        <div className="p-4 border-t border-blue-700">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="w-full flex items-center justify-center px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            {sidebarOpen ? '←' : '→'}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-white border-b border-evermont-border px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 hover:bg-gray-100 rounded"
            >
              {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
            <h1 className="text-2xl font-bold text-evermont-blue">Operations</h1>
          </div>

          <div className="flex items-center gap-4">
            {canViewSupport && <a href="/admin/support" className="relative flex items-center gap-2 p-2 rounded hover:bg-gray-100"
              aria-label={unread == null ? 'Support inbox, unread count unavailable' : `Support inbox, ${unread} unread messages, ${waiting ?? 0} handoffs awaiting staff`}>
              {Boolean(waiting) && <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">{waiting} waiting</span>}
              <Bell size={20} className="text-gray-600" />
              {unread != null && unread > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-red-700 px-1.5 text-xs font-bold text-white">{unread}</span>}
            </a>}

            <div className="flex items-center gap-3 pl-4 border-l border-evermont-border">
              <div className="text-right">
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
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>

      {/* Mobile menu */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-black bg-opacity-50">
          <aside className="w-64 h-full bg-evermont-blue text-white">
            <nav className="p-4 space-y-2">
              {adminMenuItems.map((item) => (
                <a
                  key={item.path}
                  href={item.path}
                  className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-blue-700"
                >
                  <span className="text-xl">{item.icon}</span>
                  <span>{item.label}</span>
                </a>
              ))}
            </nav>
          </aside>
        </div>
      )}
    </div>
  )
}
