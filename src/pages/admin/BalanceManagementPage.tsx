import { useState } from 'react'
import useSWR from 'swr'
import { useLocation } from 'react-router-dom'
import { AdminLayout } from '@/components/admin/AdminLayout'
import { useAdminAuth } from '@/contexts/AdminAuthContext'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'

interface Match {
  account_id: string
  member_name: string
  account_number: string
  email: string
}
interface Request {
  id: string
  reference: string
  amount: number
  reason: string
  status: string
  evidence: string
  created_by: string
  verified: boolean
  verified_by: string | null
}
interface Detail {
  account: string
  currency: string
  status: string
  recorded: string
  ledger: string | null
  illustrative: string | null
  rows: {
    id: string
    created_at: string
    description: string
    ref: string
    debit: number | null
    credit: number | null
    running: number | null
    classification: string
    status: string
  }[]
  requests: Request[]
  audit: {
    id: string
    timestamp: string
    staff_id: string
    action: string
    details: Record<string, unknown>
  }[]
}
async function read<T>(
  name: string,
  args: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await supabase.rpc(name, args)
  if (error)
    throw new Error('The authorized database operation could not be completed.')
  return data as T
}
const input =
  'rounded border border-slate-500 bg-slate-950 px-3 py-2 text-white'
export function BalanceManagementPage() {
  const { role } = useAdminAuth()
  const { user } = useAuth()
  const [classification, setClassification] = useState('All')
  const path = useLocation().pathname
  const [query, setQuery] = useState(''),
    [search, setSearch] = useState(''),
    [id, select] = useState(''),
    [page, setPage] = useState(0)
  const [reason, setReason] = useState(''),
    [ref, setRef] = useState(''),
    [amount, setAmount] = useState(''),
    [evidence, setEvidence] = useState(''),
    [verificationNote, setVerificationNote] = useState('')
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState('')
  const enabled = role === 'SUPER_ADMIN' && !!user
  const [queuePage, setQueuePage] = useState(0)
  const queue = useSWR(
    enabled && path.includes('reconciliation')
      ? ['funding-queue', user?.id, queuePage]
      : null,
    () =>
      read<
        {
          account_id: string
          account_number: string
          reference: string
          amount: number
          currency: string
        }[]
      >('pending_balance_reviews', { p_page: queuePage }),
  )
  const members = useSWR(
    enabled && search ? ['balance-search', user?.id, search] : null,
    () => read<Match[]>('balance_review', { p_search: search }),
  )
  const detail = useSWR(
    enabled && id ? ['balance-detail', user?.id, id, page] : null,
    () => read<Detail>('balance_detail', { p_account: id, p_page: page }),
  )
  const d = detail.error ? null : detail.data
  function clear() {
    setReason('')
    setRef('')
    setEvidence('')
    setAmount('')
    setVerificationNote('')
    setNotice('')
  }
  async function verifyReceipt(request: Request) {
    if (busy || !enabled || !d || request.created_by === user?.id || verificationNote.trim().length < 10) return
    if (!window.confirm('Confirm that you independently checked the external bank or settlement source and matched this receipt to the request?')) return
    setBusy(true); setNotice('')
    try {
      const receipt = await read<string>('verify_funding_receipt', { p_account: id, p_request: request.id, p_verification_note: verificationNote.trim() })
      if (!receipt) throw new Error('Verification receipt unavailable')
      setVerificationNote('')
      setNotice('Independent settlement verification recorded. The request still requires a separate approval decision.')
      await Promise.all([detail.mutate(), queue.mutate()])
    } catch {
      setNotice('Settlement verification was not confirmed. Check the evidence against the external source and review the audit history before retrying.')
    } finally { setBusy(false) }
  }
  async function act(action: string, request?: string) {
    if (busy || !enabled || !d || !reason.trim()) return
    if (!window.confirm('Confirm this reconciliation decision for the selected account?')) return
    setBusy(true)
    setNotice('')
    try {
      const receipt = await read<string>('balance_decision', {
        p_account: id,
        p_action: action,
        p_reason: reason.trim(),
        p_request: request ?? null,
        p_reference: ref || null,
        p_amount: action === 'submit' ? amount : null,
        p_evidence: evidence || null,
      })
      if (!receipt) throw new Error('Decision receipt unavailable')
      clear()
      setNotice('Decision recorded.')
      await Promise.all([detail.mutate(), queue.mutate()])
    } catch {
      setNotice(
        'Decision was not confirmed. Refresh the account and check its audit history before retrying. Approval requires another Super Admin and a matching verified receipt.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <AdminLayout>
      <section className="space-y-5 rounded-2xl bg-[#081329] p-4 text-white sm:p-7">
        <header>
          <p className="text-xs uppercase tracking-widest text-[#C9A227]">
            EVERMONT Credit Union
          </p>
          <h1 className="text-2xl font-bold">
            {path.includes('reconciliation')
              ? 'Funding Reconciliation'
              : 'Account Balance Management'}
          </h1>
        </header>
        {!enabled ? (
          <p>Super Admin access required.</p>
        ) : (
          <>
            {path.includes('reconciliation') && (
              <section>
                <h2>Pending requests</h2>
                {queue.error ? (
                  <p role="alert">Queue unavailable.</p>
                ) : queue.isLoading ? (
                  <p>Loading queue…</p>
                ) : queue.data?.length ? (
                  <ul>
                    {queue.data.map((r) => (
                      <li key={r.reference}>
                        <button
                          disabled={busy}
                          className="underline"
                          onClick={() => {
                            select(r.account_id)
                            setPage(0)
                            clear()
                          }}
                        >
                          {r.account_number} · {r.reference} · {r.amount}{' '}
                          {r.currency}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>No pending requests on this page.</p>
                )}
                <div className="flex gap-4">
                  <button
                    disabled={busy || queuePage === 0}
                    onClick={() => setQueuePage(queuePage - 1)}
                  >
                    Previous requests
                  </button>
                  <button
                    disabled={busy || queue.data?.length !== 50}
                    onClick={() => setQueuePage(queuePage + 1)}
                  >
                    Next requests
                  </button>
                </div>
              </section>
            )}
            <form
              className="flex flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                select('')
                clear()
                setSearch(query.trim())
              }}
            >
              <label>
                Find a member or account
                <input
                  className={input + ' block'}
                  value={query}
                  minLength={2}
                  maxLength={180}
                  required
                  disabled={busy}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Name, email, ID or number"
                />
              </label>
              <button
                disabled={busy}
                className="self-end rounded bg-[#0504AA] px-4 py-2"
              >
                Search
              </button>
            </form>
            {members.error ? (
              <p role="alert">Account search unavailable.</p>
            ) : members.isLoading ? (
              <p>Searching…</p>
            ) : (
              members.data && (
                <ul>
                  {members.data.map((m) => (
                    <li key={m.account_id}>
                      <button
                        disabled={busy}
                        className="py-2 text-left underline"
                        onClick={() => {
                          select(m.account_id)
                          setPage(0)
                          clear()
                        }}
                      >
                        {m.member_name} · {m.email} · {m.account_number}
                      </button>
                    </li>
                  ))}
                  {!members.data.length && <li>No matching accounts.</li>}
                </ul>
              )
            )}
            {detail.error ? (
              <p role="alert">Account review unavailable.</p>
            ) : detail.isLoading ? (
              <p>Loading account…</p>
            ) : (
              d && (
                <>
                  <h2 className="text-xl">
                    {d.account} · {d.status} · {d.currency}
                  </h2>
                  <dl className="grid gap-3 sm:grid-cols-3">
                    {[
                      ['Recorded account balance', d.recorded],
                      ['Latest completed ledger balance', d.ledger],
                      [
                        'Illustrative only · unavailable for spending',
                        d.illustrative,
                      ],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded bg-slate-800 p-3">
                        <dt>{label}</dt>
                        <dd className="text-xl text-[#C9A227]">
                          {value == null
                            ? 'No record'
                            : value + ' ' + d.currency}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <p>
                    {d.ledger == null
                      ? 'No completed ledger balance to compare.'
                      : Number(d.ledger) !== Number(d.recorded)
                        ? 'Discrepancy requires review.'
                        : 'Recorded and ledger balances agree.'}
                  </p>
                  <h2>Transaction monitoring</h2>
                  <label>Filter this page by classification <select className={input} value={classification} onChange={e=>setClassification(e.target.value)}>
                    {['All','Recorded ledger','Unverified ledger','Legacy record','Illustrative'].map(c=><option key={c}>{c}</option>)}
                  </select></label>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr>
                          {[
                            'Date',
                            'Description',
                            'Reference',
                            'Classification',
                            'Status',
                            'Debit',
                            'Credit',
                            'Running balance',
                          ].map((c) => (
                            <th key={c} className="p-2">
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {d.rows.filter(r=>classification==='All'||r.classification===classification).map((r) => (
                          <tr key={r.classification + r.id}>
                            {[
                              r.created_at,
                              r.description,
                              r.ref,
                              r.classification,
                              r.status,
                              r.debit,
                              r.credit,
                              r.running,
                            ].map((v, i) => (
                              <td
                                key={i}
                                className="border-t border-slate-600 p-2"
                              >
                                {v ?? '—'}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex gap-4">
                    <button
                      disabled={busy || !page}
                      onClick={() => setPage(page - 1)}
                    >
                      Previous
                    </button>
                    Page {page + 1}
                    <button
                      disabled={busy || d.rows.length < 50}
                      onClick={() => setPage(page + 1)}
                    >
                      Next
                    </button>
                  </div>
                  <h2>Funding reconciliation</h2>
                  <label className="block">
                    Reason for this action
                    <input
                      className={input + ' block w-full'}
                      value={reason}
                      maxLength={500}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </label>
                  <button
                    disabled={busy || !reason.trim()}
                    onClick={() => void act('review')}
                  >
                    Record discrepancy review
                  </button>
                  <form
                    className="grid gap-2 sm:grid-cols-2"
                    onSubmit={(e) => {
                      e.preventDefault()
                      void act('submit')
                    }}
                  >
                    {[
                      ['External settlement reference', ref, setRef],
                      ['Evidence document identifier', evidence, setEvidence],
                      ['Amount (' + d.currency + ')', amount, setAmount],
                    ].map(([label, value, set], i) => (
                      <label key={i}>
                        {String(label)}
                        <input
                          required
                          className={input + ' block w-full'}
                          type={i === 2 ? 'number' : 'text'}
                          min="0.01"
                          step=".01"
                          value={String(value)}
                          onChange={(e) =>
                            (set as (v: string) => void)(e.target.value)
                          }
                        />
                      </label>
                    ))}
                    <button
                      className="rounded bg-[#0504AA] p-2"
                      disabled={busy || !reason.trim()}
                    >
                      Submit for independent approval
                    </button>
                  </form>
                  {d.requests.length === 0 && (
                    <p>No reconciliation requests for this account.</p>
                  )}
                  {d.requests.map((r) => (
                    <article
                      className="rounded border border-slate-600 p-3"
                      key={r.id}
                    >
                      {r.reference} · {r.amount} {d.currency} · {r.status}
                      <p>
                        Evidence: {r.evidence} · {r.reason}
                      </p>
                      {r.status === 'pending' && !r.verified && r.created_by !== user?.id && (
                        <div className="my-3 space-y-2">
                          <label className="block text-sm">Independent verification note — identify the external bank/settlement source checked
                            <input className={input + ' block w-full'} minLength={10} maxLength={1000} value={verificationNote} onChange={e=>setVerificationNote(e.target.value)} placeholder="Source checked and matching details"/>
                          </label>
                          <button disabled={busy || verificationNote.trim().length < 10} className="underline" onClick={()=>void verifyReceipt(r)}>Record independent settlement verification</button>
                        </div>
                      )}
                      {r.verified && <p className="text-emerald-300">Settlement independently verified. Verifier: {r.verified_by}</p>}
                      {r.status === 'pending' && r.created_by === user?.id && <p className="text-amber-300">You submitted this request. Another Super Admin must verify and decide it.</p>}
                      {r.status === 'pending' && (
                        <div className="flex gap-4">
                          {['approve', 'reject'].map((a) => (
                            <button
                              key={a}
                              disabled={busy || !reason.trim() || r.created_by === user?.id || (a === 'approve' && !r.verified)}
                              className="underline"
                              onClick={() => void act(a, r.id)}
                            >
                              {a === 'approve'
                                ? (r.verified ? 'Approve verified credit' : 'Awaiting independent verification')
                                : 'Reject request'}
                            </button>
                          ))}
                        </div>
                      )}
                    </article>
                  ))}
                  <h2>Administrative audit history</h2>
                  {!d.audit.length && <p>No linked audit records.</p>}
                  {d.audit.map((a) => (
                    <details key={a.id}>
                      <summary>
                        {a.timestamp} · {a.action} · {a.staff_id}
                      </summary>
                      <pre className="overflow-auto whitespace-pre-wrap">
                        {JSON.stringify(a.details, null, 2)}
                      </pre>
                    </details>
                  ))}
                </>
              )
            )}
            <p role="status">{notice}</p>
          </>
        )}
      </section>
    </AdminLayout>
  )
}
