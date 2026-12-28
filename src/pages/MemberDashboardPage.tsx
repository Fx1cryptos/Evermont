import useSWR from 'swr'
import {pendingFundingService} from '@/services/pendingFundingService'
import { recordedBalances } from '@/utils/accountSummary'
import { activityDate, activityDescription, activityMoney } from '@/utils/activityPresentation'
import React, { useEffect, useMemo, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Bell, Building2, CreditCard, Eye, EyeOff, ShieldCheck, FileText, Headphones, Landmark, Receipt, Send, Smartphone, UserRound, WalletCards } from 'lucide-react'
import { Link } from 'react-router-dom'
import { DashboardSkeleton } from '@/components/member/MemberDesk'
import { PortalShell } from '@/components/member/PortalShell'
import { WinterWelcome } from '@/components/member/WinterWelcome'
import { SupportMessagePanel } from '@/components/member/SupportMessagePanel'
import { useAuth } from '@/contexts/AuthContext'
import { ROUTES } from '@/constants/routes'
import { GATED_FEATURES, maskAccount } from '@/lib/bankingServices'
import { accountService } from '@/services/accountService'
import { profileService } from '@/services/profileService'
import { transactionService, type LedgerActivity } from '@/services/transactionService'
import { useActivationGate, type GateResult } from '@/hooks/useActivationGate'
import type { Account, Profile } from '@/types'

const formatActivityDate = (value: string | null) => value ? activityDate(value) : 'Date not returned'

const Panel: React.FC<{ title: string; action?: React.ReactNode; children: React.ReactNode }> = ({ title, action, children }) => (
  <section className="private-surface overflow-hidden">
    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
      <h2 className="text-sm font-semibold text-[#07142D]">{title}</h2>
      {action}
    </div>
    {children}
  </section>
)

const ActivityList: React.FC<{ rows: LedgerActivity[]; empty: string; format: (value: string, account: string) => string }> = ({ rows, empty, format }) => (
  rows.length ? <ul className="divide-y divide-slate-100">{rows.map(row => {
    const credit = row.direction === 'credit'
    return (
      <li key={row.id} className="grid gap-3 px-4 py-3.5 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,40%)] sm:items-center">
        <span className={`flex size-9 items-center justify-center rounded-full ${credit ? 'bg-emerald-50 text-emerald-700' : row.direction === 'debit' ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'}`} aria-label={row.direction}>{row.direction === 'unknown' ? '—' : credit ? <ArrowUpRight className="size-4" aria-hidden="true" /> : <ArrowDownLeft className="size-4" aria-hidden="true" />}</span>
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="truncate text-sm font-semibold text-[#07142D]">{activityDescription(row)}</p></div><p className="mt-1 text-xs text-slate-500">{activityDate(row.createdAt)} · <span className="capitalize">{row.entryType || row.category || row.direction}</span>{row.referenceId ? ` · ${row.referenceId}` : ''}</p></div>
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 sm:flex-col sm:items-end sm:text-right"><p className={`text-sm font-semibold tabular-nums ${credit ? 'text-emerald-700' : 'text-rose-800'}`}>{row.displayAmount && (credit ? '+' : row.direction === 'debit' ? '−' : '')}{format(row.displayAmount,row.accountId)}</p>{row.balanceAfter != null && <small>Balance {format(row.balanceAfter,row.accountId)}</small>}<span className={`rounded-full px-2 py-1 text-[11px] font-semibold capitalize ${row.status === 'completed' || row.status === 'posted' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{row.status || 'Status not returned'}</span></div>
      </li>
    )
  })}</ul> : (
    <div className="px-4 py-10 text-center">
      <Receipt className="mx-auto size-6 text-[#C9A227]" aria-hidden="true" />
      <p className="mt-3 text-sm font-semibold text-[#0504AA]">No recorded activity yet</p>
      <p className="mt-1 text-sm text-slate-500">{empty}</p>
    </div>
  )
)

const FEATURE_ICONS: Record<string, React.FC<{ className?: string }>> = {
  transfer: Send,
  ach: Building2,
  'bill-pay': Receipt,
  mobile: Smartphone,
  check: FileText,
  wire: Landmark,
  'virtual-card': CreditCard,
  'digital-assets': WalletCards,
  statements: FileText,
  alerts: Bell,
  support: Headphones,
  profile: UserRound,
}

