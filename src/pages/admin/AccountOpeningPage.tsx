import { lookupRecipient } from '@/services/adminSupportRequest'
import { rpcFailure } from '@/lib/rpcFailure'
import { useState, type FormEvent } from 'react'
import { AdminLayout } from '@/components/admin/AdminLayout'
import { useAdminAuth } from '@/contexts/AdminAuthContext'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'

type Member = { member_id: string; email: string; first_name: string | null; last_name: string | null }
type CreatedAccount = { account_id: string; account_number: string; account_type: string; currency: string; balance: number }

export function AccountOpeningPage() {
  const { role } = useAdminAuth()
  const { user } = useAuth()
  const [term,setTerm] = useState('')
  const [members,setMembers] = useState<Member[]>([])
  const [lookupOnly,setLookupOnly] = useState(false)
  const [selected,setSelected] = useState<Member | null>(null)
  const [currency,setCurrency] = useState('USD')
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [created,setCreated] = useState<CreatedAccount | null>(null)
  const enabled = (role === 'SUPER_ADMIN' || role === 'ADMIN') && Boolean(user)

  async function searchMembers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!enabled || term.trim().length < 2 || busy) return
    setBusy(true); setError(''); setCreated(null); setSelected(null); setMembers([]); setLookupOnly(false)
    try {
      const { data, error: rpcError } = await supabase.rpc('search_account_opening_members',{p_search:term.trim()})
      if (rpcError?.code === 'PGRST202') {
        setLookupOnly(true)
        if (!term.includes('@')) {setError('Only exact verified email lookup is available.'); return}
        const recipient = await lookupRecipient(term.trim())
        setMembers([recipient])
        return
      }
      if (rpcError) throw rpcError
      setMembers((data ?? []) as Member[])
      if (!data?.length) setError('No matching member profiles were found.')
    } catch (failure) {
      setError(`Member search unavailable. ${rpcFailure(failure)}`)
    } finally { setBusy(false) }
  }

  async function createAccount() {
    if (!enabled || lookupOnly || !selected || busy) return
    if (!window.confirm(`Open a new checking account for ${selected.first_name ?? ''} ${selected.last_name ?? ''} (${selected.email})? It will start with a zero balance.`)) return
    setBusy(true); setError(''); setCreated(null)
    try {
      const { data, error: rpcError } = await supabase.rpc('create_member_checking_account',{
        p_member_id:selected.member_id,p_currency:currency,
      })
      if (rpcError) throw rpcError
      const result = Array.isArray(data) ? data[0] : data
      if (!result?.account_id || !result?.account_number) throw new Error('Missing account result')
      setCreated(result as CreatedAccount)
      setSelected(null)
      setMembers([])
    } catch {
      setError('Account creation was not confirmed. Refresh the member record and audit history before retrying.')
    } finally { setBusy(false) }
  }

  return <AdminLayout>
    <section className="mx-auto max-w-3xl space-y-6 rounded-2xl bg-[#081329] p-5 text-white sm:p-8">
      <header>
        <p className="text-xs uppercase tracking-widest text-[#C9A227]">EVERMONT Credit Union</p>
        <h1 className="text-2xl font-bold">Open a member account</h1>
        <p className="mt-2 text-sm text-slate-300">ADMIN / Super Admin operational access. New accounts are created with a system-generated unique account number and a zero opening balance.</p>
      </header>
      {!enabled ? <p role="alert">Verified ADMIN or Super Admin access required.</p> : <>
        <form onSubmit={searchMembers} className="space-y-3">
          <label className="block text-sm">Find member by name, email, or profile ID
            <input className="mt-1 w-full rounded border border-slate-500 bg-slate-950 px-3 py-3 text-white" minLength={2} maxLength={180} required disabled={busy} value={term} onChange={e=>{setTerm(e.target.value);setMembers([]);setSelected(null);setCreated(null);setError('')}} placeholder="Member name or email"/>
          </label>
          <button disabled={busy} className="rounded bg-[#0504AA] px-5 py-3 font-semibold disabled:opacity-50">{busy ? 'Working…' : 'Search members'}</button>
        </form>
        {members.length > 0 && <div className="space-y-2">
          <h2 className="font-semibold">Matching members</h2>
          {members.map(member=><button type="button" disabled={busy} key={member.member_id} onClick={()=>{setSelected(member);setCreated(null);setError('')}} className={'block w-full rounded border p-3 text-left '+(selected?.member_id===member.member_id?'border-[#C9A227] bg-slate-800':'border-slate-600')}>
            <span className="block font-semibold">{[member.first_name,member.last_name].filter(Boolean).join(' ') || 'Member'}</span>
            <span className="block text-sm text-slate-300">{member.email}</span>
          </button>)}
        </div>}
        {lookupOnly && selected && <p role="status">Member verified. Account opening is unavailable until the approval service is connected.</p>}
        {!lookupOnly && selected && <div className="space-y-3 rounded border border-slate-600 p-4">
          <h2 className="font-semibold">Account details</h2>
          <p>{[selected.first_name,selected.last_name].filter(Boolean).join(' ')} · {selected.email}</p>
          <label className="block text-sm">Account type
            <input readOnly value="Checking" className="mt-1 w-full rounded border border-slate-600 bg-slate-900 px-3 py-2"/>
          </label>
          <label className="block text-sm">Currency
            <select value={currency} onChange={e=>setCurrency(e.target.value)} className="mt-1 w-full rounded border border-slate-600 bg-slate-900 px-3 py-2">
              <option value="USD">USD — US Dollar</option>
            </select>
          </label>
          <button type="button" disabled={busy} onClick={()=>void createAccount()} className="rounded bg-[#C9A227] px-5 py-3 font-semibold text-[#07142D] disabled:opacity-50">{busy ? 'Creating…' : 'Create checking account'}</button>
        </div>}
        {created && <div role="status" className="rounded border border-emerald-700 bg-emerald-950 p-4">
          <h2 className="font-semibold text-emerald-300">Account created</h2>
          <p>Account number: <strong>{created.account_number}</strong></p>
          <p>Type: Checking · Currency: {created.currency} · Opening balance: 0.00 {created.currency}</p>
          <p className="mt-2 text-sm text-slate-300">The account opening has been recorded in the administrative audit log. Funding is a separate operation and is not included here.</p>
        </div>}
        {error && <p role="alert" className="text-amber-300">{error}</p>}
      </>}
    </section>
  </AdminLayout>
}
