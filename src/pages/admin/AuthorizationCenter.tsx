import { lookupRecipient, type Recipient } from '@/services/adminSupportRequest'
import { rpcFailure } from '@/lib/rpcFailure'
import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import useSWR from 'swr'
import { AdminLayout } from '@/components/admin/AdminLayout'
import { useAdminAuth } from '@/contexts/AdminAuthContext'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'

type Member = Recipient
type Kind = 'opening' | 'gift' | 'role' | 'policy' | 'reversal'
const labels: Record<Kind, string> = {opening:'Account opening',gift:'Welcome Membership Gift', role:'Staff role', policy:'Eligibility policy', reversal:'Ledger reversal'}
type Request = {
  events: {sequence:number; actor:string; stage:string; note:string; at:string}[]
  id: string; member_id: string; status: 'approved' | 'rejected' | 'cancelled' | 'pending'
  kind: Kind; reference: string; requested_by: string; requested_at: string
  version: number | null; policy_id: string | null; criteria: string[] | null; evidence: string[] | null
  previous_role: string | null; requested_role: string | null; ledger_id: string | null
  original_reference: string | null; original_debit: string | null; currency: string; amount: string; account_id: string
  reviewed_by: string | null; reviewed_at: string | null; decision_note: string | null
}
const field = 'block w-full rounded-lg border border-slate-300 p-2'
const button = 'rounded-lg bg-[#0504AA] px-4 py-2 font-semibold text-white disabled:opacity-50'
const pageSize = 10

function actions(request:Request, actor:string, role:string | null) {
  const event = request.events[0]
  if (!event || request.status !== 'pending' || !['ADMIN','SUPER_ADMIN'].includes(role ?? '')) return []
  if (request.requested_by === actor) return ['draft','information_required'].includes(event.stage)
    ? ['submitted','cancelled'] : ['cancelled']
  if (role !== 'SUPER_ADMIN' || request.member_id === actor) return []
  if (['pending_review','failed'].includes(event.stage)) return ['under_review']
  return event.stage === 'under_review' && event.actor === actor ? ['information_required','approved','rejected'] : []
}
const verbs:Record<string,string> = {submitted:'Submit for review',cancelled:'Cancel request',under_review:'Begin review',
  information_required:'Request information',approved:'Approve and execute',rejected:'Reject'}

