import { AccessFrame } from '@/components/site/PortalFrame'
import { Link } from 'react-router-dom'
import { useAdminAuth } from '@/contexts/AdminAuthContext'
import { adminAuthService } from '@/services/adminAuthService'
import { AdminLayout } from '@/components/admin/AdminLayout'
import React from 'react'
import { BrowserRouter, useLocation, Navigate, Route, Routes } from 'react-router-dom'
import { invalidateRouteAttempts } from '@/lib/authAttempt'
import { useAuth } from '@/contexts/AuthContext'
import { BalanceManagementPage } from '@/pages/admin/BalanceManagementPage'
import { OperationsReport, type Report } from '@/pages/admin/OperationsReport'
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage'
import { MemberDetailPage } from '@/pages/admin/MemberDetailPage'
import { AccountHistoryPage } from '@/pages/admin/AccountHistoryPage'
import { AccountOpeningPage } from '@/pages/admin/AccountOpeningPage'
import { CreditsPage } from '@/pages/member/CreditsPage'
import { ManagedRoleForm } from '@/components/admin/ManagedRoleForm'
import { AITrainingPage } from '@/pages/admin/AITrainingPage'
import { NotificationQueuePage } from '@/pages/admin/NotificationQueuePage'
import { AdminAutomationPage } from '@/pages/admin/AdminAutomationPage'
import { AdminSupportPage } from '@/pages/admin/AdminSupportPage'
import { Login } from '@/pages/auth/Login'
import { Register } from '@/pages/auth/Register'
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage'
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage'
import { EmailConfirmedPage } from '@/pages/auth/EmailConfirmedPage'
import { DigitalAssets } from '@/pages/DigitalAssets'
import { MemberDashboardPage } from '@/pages/MemberDashboardPage'
import { HomePage } from '@/pages/HomePage'
import { TransactionsPage } from '@/pages/TransactionsPage'
import { FinancialInsightsPage } from '@/pages/FinancialInsightsPage'
import { ProfilePage } from '@/pages/ProfilePage'
import { StatementsPage } from '@/pages/StatementsPage'
import { AccountsPage } from '@/pages/AccountsPage'
import { BeneficiariesPage } from '@/pages/member/MemberBeneficiariesPage'
import { ActivationPage } from '@/pages/ActivationPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { SupportPage } from '@/pages/SupportPage'
import { SupportThreadPage } from '@/pages/SupportThreadPage'
import { ServicePage } from '@/pages/ServicePage'
import { MemberBankingServicePage } from '@/pages/member/MemberBankingServicePage'
import { IntegrationEntryPage } from '@/pages/member/IntegrationEntryPage'
import { AlertsPage } from '@/pages/member/AlertsPage'
import { ContentPage } from '@/pages/public/ContentPage'
import { NotFoundPage } from '@/pages/public/NotFoundPage'
import { PAGES } from '@/pages/public/content'
import { AdminRoute } from '@/components/admin/AdminRoute'
import { NoIndex } from '@/components/Seo'
import { SWRConfig } from 'swr'
import { ROUTES } from '@/constants/routes'

const privateCache = { provider: () => new Map() }

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth()
  if (loading) return <AccessFrame><p role="status">Loading member portal…</p></AccessFrame>
  return user ? <SWRConfig key={user.id} value={privateCache}>{children}</SWRConfig> : <Navigate to={ROUTES.LOGIN} replace />
}

/** Private screens: protected + noindex. */
const Private: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const { user } = useAuth()
  return <><NoIndex title={title} /><ProtectedRoute key={user?.id}>{children}</ProtectedRoute></>
}
const Auth: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => <><NoIndex title={title} />{children}</>
const Admin: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const { user } = useAuth()
  return <><NoIndex title={title} /><AdminRoute key={user?.id}><SWRConfig value={privateCache}>{children}</SWRConfig></AdminRoute></>
}

function MemberDashboardEntry() {
  const { user, adminRole, adminRoleUnavailable } = useAuth()
  if (adminRole === 'SUPER_ADMIN' || adminRole === 'ADMIN') return <Navigate to={ROUTES.ADMIN_DASHBOARD} replace />
  if (adminRoleUnavailable) return <main className="p-8" role="alert">We could not verify your portal access. <button className="underline" type="button" onClick={() => window.location.reload()}>Retry</button></main>
  return <MemberDashboardPage key={user?.id} />
}

