import { useRef, useState, type FormEvent } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useSWRConfig } from 'swr'
import { verifyStaffFactor } from '@/lib/staffVerification'
import { supportRequest } from '@/services/adminSupportRequest'

export function MemberCreditsPanel({member}: {member:string}) {
  const {user}=useAuth()
  const {mutate}=useSWRConfig()
  const [operation,setOperation]=useState('issue')
  const [units,setUnits]=useState('')
  const [reason,setReason]=useState('')
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const [error,setError]=useState('')
  const request=useRef<{id:string;draft:string}|null>(null)
  const code=useRef<HTMLInputElement>(null)
  const sending=useRef(false)
  async function post(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const amount=Number(units)
    if (!user || sending.current || !Number.isSafeInteger(amount) || !amount || !reason.trim()) return
    if (!window.confirm('Confirm this internal credit operation?')) return
    const draft=JSON.stringify([member,operation,amount,reason.trim()])
    if (request.current?.draft!==draft) request.current={id:crypto.randomUUID(),draft}
    sending.current=true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const otp=code.current?.value.trim() ?? ''
      if (code.current) code.current.value=''
      await verifyStaffFactor(otp)
      const result=await supportRequest<{changed:boolean}>('/api/admin-center?view=credits&action=post',{
        method:'POST',body:JSON.stringify({member,operation,units:amount,reason:reason.trim(),request:request.current.id}),
      },user.id)
      setNotice(result.changed?'Credit entry posted.':'This credit entry was already posted.')
      void mutate(key=>Array.isArray(key) && key[0]==='operations-report' && typeof key[2]==='string'
        && new URLSearchParams(key[2].split('?')[1]).get('view')==='credits').catch(()=>undefined)
      request.current=null
      setUnits('')
      setReason('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to confirm the credit entry. Retry the same values before submitting a new entry.')
    } finally {
      sending.current=false
      setBusy(false)
    }
  }
  return <section className="rounded-2xl border bg-white p-5" aria-labelledby="member-credits">
    <h2 id="member-credits" className="text-lg font-bold text-[#0504AA]">Evermont Credits</h2>
    <p className="mt-2 text-sm text-slate-600">Post internal units for this member. This does not change funded balances.</p>
    <form className="mt-4" onSubmit={post}><fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1 text-sm">Operation<select className="rounded-lg border p-2" value={operation} onChange={e=>setOperation(e.target.value)}>
        <option value="issue">Issue</option><option value="adjust">Adjust</option><option value="revoke">Revoke</option>
      </select></label>
      <label className="grid gap-1 text-sm">Units (negative to subtract)<input className="rounded-lg border p-2" required type="number" min={-1000000} max={1000000} step={1} value={units} onChange={e=>setUnits(e.target.value)}/></label>
      <label className="grid gap-1 text-sm sm:col-span-2">Reason<textarea className="rounded-lg border p-2" required maxLength={300} value={reason} onChange={e=>setReason(e.target.value)}/></label>
      <label className="grid gap-1 text-sm">Authenticator code (if not already verified)
        <input ref={code} className="rounded-lg border p-2" type="password" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" />
      </label>
      <button type="submit" className="justify-self-start rounded-xl bg-[#0504AA] px-4 py-2 font-semibold text-white">{busy?'Posting…':'Review credit operation'}</button>
    </fieldset></form>
    {notice&&<p className="mt-3" role="status">{notice}</p>}
    {error&&<p className="mt-3" role="alert">{error}</p>}
  </section>
}