export function AuthorizationCenter({opening=false}:{opening?:boolean}) {
  const { role } = useAdminAuth()
  const { user } = useAuth()
  // Keep identity lookup and history available during database acceptance.
  const writesEnabled = false
  const canRequest = role === 'ADMIN' || role === 'SUPER_ADMIN'
  const allowed = user && (canRequest || role === 'OPERATIONS')
  const { state } = useLocation()
  const [kind, setKind] = useState<Kind>(opening ? 'opening' : state?.ledgerId && canRequest ? 'reversal' : state?.manageRoles && role==='SUPER_ADMIN' ? 'role' : 'gift')
  const [target,setTarget] = useState('')
  const [members, setMembers] = useState<Member[]>([])
  const [pending, setPending] = useState(true)
  const [page, setPage] = useState(0)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const policy = useSWR(allowed ? ['gift-policy', user.id, role] : null, async () => {
    const { data, error } = await supabase.from('admin_authorizations').select('id,version,criteria,reference')
      .eq('kind','policy').eq('status','approved').order('version',{ascending:false}).limit(1).maybeSingle()
    if (error) throw error
    return data as Pick<Request,'id'|'version'|'criteria'|'reference'> | null
  }, {refreshInterval:15000})
  const { data, error, isLoading, mutate } = useSWR(allowed ? ['admin-review', user.id, role, kind, page, pending] : null, async () => {
    const query = supabase.from('admin_authorizations').select('id,member_id,status,kind,reference,requested_by,requested_at,version,policy_id,criteria,evidence,previous_role,requested_role,ledger_id,original_reference,original_debit,currency,amount::text,account_id,reviewed_by,reviewed_at,decision_note,events:authorization_events(sequence,actor,at,stage,note)').order('sequence',{referencedTable:'authorization_events',ascending:false}).eq('kind',kind).order('requested_at', { ascending: false }).order('id')
    const { data, error } = await (pending ? query.eq('status','pending') : query.neq('status','pending'))
      .range(page * pageSize, (page + 1) * pageSize)
    if (error) throw error
    return data as unknown as Request[]
  }, {refreshInterval:15000})

  async function submit(event: FormEvent<HTMLFormElement>, request?: Request) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const values = new FormData(form)
    setBusy(true)
    setMessage('')
    try {
      if (values.has('search')) {
        setMembers([])
        const address = String(values.get('search')).trim().toLowerCase()
        const result = await supabase.rpc('search_account_opening_members',{p_search:address})
        if (result.error && result.error.code !== 'PGRST202') throw result.error
        if (!result.error && (!Array.isArray(result.data) || result.data.length !== 1)) {
          setMessage('No unique verified member found.')
          return
        }
        // The deployed RPC may predate the exact-match contract. Cross-check against Auth before displaying a result.
        const recipient = await lookupRecipient(address)
        if (recipient.email.toLowerCase() !== address || (!result.error && result.data[0].member_id !== recipient.member_id)) {
          setMessage('The member identity could not be confirmed.')
          return
        }
        setMembers([recipient])
        return
      }
      if (!writesEnabled || !canRequest) return
      const result = request
        ? await supabase.rpc('advance_admin_action', { p_id: request.id, p_sequence:request.events[0].sequence, p_action: values.get('decision'), p_note: values.get('note') })
        : await supabase.rpc('request_admin_action', {
          p_kind: kind, p_reference: values.get('reference'), p_target: values.get('member'), p_role: values.get('role'),
          p_policy: values.get('policy'), p_items: kind === 'policy'
            ? String(values.get('criteria')).trim().split(/\r?\n/).map(line => line.trim())
            : kind === 'gift' ? values.getAll('evidence') : null,
        })
      if (result.error) throw result.error
      if (!result.data) throw new Error('Missing confirmation')
      form.reset()
      if (!request) { setMembers([]); setPending(true) }
      setPage(0)
      setMessage(request ? result.data==='failed' ? 'Execution failed and was rolled back. Review the timeline.' : 'Request updated.' : 'Draft saved. Submit it below for independent review.')
      await Promise.allSettled([mutate(),policy.mutate()])
    } catch (failure) {
      setMessage(values.has('search') && failure instanceof Error ? failure.message : rpcFailure(failure))
    } finally { setBusy(false) }
  }

  if (!allowed) return <AdminLayout><p>Staff authorization required.</p></AdminLayout>
  return <AdminLayout><main className="mx-auto max-w-4xl space-y-5 text-[#07142D]">
    <header className="space-y-2 rounded-2xl bg-[#07142D] p-6 text-white">
      <h1 className="text-2xl font-bold">Authorization Center</h1>
      <p>Pending decisions and audit history · Refreshes every 15 seconds</p>
      <nav className="flex flex-wrap gap-4 text-sm text-[#E6C86A] underline">
        {canRequest && <><Link to="/admin/funding-reconciliation">Settlement queue</Link>
          <Link to="/admin/transactions">Ledger reports</Link><Link to="/admin/audit-logs">Audit log</Link></>}
        <Link to="/admin/support">Member communications</Link>
      </nav>
      {!canRequest && <p>View only</p>}
    </header>
    <nav aria-label="Request type" className="flex flex-wrap gap-2">
      {(Object.keys(labels) as Kind[]).filter(k => k!=='role' || role==='SUPER_ADMIN').map(k =>
        <button key={k} disabled={busy} aria-pressed={kind===k} className="rounded-lg border bg-white px-3 py-2 aria-pressed:bg-blue-100"
          onClick={() => { setKind(k); setPage(0); setMembers([]); setMessage(''); setPending(true) }}>{labels[k]}</button>)}
    </nav>
    {(kind==='gift' || kind==='policy') && <section className="rounded-xl border bg-white p-5">
      <h2 className="font-bold">$1,000 USD · Non-withdrawable membership benefit</h2>
      {policy.error ? <p role="alert">Eligibility policy unavailable.</p> : policy.isLoading ? <p>Checking policy…</p> : policy.data ? <>
        <p>Active version {policy.data.version} · {policy.data.reference}</p>
        <ol className="list-decimal pl-5">{policy.data.criteria?.map(c => <li key={c}>{c}</li>)}</ol>
      </> : <p>No approved criteria. Awards are disabled until a policy is independently approved.</p>}
    </section>}
    {canRequest && <p className="rounded-lg border-l-4 border-[#C9A227] bg-white p-3 text-sm">{!writesEnabled && 'Read only pending verification of the approval service. '}Changes require a second reviewer and MFA within five minutes. Balance adjustments are unavailable until an approved ledger correction service is connected.</p>}
    {canRequest && (kind==='opening' || kind==='gift' || kind==='role') && (kind!=='gift' || (policy.data && !policy.error)) && <section key={kind} className="space-y-4 rounded-xl border bg-white p-5">
      <h2 className="font-bold">{kind==='opening' ? 'Open USD checking · Independent approval required' : kind==='gift' ? 'Verify qualification' : 'Assign or revoke role permissions'}</h2>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <label className="grow">Exact verified email<input type="email" name="search" className={field} disabled={busy} onChange={() => setMembers([])} required minLength={2} maxLength={180} /></label>
        <button disabled={busy} className={button}>Search</button>
      </form>
      {members.length > 0 && (!writesEnabled || error || isLoading) && <p role="status">Verified: {members[0].email} · Request service unavailable.</p>}
      {writesEnabled && members.length > 0 && !error && !isLoading && <form key={policy.data?.id} onSubmit={submit} className="space-y-3">
        <label className="block">Member<select required className={field} name="member" onChange={e => setTarget(e.target.value)} defaultValue="">
          <option value="">Choose a member</option>
          {members.map(m => <option key={m.member_id} value={m.member_id}>{m.first_name} {m.last_name} · {m.email}</option>)}
        </select></label>
        <fieldset className="space-y-3" key={target}>
        {kind==='gift' ? <>
          <input type="hidden" name="policy" value={policy.data?.id} />
          {policy.data?.criteria?.map(c => <label key={c} className="block">{c} · Evidence reference
            <input className={field} name="evidence" required maxLength={300} /></label>)}
          <label className="block"><input type="checkbox" required /> I verified every criterion against the referenced records.</label>
        </> : kind==='opening' ? <p>USD checking · Zero opening balance · No funding included</p> : <label className="block">New role<select className={field} name="role" required defaultValue="">
          <option value="">Select a role</option>
          {['ADMIN','OPERATIONS','SUPPORT','COMPLIANCE','READ_ONLY','REVOKE'].map(r => <option key={r}>{r}</option>)}
        </select></label>}
        <label className="block">Reason or case reference<input className={field} name="reference" required maxLength={500} /></label>
        </fieldset>
        <button disabled={busy} className={button}>Save draft</button>
      </form>}
    </section>}
    {writesEnabled && !error && !isLoading && ((kind==='policy' && role==='SUPER_ADMIN') || (kind==='reversal' && canRequest)) &&
      <form key={kind} onSubmit={submit} className="space-y-3 rounded-xl border bg-white p-5">
        {kind==='policy' ? <label className="block">Official qualification criteria · one per line, up to 30
          <textarea className={field} rows={4} name="criteria" required /></label> :
          <label className="block">Completed ledger entry ID<input className={field} name="member" defaultValue={state?.ledgerId} required /></label>}
        <label className="block">{kind==='policy' ? 'Official policy source' : 'Reason for compensating entry'}
          <input className={field} name="reference" required maxLength={500} /></label>
        <button disabled={busy} className={button}>Save draft</button>
      </form>}
    <div className="flex flex-wrap gap-3">
      {['Pending requests','Decision history'].map((label,i) => <button key={label} className="rounded-lg border p-2 aria-pressed:bg-blue-100" aria-pressed={pending === (i===0)} onClick={() => { setPending(i===0); setPage(0) }}>{label}</button>)}
      <button onClick={() => void Promise.allSettled([mutate(),policy.mutate()])}>Refresh</button>
    </div>
    <p role="status">{message}</p>
    {error ? <p role="alert">Authorization queue unavailable. {rpcFailure(error)} Refresh to retry.</p> : isLoading ? <p>Loading…</p> : !data?.length ? <p>No matching requests.</p> : data.slice(0,pageSize).map(g =>
      <article key={g.id} className="space-y-2 break-words rounded-xl border bg-white p-5 text-sm">
        <h3 className="font-bold capitalize">{(g.events[0]?.stage ?? g.status).replace(/_/g,' ')} · {labels[g.kind]} {g.version && `v${g.version}`}</h3>
        <p>Request {g.id} · {g.reference}</p>
        {g.member_id && <p>Profile {g.member_id}</p>}
        {g.policy_id && <p>Policy {g.policy_id} · $1,000 USD · Non-withdrawable</p>}
        {g.criteria?.map((c,i) => <p key={c}>{c}{g.evidence && ` · Evidence: ${g.evidence[i]}`}</p>)}
        {g.requested_role && <p>{g.previous_role || 'No staff role'} → {g.requested_role}</p>}
        {g.ledger_id && <p>Original {g.original_reference} · {g.ledger_id} · Account {g.account_id} · Compensating entry: {Number(g.original_debit)>0 ? 'credit' : 'debit'} {g.amount} {g.currency}</p>}
        <p>Requested by {g.requested_by} · {new Date(g.requested_at).toLocaleString()}</p>
        {g.reviewed_at && <p>Reviewed by {g.reviewed_by} · {new Date(g.reviewed_at).toLocaleString()} · {g.decision_note}</p>}
        <details><summary className="cursor-pointer font-semibold">Audit history</summary>
          {g.events.map(e => <p key={e.sequence} className="mt-2 border-l-2 border-amber-500 pl-3">{new Date(e.at).toLocaleString()} · {e.actor} · {e.stage.replace(/_/g,' ')} · {e.note}</p>)}
        </details>
        {writesEnabled && actions(g,user.id,role).length>0 && <form key={g.events[0].sequence} onSubmit={e => submit(e,g)} className="space-y-3">
          <label className="block">Reason or supporting evidence<input name="note" className={field} required maxLength={500} /></label>
          <select aria-label="Next action" className={field} name="decision" required defaultValue="">
            <option value="">Choose an action</option>{actions(g,user.id,role).map(a=><option key={a} value={a}>{verbs[a]}</option>)}
          </select>
          <button className={button} disabled={busy}>Record action</button>
        </form>}
      </article>)}
    <div className="flex gap-4"><button disabled={!page} onClick={() => setPage(page-1)}>Previous</button>Page {page+1}<button disabled={!data || data.length<=pageSize} onClick={() => setPage(page+1)}>Next</button></div>
  </main></AdminLayout>
}