function AdminSection({section}:{section:string}) {
  const { role } = useAdminAuth()
  if (section==='roles' || section==='security') return <AdminLayout><h1 className="text-2xl font-bold">{section==='roles'?'Admin Roles & Permissions':'Security Settings'}</h1><p className="mt-3">Current staff role: {role || 'Unavailable'}</p>
    {section==='roles' && role && adminAuthService.permissions(role).length===0 && <p>Only personal staff settings and role information are available.</p>}
    {section==='roles' && role && <ul>{adminAuthService.permissions(role).map(p=><li key={p}>{p==='*'?'Full authorized administrative access':p}</li>)}</ul>}
    {section==='roles' && role==='SUPER_ADMIN' && <ManagedRoleForm/>}
    {section==='security' && <Link className="underline" to="/settings">Open your profile and sign-in settings</Link>}</AdminLayout>
  const reports:Record<string,Report> = {members:'members',accounts:'accounts',register:'register',transactions:'transactions','audit-logs':'audit',requests:'requests'}
  if (role==='SUPER_ADMIN' && reports[section]) return <OperationsReport view={reports[section]} />

  if (section==='settings') return <AdminLayout><section className="private-surface p-6">
    <p className="private-overline">Administration</p><h1 className="private-heading">Staff settings</h1>
    <ul className="mt-4 space-y-3 text-[#0504AA] underline">
      <li><Link to="/admin/roles">Your role and permissions</Link></li>
      <li><Link to="/admin/security">Sign-in and profile settings</Link></li>
      {(role==='SUPER_ADMIN' || role==='ADMIN') && <li><Link to="/admin/automation">Check integration and worker health</Link></li>}
    </ul></section></AdminLayout>
  return <AdminLayout><p role="alert">Your staff role does not have access to this report.</p></AdminLayout>
}

const ADMIN_SECTIONS = ['members', 'accounts', 'transactions', 'audit-logs', 'roles', 'security', 'register', 'requests', 'settings']

