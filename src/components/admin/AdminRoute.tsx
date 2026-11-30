import React from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { AdminAuthProvider } from '@/contexts/AdminAuthContext'
import { ROUTES } from '@/constants/routes'

/**
 * Route gate for /admin. AuthContext verifies the signed-in user's row in public.admin_roles
 * (existing table; RLS permits the signed-in staff member to read only their own row). If no role exists, access is denied.
 * This is UX only — real protection must remain server-side (RLS).
 */
export const AdminRoute: React.FC<React.PropsWithChildren> = ({ children }) => {
  const { user, loading, adminRole: role, adminRoleUnavailable } = useAuth()
  if (loading) return <main role="status" className="flex min-h-screen items-center justify-center">Checking staff access…</main>
  if (!user) return <Navigate to={ROUTES.LOGIN} replace />
  if (!role) return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-5 text-center text-[#101533]">
      <h1 className="text-2xl font-semibold">Staff access required</h1>
      <p className="max-w-md text-sm text-slate-600">{adminRoleUnavailable ? 'We could not verify your staff access. Refresh to retry.' : 'Your account does not have an administrative role.'}</p>
      <Link to={ROUTES.DASHBOARD} className="rounded-full bg-[#0504AA] px-5 py-2.5 text-sm font-semibold text-white">Go to member dashboard</Link>
    </main>
  )
  return <AdminAuthProvider role={role}>{children}</AdminAuthProvider>
}
