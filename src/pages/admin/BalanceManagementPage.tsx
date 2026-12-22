import { rpcFailure } from '@/lib/rpcFailure'
import { useState } from 'react'
import useSWR from 'swr'
import { Link, useLocation } from 'react-router-dom'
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
interface PendingIntent {
  id: string
  amount: number
  currency: string
  reason: string
  status: string
  created_by: string
  created_at: string
  submitted_reference: string | null
  submitted_evidence: string | null
  has_rejected_reconciliation: boolean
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
    throw new Error(rpcFailure(error))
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
  const [pendingAmount, setPendingAmount] = useState('')
  const [pendingReason, setPendingReason] = useState('')
  const [pendingReference, setPendingReference] = useState('')
  const [pendingEvidence, setPendingEvidence] = useState('')
  const [selectedPending, setSelectedPending] = useState('')
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState('')
  // Release hold until settlement, ledger and independent approval contracts are verified.
  const writesEnabled = false
  const enabled = (role === 'SUPER_ADMIN' || role === 'ADMIN') && !!user
  const [queueFilter, setQueueFilter] = useState('')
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
          created_at: string
          amount: number
          currency: string
        }[]
      >('pending_balance_reviews', { p_page: queuePage }),
    { refreshInterval: 30000 },
  )
  const filteredQueue = queue.data?.filter(row =>
    [row.account_number, row.reference, row.currency].some(value =>
      value.toLowerCase().includes(queueFilter.trim().toLowerCase())))
  const members = useSWR(
    enabled && search ? ['balance-search', user?.id, search] : null,
    () => read<Match[]>('balance_review', { p_search: search }),
  )
  const detail = useSWR(
    enabled && id ? ['balance-detail', user?.id, id, page] : null,
    () => read<Detail>('balance_detail', { p_account: id, p_page: page }),
  )
  const pendingIntents = useSWR(
    enabled && id ? ['pending-funding-intents', user?.id, id] : null,
    () => read<PendingIntent[]>('admin_pending_funding_intents', { p_account: id }),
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
  async function recordPendingIntent() {
    if (busy || !writesEnabled || !enabled || !id || !pendingAmount || !pendingReason.trim()) return
    if (!window.confirm('Record this amount as PENDING only? It will not change the member available balance, create a posted ledger credit, or confirm that funds were received.')) return
    setBusy(true); setNotice('')
    try {
      const result = await read<string>('record_pending_funding_intent', {
        p_account: id, p_amount: pendingAmount, p_reason: pendingReason.trim(),
      })
      if (!result) throw new Error('Pending intent receipt unavailable')
      setPendingAmount(''); setPendingReason('')
      setNotice('Pending funding intent recorded. Available balance remains unchanged.')
      await pendingIntents.mutate()
    } catch {
      setNotice('Pending intent was not confirmed. Refresh the account and audit history before retrying.')
    } finally { setBusy(false) }
  }
  async function cancelPendingIntent(intent: PendingIntent) {
    if (busy || !writesEnabled || !enabled || !pendingReason.trim()) return
    if (!window.confirm('Cancel this pending funding intent? This removes it from the pending display and does not change the available balance.')) return
    setBusy(true); setNotice('')
    try {
      const result = await read<string>('cancel_pending_funding_intent', {
        p_intent: intent.id, p_reason: pendingReason.trim(),
      })
      if (!result) throw new Error('Cancellation receipt unavailable')
      setPendingReason('')
      setNotice('Pending intent cancelled. No ledger credit was created.')
      await pendingIntents.mutate()
    } catch {
      setNotice('The pending intent was not cancelled. Refresh the account and review its current status.')
    } finally { setBusy(false) }
  }
  async function reopenPendingIntent(intent: PendingIntent) {
    if (busy || !writesEnabled || !enabled || !pendingReason.trim()) return
    if (!window.confirm('Reopen this pending intent after its previous reconciliation was rejected? No funds will be posted.')) return
    setBusy(true); setNotice('')
    try {
      const result = await read<string>('reopen_rejected_pending_funding_intent', {
        p_intent: intent.id, p_reason: pendingReason.trim(),
      })
      if (!result) throw new Error('Reopen receipt unavailable')
      setPendingReason('')
      setNotice('Pending intent reopened. It remains unavailable until new settlement evidence is independently verified and approved.')
      await pendingIntents.mutate()
    } catch {
      setNotice('The intent could not be reopened. Confirm that its linked reconciliation was rejected and review the audit history.')
    } finally { setBusy(false) }
  }
  async function submitPendingForVerification(intent: PendingIntent) {
    if (busy || !writesEnabled || !enabled || !pendingReference.trim() || !pendingEvidence.trim() || !reason.trim()) return
    if (!window.confirm('Submit this pending intent for independent settlement verification? This does not post funds.')) return
    setBusy(true); setNotice('')
    try {
      const result = await read<string>('submit_pending_funding_for_verification', {
        p_intent: intent.id, p_reference: pendingReference.trim(),
        p_evidence: pendingEvidence.trim(), p_reason: reason.trim(),
      })
      if (!result) throw new Error('Reconciliation request unavailable')
      setPendingReference(''); setPendingEvidence(''); setSelectedPending('')
      setNotice('Submitted for independent settlement verification. No funds have been posted.')
      await Promise.all([pendingIntents.mutate(), detail.mutate(), queue.mutate()])
    } catch {
      setNotice('Submission was not confirmed. Check the pending intent and reconciliation history before retrying.')
    } finally { setBusy(false) }
  }
  async function verifyReceipt(request: Request) {
    if (busy || !writesEnabled || !enabled || !d || request.created_by === user?.id || verificationNote.trim().length < 10) return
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
    if (busy || !writesEnabled || !enabled || !d || !reason.trim()) return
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
        'Decision was not confirmed. Refresh the account and check its audit history before retrying. Approval requires a different authorized staff member and a matching independently verified receipt.',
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
          <p>ADMIN or Super Admin access required.</p>
        ) : (
          <>
            {path.includes('reconciliation') && (
              <section>
                <h2>Pending requests</h2>
                <label className="my-3 block">Filter this page by account, reference or currency
                  <input type="search" className={input + ' block w-full'} value={queueFilter} onChange={e => setQueueFilter(e.target.value)} />
                </label>
                {queue.error ? (
                  <p role="alert">Queue unavailable. {queue.error.message} <button type="button" className="underline" disabled={queue.isValidating} onClick={() => void queue.mutate().catch(() => undefined)}>Retry</button></p>
                ) : queue.isLoading ? (
                  <p>Loading queue…</p>
                ) : filteredQueue?.length ? (
                  <ul>
                    {filteredQueue.map((r) => (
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
                          {r.currency} · Pending · <time dateTime={r.created_at}>{new Date(r.created_at).toLocaleString()}</time>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>{queue.data?.length ? 'No matching requests on this page.' : 'No pending requests on this page.'}</p>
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
              <p role="alert">Account search unavailable. {members.error.message} <button type="button" className="underline" disabled={members.isValidating} onClick={() => void members.mutate().catch(() => undefined)}>Retry</button></p>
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
              <p role="alert">Account review unavailable. {detail.error.message} <button type="button" className="underline" disabled={detail.isValidating} onClick={() => void detail.mutate().catch(() => undefined)}>Retry</button></p>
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
                            'Running balance', 'Review',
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
                            <td className="p-2">{writesEnabled && enabled && r.classification==='Recorded ledger' && r.status==='completed' && !r.ref?.startsWith('reversal:') &&
                              <Link className="underline" to="/admin/authorizations" state={{ledgerId:r.id}}>Request reversal</Link>}</td>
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
                  {!writesEnabled && <p role="status">Read only. Funding and reversal actions are unavailable pending settlement and ledger verification.</p>}
                  <fieldset disabled={!writesEnabled} className="min-w-0 space-y-3 disabled:opacity-75">
                  <section className="space-y-3 rounded-xl border border-amber-500/60 bg-slate-900 p-4">
                    <h2 className="text-lg font-semibold">Record pending funding intent</h2>
                    <p className="text-sm text-slate-300">For expected or instructed funding that has not yet been independently verified. This records an informational pending amount only; it does not confirm receipt, change available balance, or create a ledger credit.</p>
                    <form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();void recordPendingIntent()}}>
                      <label>Pending amount ({d.currency})
                        <input className={input+' block w-full'} type="number" min="0.01" step=".01" required value={pendingAmount} onChange={e=>setPendingAmount(e.target.value)} />
                      </label>
                      <label>Reason / source of instruction
                        <input className={input+' block w-full'} minLength={3} maxLength={500} required value={pendingReason} onChange={e=>setPendingReason(e.target.value)} placeholder="Expected incoming funding" />
                      </label>
                      <button className="rounded bg-[#C9A227] px-4 py-2 font-semibold text-slate-950 sm:col-span-2" disabled={busy || !pendingAmount || !pendingReason.trim()}>Record as PENDING — do not post</button>
                    </form>
                    <h3 className="font-semibold">Pending funding intents</h3>
                    {pendingIntents.error ? <p role="alert">Pending intents unavailable. {pendingIntents.error.message} <button type="button" className="underline" disabled={pendingIntents.isValidating} onClick={() => void pendingIntents.mutate().catch(() => undefined)}>Retry</button></p> : pendingIntents.isLoading ? <p>Loading pending intents…</p> : pendingIntents.data?.length ? pendingIntents.data.map(intent=><article key={intent.id} className="rounded border border-slate-600 p-3">
                      <p className="font-semibold">{intent.amount} {intent.currency} · {intent.status.replace(/_/g, ' ')}</p>
                      <p className="text-sm text-slate-300">{intent.reason} · Recorded {intent.created_at}</p>
                      {intent.status==='pending' && <div className="mt-3 space-y-2">
                        <button type="button" className="underline" onClick={()=>setSelectedPending(selectedPending===intent.id?'':intent.id)}>Attach settlement evidence when available</button>
                        <button type="button" className="text-rose-300 underline" disabled={busy || !pendingReason.trim()} onClick={()=>void cancelPendingIntent(intent)}>Cancel pending intent using the reason above</button>
                        {selectedPending===intent.id && <form className="grid gap-2 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();void submitPendingForVerification(intent)}}>
                          <label>External settlement reference<input className={input+' block w-full'} required maxLength={180} value={pendingReference} onChange={e=>setPendingReference(e.target.value)}/></label>
                          <label>Evidence document identifier<input className={input+' block w-full'} required maxLength={500} value={pendingEvidence} onChange={e=>setPendingEvidence(e.target.value)}/></label>
                          <p className="text-xs text-slate-300 sm:col-span-2">Also enter a reason in the Funding reconciliation section below. A different staff member must independently verify the settlement, and a separate staff member must approve it.</p>
                          <button className="rounded bg-[#0504AA] p-2 sm:col-span-2" disabled={busy || !pendingReference.trim() || !pendingEvidence.trim() || !reason.trim()}>Submit for independent verification</button>
                        </form>}
                      </div>}
                      {intent.status==='verification_pending' && (intent.has_rejected_reconciliation ? <div className="mt-2 space-y-2"><p className="text-amber-300">The linked settlement request was rejected. The pending amount has not been posted.</p><button type="button" className="underline" disabled={busy || !pendingReason.trim()} onClick={()=>void reopenPendingIntent(intent)}>Reopen pending intent using the reason above</button></div> : <p className="mt-2 text-amber-300">Settlement verification pending. This amount remains unavailable.</p>)}
                      {intent.status==='settled' && <p className="mt-2 text-emerald-300">Settlement approved and posted to the account ledger.</p>}
                    </article>) : <p className="text-sm text-slate-300">No pending funding intents for this account.</p>}
                  </section>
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
                      {r.status === 'pending' && r.created_by === user?.id && <p className="text-amber-300">You submitted this request. Another authorized staff member must verify and decide it.</p>}
                      {r.status === 'pending' && (
                        <div className="flex gap-4">
                          {['approve', 'reject'].map((a) => (
                            <button
                              key={a}
                              disabled={busy || !reason.trim() || r.created_by === user?.id || (a === 'approve' && (!r.verified || r.verified_by === user?.id))}
                              className="underline"
                              onClick={() => void act(a, r.id)}
                            >
                              {a === 'approve'
                                ? (r.verified_by === user?.id ? 'Another approver required' : r.verified ? 'Approve verified credit' : 'Awaiting independent verification')
                                : 'Reject request'}
                            </button>
                          ))}
                        </div>
                      )}
                    </article>
                  ))}
                  </fieldset>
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
