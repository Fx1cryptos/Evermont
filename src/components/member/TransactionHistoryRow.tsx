import { ArrowDownLeft, ArrowUpRight, Minus } from 'lucide-react'
import { activityDate, activityDescription, activityMoney } from '@/utils/activityPresentation'
import { maskAccount } from '@/lib/bankingServices'
import type { Account } from '@/types'
import type { LedgerActivity } from '@/services/transactionService'

export function TransactionHistoryRow({row,account,open,toggle}: {
  row: LedgerActivity; account?: Account; open: boolean; toggle: () => void
}) {
  const money = (value: unknown) => activityMoney(value,account?.currency)
  const posted = (value: string | null) => value == null ? 'PENDING VERIFICATION' : money(value)
  const credit = row.direction === 'credit'
  const debit = row.direction === 'debit'
  const finalized = row.status === 'completed' || row.status === 'posted'
  const DirectionIcon = credit ? ArrowDownLeft : debit ? ArrowUpRight : Minus
  const detailId = `transaction-${row.id}`
  return <div className="p-5 transition-colors hover:bg-slate-50/70">
    <div className="grid gap-2 lg:grid-cols-[140px_1.4fr_.8fr_.8fr_.7fr_140px] lg:items-center">
      <p className="text-sm text-slate-500">{activityDate(row.createdAt)}</p>
      <div>
        {row.isSample && <strong className="text-xs text-amber-900">Illustrative entry</strong>}
        <p className="flex items-center gap-2 break-words font-semibold text-[#07142D]"><DirectionIcon aria-label={credit ? "Credit" : debit ? "Debit" : "No direction"} className={`size-5 shrink-0 ${credit ? "text-emerald-700" : debit ? "text-rose-700" : "text-slate-500"}`} />{activityDescription(row)}</p>
        <p className="mt-1 text-xs text-slate-400">{row.referenceId || 'Reference unavailable'}</p>
        <p className="mt-1 text-xs text-slate-400 lg:hidden">{row.category || '—'} · {account?.accountNumber ? maskAccount(account.accountNumber) : account?.accountType || 'Account'}</p>
      </div>
      <p className="hidden text-sm capitalize text-slate-600 lg:block">{row.category || '—'}</p>
      <p className="hidden text-sm text-slate-600 lg:block">{account?.accountNumber ? maskAccount(account.accountNumber) : account?.accountType || 'Account'}</p>
      <p className={`w-fit rounded-full px-3 py-1 text-xs font-semibold capitalize ${row.status === 'completed' ? 'bg-emerald-50 text-emerald-800' : row.status === 'pending' ? 'bg-amber-50 text-amber-900' : ['failed','reversed'].includes(row.status || '') ? 'bg-red-50 text-red-800' : 'bg-slate-100 text-slate-700'}`}>{row.status || 'PENDING VERIFICATION'}</p>
      <div className="flex items-center justify-between gap-3 lg:block lg:text-right">
        <p className={`text-lg font-semibold ${credit ? 'text-emerald-700' : 'text-slate-900'}`}>{row.displayAmount ? `${credit ? '+' : row.direction === 'debit' ? '−' : ''}${money(row.displayAmount)}` : 'PENDING VERIFICATION'}</p>
        <button type="button" aria-expanded={open} aria-controls={detailId} onClick={toggle} className="text-xs font-semibold text-[#0504AA] lg:mt-1">
          {open ? 'Hide details' : 'View details'}
        </button>
      </div>
    </div>
    {open && <dl id={detailId} className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
      {row.isSample && <div><dt>Illustrative transaction</dt><dd>Does not affect available funds.</dd></div>}
      <div><dt className="text-xs uppercase tracking-wide text-slate-400">Entry type</dt><dd className="mt-1 capitalize text-slate-700">{row.entryType || '—'}</dd></div>
      <div><dt className="text-xs uppercase tracking-wide text-slate-400">Reference</dt><dd className="mt-1 text-slate-700">{row.referenceId || '—'}</dd></div>
      <div><dt className="text-xs uppercase tracking-wide text-slate-400">Amount</dt><dd className="mt-1 text-slate-700">{posted(row.amount)}</dd></div>
      <div><dt className="text-xs uppercase tracking-wide text-slate-400">Debit</dt><dd className="mt-1 text-slate-700">{finalized && credit && row.debit == null ? '—' : posted(row.debit)}</dd></div>
      <div><dt className="text-xs uppercase tracking-wide text-slate-400">Credit</dt><dd className="mt-1 text-slate-700">{finalized && debit && row.credit == null ? '—' : posted(row.credit)}</dd></div>
      <div><dt className="text-xs uppercase tracking-wide text-slate-400">{row.isSample ? 'Illustrative balance after' : 'Balance after'}</dt><dd className="mt-1 text-slate-700">{posted(row.balanceAfter)}</dd></div>
      <div><dt className="text-xs uppercase tracking-wide text-slate-400">Posted</dt><dd className="mt-1 text-slate-700">{activityDate(row.createdAt)}</dd></div>
      <div><dt className="text-xs uppercase tracking-wide text-slate-400">Status</dt><dd className="mt-1 capitalize text-slate-700">{row.status || '—'}</dd></div>
    </dl>}
  </div>
}
