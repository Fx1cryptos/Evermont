import { activityMoney } from '@/utils/activityPresentation'
import { TransactionHistoryRow } from '@/components/member/TransactionHistoryRow'
import useSWR from 'swr'
import { useSearchParams } from 'react-router-dom'
import React, { useState } from 'react'
import { Search } from 'lucide-react'
import { PortalShell } from '@/components/member/PortalShell'
import { useAuth } from '@/contexts/AuthContext'
import { accountService } from '@/services/accountService'
import {pendingFundingService} from '@/services/pendingFundingService'
import { transactionService } from '@/services/transactionService'
import { maskAccount } from '@/lib/bankingServices'


type ActivityType = 'all' | 'deposits' | 'withdrawals'
const PAGE_SIZE = 10

export const TransactionsPage: React.FC = () => {
  const { user } = useAuth()
  const [params] = useSearchParams()
  const [accountFilter,setAccountFilter] = useState(params.get('account') || 'all')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [activityType, setActivityType] = useState<ActivityType>('all')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [page, setPage] = useState(0)
  const [openId, setOpenId] = useState<string | null>(null)
  const [sort,setSort] = useState('newest')
  const [showExamples,setShowExamples] = useState(false)
  const [exampleId,setExampleId] = useState<string|null>(null)
  const owner = user?.id
  const examples = useSWR(owner && showExamples ? ['history-examples',owner] : null,
    ([,id])=>transactionService.getMemberActivityResult(id))
  const owned = useSWR(owner ? ['history-accounts',owner] : null, ([,id])=>accountService.getAccounts(id))
  const accounts = owned.data ?? []
  const pending = useSWR(pendingFundingService.available && owner ? ['member-pending-funding',owner] : null,([,id]) => pendingFundingService.getMemberSummary(id))
  const pendingRows = pending.error ? [] : (pending.data ?? []).filter(row=>row.intent_id)
  const invalidRange = Boolean(startDate && endDate && startDate > endDate)
  const history = useSWR(owner && !invalidRange ? ['history-page',owner,accountFilter,query,status,activityType,startDate,endDate,sort,page] : null,
    async () => {
      const until = endDate ? new Date(endDate+'T00:00:00') : null
      if (until) until.setDate(until.getDate()+1)
      return transactionService.getHistoryPage(owner!,{
        page,account:accountFilter==='all'?null:accountFilter,search:query.trim(),status:status==='all'?null:status,
        side:activityType==='all'?null:activityType==='deposits'?'credit':'debit',
        from:startDate?new Date(startDate+'T00:00:00').toISOString():null,until:until?.toISOString()??null,sort,
      })
    })
  const rows = history.data?.rows ?? []
  const loading = history.isLoading || owned.isLoading
  const error = history.error || owned.error || (!loading && rows.some(row=>!accounts.some(a=>a.id===row.accountId)))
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
    {pendingFundingService.available === false && <p role="status" className="rounded-xl border bg-white p-4 text-sm text-slate-600">Pending funding information is unavailable.</p>}
      {pending.error && <p role="status">Pending funding information unavailable. <button className="underline" onClick={()=>void pending.mutate()}>Retry funding</button></p>}
    {pendingRows.length>0 && <section className="mt-5 overflow-hidden rounded-2xl border border-amber-200 bg-white">
      <div className="border-b border-amber-100 px-5 py-3"><h2 className="font-semibold text-[#07142D]">Pending funding activity</h2><p className="text-sm text-slate-600">These are pending intents, not settled deposits. They do not increase available funds.</p></div>
      <ul className="divide-y divide-slate-100">{pendingRows.filter(row=>accountFilter==="all" || row.account_id===accountFilter).map(row=><li key={row.intent_id} className="grid gap-2 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
        <div><p className="font-semibold text-[#07142D]">{row.intent_reason || "Pending funding"}</p><p className="text-xs text-slate-500">{maskAccount(row.account_number)} · {row.intent_created_at ? new Date(row.intent_created_at).toLocaleString() : "Date unavailable"}</p></div>
        <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end"><strong className="tabular-nums">{activityMoney(row.intent_amount,row.currency)}</strong><span className="rounded-full bg-amber-100 px-2 py-1 text-[11px] font-bold uppercase text-amber-900">PENDING</span></div>
      </li>)}</ul>
    </section>}
    <div onChange={()=>{setPage(0);setOpenId(null)}} className="mt-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-[1fr_180px_220px]">
      <label className="relative">
        <Search className="absolute left-3 top-3 size-4 text-slate-400" />
        <input maxLength={200} aria-label="Search transactions" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search description, category or reference" className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3" />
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
      <label>Order<select className="block w-full rounded-xl border p-2" value={sort} onChange={e=>setSort(e.target.value)}>
        <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
        <option value="highest">Highest amount</option><option value="lowest">Lowest amount</option></select></label>
      <button onClick={()=>{setAccountFilter('all');setQuery('');setStatus('all');setActivityType('all');setStartDate('');setEndDate('');setPage(0);setOpenId(null);setSort('newest')}}>Clear filters</button>
    </div>
    {invalidRange && <p role="alert" className="mt-4 text-red-800">Choose an end date on or after the start date.</p>}
    {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-700">Transaction history is unavailable. Transaction amounts and status: PENDING VERIFICATION. <button onClick={()=>void Promise.all([owned.mutate(),history.mutate()]).catch(()=>undefined)} className="font-semibold underline">Retry history</button></p>}
    <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {loading ? <p className="p-8 text-slate-500">Loading your activity...</p> : error || invalidRange ? null : !rows.length ? <p className="p-8 text-slate-500">{emptyMessage} {page>0 && <button onClick={()=>setPage(0)}>Return to first page</button>}</p> : <>
        <div className="hidden grid-cols-[140px_1.4fr_.8fr_.8fr_.7fr_140px] gap-3 border-b border-slate-100 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-400 lg:grid">
          <span>Date</span><span>Description</span><span>Category</span><span>Account</span><span>Status</span><span className="text-right">Amount</span>
        </div>
        <div className="divide-y divide-slate-100">
          {rows.map(row => <TransactionHistoryRow key={row.id} row={row}
            account={accounts.find(account => account.id === row.accountId)} open={openId === row.id}
            toggle={() => setOpenId(openId === row.id ? null : row.id)} />)}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-sm text-slate-500">
          <p>Showing {page * PAGE_SIZE + 1}–{page * PAGE_SIZE + rows.length}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPage(current => Math.max(0, current - 1))} disabled={page === 0} className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-[#0504AA] disabled:opacity-40">Previous</button>
            <button type="button" onClick={() => setPage(current => current + 1)} disabled={!history.data?.more} className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-[#0504AA] disabled:opacity-40">Next</button>
          </div>
        </div>
      </>}
    </section>
    {import.meta.env.DEV && <details className="mt-5 rounded-xl border bg-white p-4" onToggle={event=>setShowExamples(event.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold text-[#0504AA]">Example activity · does not affect funds</summary>
      {showExamples && <div className="mt-3">
        {examples.isLoading ? <p role="status">Loading example activity…</p>
        : examples.error || examples.data?.illustrativeUnavailable ? <p role="alert">Example activity is unavailable. <button className="underline" onClick={()=>void examples.mutate()}>Retry</button></p>
        : !examples.data?.rows.some(row=>row.isSample) ? <p>No example entries are available for your accounts.</p>
        : examples.data.rows.filter(row=>row.isSample).map(row=><TransactionHistoryRow key={row.id} row={row}
            account={accounts.find(account=>account.id===row.accountId)} open={exampleId===row.id}
            toggle={()=>setExampleId(exampleId===row.id?null:row.id)}/>)}
      </div>}
    </details>}
  </PortalShell>
}

export default TransactionsPage
