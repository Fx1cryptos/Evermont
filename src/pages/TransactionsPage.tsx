import { TransactionHistoryRow } from '@/components/member/TransactionHistoryRow'
import { activityDescription } from '@/utils/activityPresentation'
import { useSearchParams } from 'react-router-dom'
import React, { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { PortalShell } from '@/components/member/PortalShell'
import { useAuth } from '@/contexts/AuthContext'
import { accountService } from '@/services/accountService'
import { LedgerActivity, transactionService } from '@/services/transactionService'
import { pendingFundingService, type MemberPendingFundingRow } from '@/services/pendingFundingService'
import { maskAccount } from '@/lib/bankingServices'
import type { Account } from '@/types'

type ActivityType = 'all' | 'deposits' | 'withdrawals'
const PAGE_SIZE = 10

export const TransactionsPage: React.FC = () => {
  const { user } = useAuth()
  const [rows, setRows] = useState<LedgerActivity[]>([])\n  const [pendingRows, setPendingRows] = useState<MemberPendingFundingRow[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [params] = useSearchParams()
  const [accountFilter,setAccountFilter] = useState(params.get('account') || 'all')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [activityType, setActivityType] = useState<ActivityType>('all')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [page, setPage] = useState(0)
  const [openId, setOpenId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [attempt,retry] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user) return
    let active = true
    void (async () => {
      setLoading(true)
      setError('')
      try {
        const [owned, recorded] = await Promise.all([
          accountService.getAccounts(user.id).catch(() => [] as Account[]),
          transactionService.getTransactions(user.id),
        ])
        if (!active) return
        setAccounts(owned)
        setRows(recorded)\n        void pendingFundingService.getMemberSummary().then(data => { if (active) setPendingRows(data.filter(row => row.intent_id)) }).catch(() => { if (active) setPendingRows([]) })
      } catch {
        if (active) {
          setRows([])
          setError('We could not load your transactions. Please try again.')
        }
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [user,attempt])

  useEffect(() => {
    setPage(0)
    setOpenId(null)
  }, [query, status, activityType, startDate, endDate, accountFilter])

  const filtered = useMemo(() => rows.filter(row => {
    const matchesStatus = status === 'all' || row.status === status
    const haystack = `${activityDescription(row)} ${row.category} ${row.entryType} ${row.referenceId}`.toLowerCase()
    const matchesQuery = haystack.includes(query.trim().toLowerCase())
    const created = row.createdAt ? new Date(row.createdAt).getTime() : 0
    const matchesStart = !startDate || created >= new Date(`${startDate}T00:00:00`).getTime()
    const matchesEnd = !endDate || created <= new Date(`${endDate}T23:59:59.999`).getTime()
    const matchesType = activityType === 'all' || (activityType === 'deposits' ? row.direction === 'credit' : row.direction === 'debit')
    return (accountFilter === "all" || row.accountId === accountFilter) && matchesStatus && matchesQuery && matchesType && matchesStart && matchesEnd
  }), [rows, query, status, activityType, startDate, endDate, accountFilter])


  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const visible = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)
  const filtersActive = accountFilter !== 'all' || Boolean(query.trim()) || status !== 'all' || activityType !== 'all' || Boolean(startDate || endDate)
  const emptyMessage = !rows.length && !filtersActive
    ? 'No transactions yet. Posted ledger activity will appear here.'
    : query.trim()
      ? 'No transactions match your search'
      : activityType === 'deposits'
        ? 'No deposits found'
        : activityType === 'withdrawals'
          ? 'No withdrawals found'
          : 'No transactions match your filters'

  return <PortalShell title="Transaction history" eyebrow="Account activity">
    <header className="private-hero px-6 py-7"><p className="private-overline text-white">Member ledger</p><h2 className="mt-2 font-serif text-3xl">Account activity</h2><p className="mt-2 text-sm text-blue-100">Review posted amounts, references and the balance after each entry.</p></header>
    {pendingRows.length>0 && <section className="mt-5 overflow-hidden rounded-2xl border border-amber-200 bg-white">
      <div className="border-b border-amber-100 px-5 py-3"><h2 className="font-semibold text-[#07142D]">Pending funding activity</h2><p className="text-sm text-slate-600">These are pending intents, not settled deposits. They do not increase available funds.</p></div>
      <ul className="divide-y divide-slate-100">{pendingRows.filter(row=>accountFilter==="all" || row.account_id===accountFilter).map(row=><li key={row.intent_id} className="grid gap-2 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
        <div><p className="font-semibold text-[#07142D]">{row.intent_reason || "Pending funding"}</p><p className="text-xs text-slate-500">{row.account_number} · {row.intent_created_at ? new Date(row.intent_created_at).toLocaleString() : "Date unavailable"}</p></div>
        <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end"><strong className="tabular-nums">{row.intent_amount?.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})} {row.currency}</strong><span className="rounded-full bg-amber-100 px-2 py-1 text-[11px] font-bold uppercase text-amber-900">PENDING</span></div>
      </li>)}</ul>
    </section>}
    <div className="mt-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-[1fr_180px_220px]">
      <label className="relative">
        <Search className="absolute left-3 top-3 size-4 text-slate-400" />
        <input aria-label="Search transactions" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search description, category or reference" className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3" />
      </label>
      <select aria-label="Filter by status" value={status} onChange={event => setStatus(event.target.value)} className="rounded-xl border border-slate-200 px-3">
        <option value="all">All statuses</option>
        <option value="completed">Completed</option>
        <option value="pending">Pending</option>
        <option value="failed">Failed</option>
        <option value="reversed">Reversed</option>
      </select>
      <select aria-label="Filter by type" value={activityType} onChange={event => setActivityType(event.target.value as ActivityType)} className="rounded-xl border border-slate-200 px-3">
        <option value="all">All activity</option>
        <option value="deposits">Deposits / Credits</option>
        <option value="withdrawals">Withdrawals / Debits</option>
      </select>
      <select aria-label="Filter by account" value={accountFilter} className="rounded-xl border p-2" onChange={e=>setAccountFilter(e.target.value)}><option value="all">All accounts</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.accountType} {maskAccount(a.accountNumber || "")}</option>)}</select>
      <label className="grid gap-1 text-xs font-semibold text-slate-500">From<input type="date" aria-label="Filter from date" value={startDate} onChange={event => setStartDate(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-700" /></label>
      <label className="grid gap-1 text-xs font-semibold text-slate-500">To<input type="date" aria-label="Filter to date" value={endDate} onChange={event => setEndDate(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-700" /></label>
    </div>
    {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error} <button onClick={()=>retry(n=>n+1)} className="font-semibold underline">Retry history</button></p>}
    <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {loading ? <p className="p-8 text-slate-500">Loading your activity...</p> : error ? null : !filtered.length ? <p className="p-8 text-slate-500">{emptyMessage}</p> : <>
        <div className="hidden grid-cols-[140px_1.4fr_.8fr_.8fr_.7fr_140px] gap-3 border-b border-slate-100 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-400 lg:grid">
          <span>Date</span><span>Description</span><span>Category</span><span>Account</span><span>Status</span><span className="text-right">Amount</span>
        </div>
        <div className="divide-y divide-slate-100">
          {visible.map(row => <TransactionHistoryRow key={row.id} row={row}
            account={accounts.find(account => account.id === row.accountId)} open={openId === row.id}
            toggle={() => setOpenId(openId === row.id ? null : row.id)} />)}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-sm text-slate-500">
          <p>Showing {safePage * PAGE_SIZE + 1}–{safePage * PAGE_SIZE + visible.length} of {filtered.length}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPage(current => Math.max(0, current - 1))} disabled={safePage === 0} className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-[#0504AA] disabled:opacity-40">Previous</button>
            <button type="button" onClick={() => setPage(current => Math.min(pageCount - 1, current + 1))} disabled={safePage >= pageCount - 1} className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-[#0504AA] disabled:opacity-40">Next</button>
          </div>
        </div>
      </>}
    </section>
  </PortalShell>
}

export default TransactionsPage
