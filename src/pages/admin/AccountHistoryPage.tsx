import { useState } from 'react'
import { useParams } from 'react-router-dom'
import useSWR from 'swr'
import { AdminLayout } from '@/components/admin/AdminLayout'
import { useAdminAuth } from '@/contexts/AdminAuthContext'
import { useAuth } from '@/contexts/AuthContext'
import { supportRequest } from '@/services/adminSupportRequest'
import { mapLedgerRow, type LedgerRowInput } from '@/utils/ledgerMapping'

type History = {rows: (LedgerRowInput & {accounts?: {currency?: string}})[]; more:boolean}

export function AccountHistoryPage() {
  const {id} = useParams()
  const {user} = useAuth()
  const {role} = useAdminAuth()
  if (!id || !user || role !== 'SUPER_ADMIN')
    return <AdminLayout><p role="alert">Verified Super Admin access and a selected account are required.</p></AdminLayout>
  return <HistoryTable key={user.id+id} actor={user.id} account={id} />
}

function HistoryTable({actor,account}:{actor:string;account:string}) {
  const [page,setPage] = useState(0)
  const url = '/api/admin-center?'+new URLSearchParams({view:'account-history',account,page:String(page)})
  const {data,error,mutate} = useSWR(['account-history',actor,url],()=>supportRequest<History>(url))
  if (error || !data) return <AdminLayout>{error
    ? <p role="alert">Account history unavailable. <button onClick={()=>void mutate()}>Retry</button></p>
    : <p role="status">Loading account history…</p>}</AdminLayout>
  const rows = data.rows.map(entry=>({...mapLedgerRow(entry),currency:entry.accounts?.currency}))
  return (
    <AdminLayout>
      <div className="p-6">
        <h1 className="text-2xl font-bold mb-4">Account history</h1>

        <div className="mb-4 text-sm text-red-600 font-semibold">
          Prototype notice: this page reads ledger entries for the selected account. It does not move money and is not a claim of chartered-bank deposit insurance or live settlement.
        </div>


        <div className="overflow-auto rounded-lg border border-evermont-border bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="p-3 text-left">Date</th>
                <th className="p-3 text-left">Reference</th>
                <th className="p-3 text-left">Description</th>
                <th className="p-3 text-left">Type</th>
                <th className="p-3 text-left">Deposit</th>
                <th className="p-3 text-left">Withdrawal</th>
                <th className="p-3 text-left">Status</th>
                <th className="p-3 text-left">Balance after</th>
              </tr>
            </thead>
            <tbody>
              {!rows.length && <tr><td className="p-6 text-slate-500" colSpan={8}>No ledger entries are posted for this account.</td></tr>}
              {rows.map((row) => {
                const money = (value:string|null) => value == null ? '—' : row.currency ? value+' '+row.currency : 'Currency unavailable'
                return (
                <tr key={row.id} className="border-t">
                  <td className="p-3">{row.createdAt ? new Date(row.createdAt).toLocaleString() : '—'}</td>
                  <td className="p-3">{row.referenceId || '—'}</td>
                  <td className="p-3">{row.description}</td>
                  <td className="p-3">{row.entryType || '—'}</td>
                  <td className="p-3">{row.direction === 'credit' ? money(row.displayAmount) : '—'}</td>
                  <td className="p-3">{row.direction === 'debit' ? money(row.displayAmount) : '—'}</td>
                  <td className="p-3">{row.status || '—'}</td>
                  <td className="p-3">{money(row.balanceAfter)}</td>
                </tr>
              )})}
            </tbody>
          </table>
        </div>
        {(page > 0 || data.more) && <nav aria-label="Account history pages" className="mt-4 flex gap-4">
          <button disabled={!page} onClick={()=>setPage(page-1)}>Previous</button>
          <span>Page {page+1}</span>
          <button disabled={!data.more} onClick={()=>setPage(page+1)}>Next</button>
        </nav>}
      </div>
    </AdminLayout>
  )
}