export const MemberDashboardPage: React.FC = () => {
  const { user, loading: authLoading } = useAuth()
  const [profileFailed,setProfileFailed] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [accounts, setAccounts] = useState<Account[]>([])
  const [rows, setRows] = useState<LedgerActivity[]>([])
  const [loading, setLoading] = useState(true)
  const [historyAttempt,retryHistory] = useState(0)
  const [activityError,setActivityError] = useState(false)
  const [error, setError] = useState('')
  const pendingFunding = useSWR(user ? ['member-pending-funding', user.id, historyAttempt] : null, () => pendingFundingService.getMemberSummary())
  const pendingAccountTotals = useMemo(() => {
    const unique = [...new Map((pendingFunding.data ?? []).map(row => [row.account_id, row])).values()]
    const group = (key:'available_balance'|'pending_balance'|'total_display_balance') =>
      new Map(recordedBalances(unique.map(row=>({currency:row.currency,balance:row[key]})))
        .map(({currency,balance})=>[currency,balance]))
    const available = group('available_balance')
    const pending = group('pending_balance')
    const total = group('total_display_balance')
    return [...available].map(([currency,balance])=>[currency,{
      available:balance,pending:pending.get(currency),total:total.get(currency),
    }] as const)
  }, [pendingFunding.data])
  const pendingIntents = (pendingFunding.data ?? []).filter(row => row.intent_id)
  const balances = useMemo(() => recordedBalances(accounts), [accounts])
  const { check: checkActivation } = useActivationGate(user?.id)
  const [membership, setMembership] = useState<GateResult | null>(null)
  const [verificationError, setVerificationError] = useState('')
  const [attempt, retry] = useState(0)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    if (!user) return
    let active = true
    setActivityError(false); setError(''); setLoading(true)
    void Promise.all([
      profileService.getProfile(user.id).catch(() => null).then(result => {
        if (!active) return
        const owned = result?.id === user.id ? result : null
        setProfile(owned)
        setProfileFailed(!owned)
      }),
      accountService.getAccounts(user.id).then(a=>{if(active) setAccounts(a)}).catch(()=>{if(active){setAccounts([]);setError('We could not load your accounts.')}}),
      transactionService.getTransactions(user.id,{limit:8}).then(rows=>{if(active) setRows(rows)}).catch(()=>{if(active){setRows([]);setActivityError(true)}})
    ]).finally(()=>{if(active) setLoading(false)})
    return () => { active = false }
  }, [user,historyAttempt])

  useEffect(() => {
    let mounted = true
    setMembership(null); setVerificationError('')
    if (user) void checkActivation().then(result => { if (mounted) setMembership(result) })
      .catch(e => { if (mounted) setVerificationError(e instanceof Error ? e.message : 'Please retry verification.') })
    return () => { mounted = false }
  }, [user, attempt, checkActivation])

  const recent = rows.filter(row=>!row.isSample).slice(0, 8)
  const shown = (value: unknown, currency: string) => hidden ? '••••••' : activityMoney(value, currency)
  const posted = recent.filter(row => !row.isSample && row.source === 'ledger_entries' && ['completed', 'posted'].includes(row.status))

  if (authLoading || (user && loading)) return <DashboardSkeleton />
  if (!user) return <main className="p-8"><Link to={ROUTES.LOGIN}>Sign in</Link></main>

  const firstName = profile?.firstName || user.firstName || 'Member'

  return <PortalShell title={`Hello, ${firstName}`} eyebrow="Account overview">
    <div className="space-y-5">
      {profileFailed && <p role="alert">Profile details are unavailable. <button className="underline" onClick={()=>retryHistory(n=>n+1)}>Retry profile</button></p>}
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error} <button type="button" className="font-semibold underline" onClick={() => retryHistory(n => n + 1)}>Retry accounts</button></p>}

      <section className="private-hero member-overview p-5 sm:p-9">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-[.16em] text-[#C9A227]">EVERMONT · Private wealth</p>
          <button type="button" onClick={() => setHidden((value) => !value)} aria-pressed={hidden} className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold">{hidden ? <Eye className="size-4" aria-hidden="true" /> : <EyeOff className="size-4" aria-hidden="true" />}{hidden ? 'Show' : 'Hide'}</button>
        </div>
        <h2 className="mt-5 font-serif text-3xl sm:text-4xl">Private wealth overview</h2>
        <p className="mt-2 text-sm text-blue-100">Recorded account balances</p>
        {error ? <p className="mt-3 text-sm text-blue-100">Balances unavailable. Retry accounts above.</p> : balances.length ? balances.map(({currency,balance}) => <p key={currency} className="mt-3 break-words text-3xl font-semibold tabular-nums tracking-tight sm:text-5xl">{shown(balance, currency)} <small className="text-sm font-medium">{currency}</small></p>) : <p className="mt-3 text-sm text-blue-100">No accounts are on file for this member.</p>}
        <p className="mt-3 max-w-xl text-sm leading-6 text-blue-100">{accounts.length ? `Across ${accounts.length} member account${accounts.length === 1 ? '' : 's'}` : 'Your linked accounts and their balances will appear here.'}</p>
        <div className="relative z-10 mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-white/20 pt-4 text-sm">
          <Link to="/alerts" className="inline-flex items-center gap-2 underline-offset-4 hover:underline"><Bell size={15} /> Notifications</Link>
          <Link to={ROUTES.SETTINGS} className="inline-flex items-center gap-2 underline-offset-4 hover:underline"><ShieldCheck size={15} /> Security settings</Link>
        </div>
      </section>

      <nav aria-label="Quick actions" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['View accounts', ROUTES.ACCOUNTS],
          ['Transfer services', '/services/transfer'],
          ['Transaction history', ROUTES.TRANSACTIONS],
          ['Contact support', ROUTES.SUPPORT],
        ].map(([label,to]) => <Link key={to} to={to} className="flex min-h-12 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 text-sm font-semibold text-[#0504AA] focus-visible:ring-2 focus-visible:ring-[#C9A227]">
          {label}<ArrowUpRight aria-hidden="true" size={16}/>
        </Link>)}
      </nav>

      <section className="private-surface p-5" aria-labelledby="account-summary-title"><p className="private-overline">Portfolio details</p>
        <h2 id="account-summary-title" className="private-heading">Accounts</h2>
        {accounts.length ? <ul className="mt-3 grid gap-3 sm:grid-cols-2">{accounts.map(account => (
          <li key={account.id} className="account-tile min-w-0 rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-sm font-semibold capitalize text-[#0504AA]"><Landmark aria-hidden="true" className="mr-2 inline size-4"/>{account.accountType}</p>
            <p className="mt-1 text-xs text-slate-500">{account.accountNumber ? maskAccount(account.accountNumber) : 'Account number not returned'} · <span className="capitalize">{account.status || 'Status not returned'}</span></p>
            <p className="mt-3 text-xl font-semibold tabular-nums text-[#07142D]">{shown(account.balance, account.currency)}</p><p className="mt-2 text-xs text-slate-500">{account.currency} · Recorded account balance{account.createdAt ? ' · Opened ' + new Date(account.createdAt).toLocaleDateString() : ''}{account.updatedAt ? ' · Updated ' + formatActivityDate(account.updatedAt) : ''}</p>
            <Link to={ROUTES.TRANSACTIONS + '?account=' + encodeURIComponent(account.id)}
              className="mt-3 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#0504AA] hover:underline">
              View activity <span className="sr-only">{account.accountType} {maskAccount(account.accountNumber)}</span>
              <ArrowUpRight aria-hidden="true" size={16}/>
            </Link>
          </li>
        ))}</ul> : <p className="mt-3 rounded-2xl border border-slate-200 bg-white px-4 py-6 text-sm text-slate-500">{error ? 'Account details could not be loaded.' : 'No account details were returned.'}</p>}
      </section>

      <SupportMessagePanel />
      <WinterWelcome />

      <nav aria-labelledby="services-title">
        <h2 id="services-title" className="private-heading">Banking services</h2>
        <p className="mb-3 text-sm text-slate-600">Open a request or check service availability.</p>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[...GATED_FEATURES.filter(item=>item.key!=='digital-assets'),
            {key:'profile',title:'Beneficiaries',path:ROUTES.BENEFICIARIES},
          ].map(({key,title,path}) => {
            const Icon = FEATURE_ICONS[key] || Landmark
            return <li key={key} className="min-w-0"><Link to={path} className="private-surface flex h-full min-h-12 items-center gap-2 px-3 py-2 text-sm font-semibold text-[#0504AA] hover:border-[#0504AA] focus-visible:ring-2 focus-visible:ring-[#0504AA]">
              <Icon className="size-4 shrink-0" aria-hidden="true"/><span className="min-w-0 break-words">{title}</span>
            </Link></li>
          })}
        </ul>
      </nav>

        <Panel title="Recent activity" action={<Link to={ROUTES.TRANSACTIONS} className="text-sm font-semibold text-[#0504AA]">View All Transactions</Link>}>
          {activityError ? <p className="px-4 py-6 text-sm text-slate-500">We couldn’t load your activity. <button className="font-semibold underline" onClick={()=>retryHistory(n=>n+1)}>Retry history</button></p> : <ActivityList format={(value,id) => hidden ? '••••••' : activityMoney(value,accounts.find(a=>a.id===id)?.currency)} rows={recent} empty="Posted ledger entries and transactions will appear here." />}
        </Panel>

      {pendingFunding.error && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Pending funding status is temporarily unavailable.  <button type="button" className="underline" onClick={()=>void pendingFunding.mutate()}>Retry funding</button></p>}
      {pendingFunding.isLoading && <p role="status">Checking pending funding…</p>}
      {!pendingFunding.error && pendingFunding.data && <section className="private-surface space-y-3 p-5">
        <div><p className="private-overline">Balance breakdown</p><h2 className="private-heading">Available and pending funds</h2><p className="text-sm text-slate-600">Pending amounts are informational only and are not available to withdraw, transfer, or use toward activation fees.</p></div>
        {!pendingAccountTotals.length && <p className="text-sm text-slate-600">No funding breakdown was returned for your accounts.</p>}
        {pendingAccountTotals.map(([currency, totals])=><div key={currency} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-3">
          <div><p className="text-xs text-slate-500">Recorded balance</p><p className="font-semibold tabular-nums">{hidden ? "••••••" : activityMoney(totals.available,currency)}</p></div>
          <div><p className="text-xs text-slate-500">Pending · not spendable</p><p className="font-semibold tabular-nums">{hidden ? "••••••" : activityMoney(totals.pending,currency)}</p></div>
          <div><p className="text-xs text-slate-500">Total displayed · includes pending</p><p className="font-semibold tabular-nums">{hidden ? "••••••" : activityMoney(totals.total,currency)}</p></div>
        </div>)}
        {pendingIntents.length>0 && <div><h3 className="font-semibold text-[#07142D]">Pending funding history</h3><ul className="divide-y divide-slate-100">{pendingIntents.map(row=><li key={row.intent_id} className="flex flex-wrap items-center justify-between gap-2 py-3">
          <div><p className="text-sm font-semibold">{row.intent_reason || "Pending funding"}</p><p className="text-xs text-slate-500">{maskAccount(row.account_number)} · {row.intent_created_at ? activityDate(row.intent_created_at) : "Date unavailable"}</p></div>
          <div className="text-right"><p className="font-semibold tabular-nums">{hidden ? "••••••" : activityMoney(String(row.intent_amount ?? ''),row.currency)}</p><span className="rounded-full bg-amber-100 px-2 py-1 text-[11px] font-semibold uppercase text-amber-900">PENDING</span></div>
        </li>)}</ul></div>}
      </section>}
      <nav aria-label="More member services" className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-[#0504AA] underline">
        <Link to="/accounts?type=savings">Savings</Link>
        <Link to="/accounts/credits">Evermont Credits</Link>
        <Link to="/statements">Statements</Link>
        <Link to="/support?chat=1">Message support</Link>
        <Link to="/support?chat=ai">Ask EVERMONT AI</Link>
      </nav>

      <div className="grid gap-5 lg:grid-cols-2">
      <section className="rounded-2xl border-l-4 border-[#C9A227] bg-white px-6 py-5"><p className="private-overline">Member relations</p><h2 className="mt-1 font-serif text-2xl">Your membership at EVERMONT</h2><Link to="/membership" className="mt-2 inline-block text-sm font-semibold text-[#0504AA] underline">Membership information and inquiries</Link></section>

      <section aria-live="polite" className="private-surface flex flex-col items-start justify-between gap-4 p-6">
        <div><p className="private-overline">Membership</p><h2 className="mt-1 font-semibold">{membership?.label || (verificationError ? 'Unable to verify activation' : 'Checking activation…')}</h2><p className="text-sm text-slate-600">{membership?.detail || verificationError}</p></div>
        {verificationError ? <button className="font-semibold text-[#0504AA]" onClick={() => retry(n => n + 1)}>Retry verification</button> : <Link className="font-semibold text-[#0504AA]" to={ROUTES.ACTIVATION}>Activation details →</Link>}
      </section>
      </div>

        {!hidden && !activityError && posted.length > 0 && <figure className="private-surface p-5"><figcaption className="private-heading">Posted activity mix</figcaption>
          <p className="mb-4 text-sm text-slate-600">Counts of posted ledger entries among your latest {recent.length} records.</p>
          {(['credit', 'debit', 'unknown'] as const).map(direction => {
            const count = posted.filter(row => row.direction === direction).length
            return count > 0 && <div key={direction} className="mb-2 grid grid-cols-[6rem_minmax(0,1fr)_2rem] items-center gap-3 text-sm">
              <span>{direction === 'unknown' ? 'Unclassified' : direction === 'credit' ? 'Credits' : 'Debits'}</span>
              <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-[#0504AA]" style={{width: (100 * count / posted.length) + '%'}}/></span><strong>{count}</strong></div>
          })}
        </figure>}


      <section className="private-surface border-l-4 border-[#C9A227] p-5"><p className="private-overline">Member learning</p><h2 className="private-heading">Digital assets workspace</h2><p className="my-2 text-slate-600">Follow public market prices and keep a watchlist. Market quotes are separate from your account balances.</p><Link className="font-semibold text-[#0504AA] underline" to="/digital-assets/overview">Explore digital assets</Link></section>



    </div>
  </PortalShell>
}

export default MemberDashboardPage