/** Router-agnostic route table, shared by the browser app and the build-time prerenderer. */
export const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/" element={<HomePage />} />
    {Object.keys(PAGES).map(path => <Route key={path} path={path} element={<ContentPage />} />)}
    <Route path="/services/ach" element={<Private title="ACH Transfer"><MemberBankingServicePage service="ach" /></Private>} />
    <Route path="/services/mobile-deposit" element={<Private title="Mobile Deposit"><MemberBankingServicePage service="mobile" /></Private>} />
    <Route path="/services/check-deposit" element={<Private title="Check Deposit"><MemberBankingServicePage service="check" /></Private>} />
    <Route path="/services/wire" element={<Private title="Wire Transfer"><MemberBankingServicePage service="wire" /></Private>} />
    <Route path="/services/transfer" element={<Private title="Transfer"><IntegrationEntryPage title="Transfer" path="/services/transfer" /></Private>} />
    <Route path="/services/bill-pay" element={<Private title="Bill Pay"><IntegrationEntryPage title="Bill Pay" path="/services/bill-pay" /></Private>} />
    <Route path="/services/virtual-card" element={<Private title="Virtual Card"><IntegrationEntryPage title="Virtual Card" path="/services/virtual-card" /></Private>} />
    <Route path="/services/digital-assets-trade" element={<Private title="Digital Assets"><IntegrationEntryPage title="Buy & Sell Digital Assets" path="/services/digital-assets-trade" /></Private>} />
    <Route path="/statements" element={<Private title="Statements"><StatementsPage /></Private>} />
    <Route path="/alerts" element={<Private title="Alerts"><AlertsPage /></Private>} />
    <Route path="/services/:service" element={<ServicePage />} />

    <Route path="/sign-in" element={<Navigate to={ROUTES.LOGIN} replace />} />
    <Route path="/signup" element={<Navigate to={ROUTES.REGISTER} replace />} />
    <Route path={ROUTES.LOGIN} element={<Auth title="Member Sign In"><Login /></Auth>} />
    <Route path={ROUTES.REGISTER} element={<Auth title="Open an Account"><Register /></Auth>} />
    <Route path={ROUTES.FORGOT_PASSWORD} element={<Auth title="Forgot Password"><ForgotPasswordPage /></Auth>} />
    <Route path={ROUTES.RESET_PASSWORD} element={<Auth title="Reset Password"><ResetPasswordPage /></Auth>} />
    <Route path="/auth/callback" element={<Auth title="Member authentication"><EmailConfirmedPage /></Auth>} />

    <Route path="/digital-assets/:section?" element={<Private title="Digital Assets"><DigitalAssets /></Private>} />
    <Route path={ROUTES.DASHBOARD} element={<Private title="Dashboard"><MemberDashboardEntry /></Private>} />
    <Route path={ROUTES.ACCOUNTS} element={<Private title="My Accounts"><AccountsPage /></Private>} />
 <Route path={ROUTES.BENEFICIARIES} element={<Private title="Beneficiaries"><BeneficiariesPage /></Private>} />
    <Route path={ROUTES.ACTIVATION} element={<Private title="Activation"><ActivationPage /></Private>} />
    <Route path={ROUTES.SETTINGS} element={<Private title="Settings"><SettingsPage /></Private>} />
    <Route path={ROUTES.TRANSACTIONS} element={<Private title="Transactions"><TransactionsPage /></Private>} />
    <Route path={ROUTES.INSIGHTS} element={<Private title="Insights"><FinancialInsightsPage /></Private>} />
    <Route path={ROUTES.PROFILE} element={<Private title="Profile"><ProfilePage /></Private>} />
    <Route path={`${ROUTES.SUPPORT}/:id`} element={<Private title="Support"><SupportThreadPage /></Private>} />
    <Route path={ROUTES.SUPPORT} element={<Private title="Help & Support"><SupportPage /></Private>} />

    <Route path="/accounts/credits" element={<Private title="Evermont Credits"><CreditsPage /></Private>} />
    {import.meta.env.VITE_REVIEW_BALANCE_WORKSPACE === 'true' && <Route path="/admin/account-opening" element={<Admin title="Account opening"><AccountOpeningPage /></Admin>} />}
    <Route path="/admin" element={<Navigate to={ROUTES.ADMIN_DASHBOARD} replace />} />
    {import.meta.env.VITE_REVIEW_BALANCE_WORKSPACE === 'true' && <Route path="/admin/accounts/open" element={<Navigate to="/admin/account-opening" replace />} />}
    <Route path={ROUTES.ADMIN_DASHBOARD} element={<Admin title="Admin Dashboard"><AdminDashboardPage /></Admin>} />
    <Route path="/admin/members/:id" element={<Admin title="Member Detail"><MemberDetailPage /></Admin>} />
    {['balance-management','funding-reconciliation'].map(path => <Route key={path} path={'/admin/'+path} element={<Admin title="Account management">{import.meta.env.VITE_REVIEW_BALANCE_WORKSPACE === 'true' ? <BalanceManagementPage /> : <AdminLayout><h1 className="text-xl font-bold">Funding reconciliation unavailable</h1><p>This workflow requires an approved settlement integration.</p><Link className="underline" to="/admin/accounts">View institution accounts</Link></AdminLayout>}</Admin>} />)}
    <Route path="/admin/accounts/:id" element={<Admin title="Account History"><AccountHistoryPage /></Admin>} />
    <Route path="/admin/support/:id" element={<Admin title="Support"><AdminSupportPage /></Admin>} />
    <Route path="/admin/ai-training" element={<Admin title="AI training center"><AITrainingPage /></Admin>} />
    <Route path="/admin/notification-queue" element={<Admin title="Notification queue"><NotificationQueuePage /></Admin>} />
    <Route path="/admin/automation" element={<Admin title="Automation"><AdminAutomationPage /></Admin>} />
    <Route path="/admin/support" element={<Admin title="Support"><AdminSupportPage /></Admin>} />
    {ADMIN_SECTIONS.map(s => <Route key={s} path={`/admin/${s}`} element={<Admin title="Admin"><AdminSection section={s} /></Admin>} />)}

    <Route path="*" element={<NotFoundPage />} />
  </Routes>
)

function AuthNavigationBoundary() {
  const { key } = useLocation()
  const previous = React.useRef(key)
  React.useLayoutEffect(() => {
    if (previous.current !== key) invalidateRouteAttempts()
    previous.current = key
    window.addEventListener('pagehide', invalidateRouteAttempts)
    return () => window.removeEventListener('pagehide', invalidateRouteAttempts)
  }, [key])
  return null
}

export const App: React.FC = () => (
  <BrowserRouter>
    <AuthNavigationBoundary />
    <AppRoutes />
  </BrowserRouter>
)
