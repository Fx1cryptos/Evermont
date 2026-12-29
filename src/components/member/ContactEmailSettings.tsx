import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react'
import useSWR from 'swr'
import { useAuth } from '@/contexts/AuthContext'
import { supportRequest } from '@/services/adminSupportRequest'

type Contact = {delivery:'sending'|'sent'|'failed'|'verified';attempt_id:string;attempted_at:string;id:string;email:string;verified_at:string|null;primary_contact:boolean;expires_at:string|null}
type Sensitive = {action:'primary'|'remove'; id:string} | {action:'default'}

export function useContactEmails() {
  const {user}=useAuth()
  return useSWR(user ? ['member-contact-emails',user.id] : null, ([,owner])=>
    supportRequest<{rows:Contact[]}>('/api/member-contacts',{},owner))
}

export function ContactEmailSettings() {
  const {user}=useAuth()
  const contacts=useContactEmails()
  const [email,setEmail]=useState('')
  const [code,setCode]=useState('')
  const [password,setPassword]=useState('')
  const [confirmation,confirm]=useState<Sensitive|null>(null)
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const [error,setError]=useState('')
  const submitting=useRef(false)
  useEffect(()=>{
    const match=/^#contact-verification=([a-f0-9]{64})$/.exec(window.location.hash)
    if (!match) return
    setCode(match[1])
    window.history.replaceState(window.history.state,'',window.location.pathname+window.location.search)
  },[])
  async function submit(event:FormEvent | MouseEvent, body:Record<string,string>, success:string) {
    event.preventDefault()
    if(submitting.current) return
    submitting.current=true; setBusy(true);setNotice('');setError('')
    try {
      if (!user) throw new Error('Sign in again.')
      await supportRequest('/api/member-contacts',{method:'POST',body:JSON.stringify(body)},user.id)
      setNotice(success)
      if(body.action==='verify') setCode('')
      if(body.action==='request') setEmail('')
      confirm(null)
    } catch (err) {
      setError(err instanceof Error?err.message:'The contact action could not be confirmed.')
    } finally {
      void contacts.mutate()
      setPassword('')
      submitting.current=false
      setBusy(false)
    }
  }
  function stage(change:Sensitive) {setPassword('');confirm(change);setNotice('');setError('')}
  const rows=contacts.error?[]:contacts.data?.rows??[]
  return <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" aria-labelledby="contacts-heading">
    <h2 id="contacts-heading" className="font-semibold text-[#0504AA]">Secondary contact emails</h2>
    <p className="text-sm text-slate-600">Verified contact emails can be selected as your preferred contact address. They cannot be used to sign in or recover your account.</p>
    {contacts.error ? <p role="alert" className="text-sm">Contact addresses are unavailable. <button type="button" className="underline" onClick={()=>void contacts.mutate()}>Retry</button></p>
      : contacts.isLoading ? <p role="status" className="text-sm">Loading addresses…</p> : <>
        {rows.length? <ul className="divide-y">{rows.map(row=><li key={row.id} className="space-y-2 py-3">
          <p className="break-words font-medium">{row.email}</p>
          <p className="text-sm text-slate-600">{row.verified_at?(row.primary_contact?'Verified · Primary contact':'Verified'):row.delivery==='failed'?'Delivery failed':row.delivery==='sending'?'Delivery unconfirmed':row.expires_at && Date.parse(row.expires_at)<=Date.now()?'Expired':'Pending verification'}{!row.verified_at && row.expires_at && ` · Code expires ${new Date(row.expires_at).toLocaleString()}`}</p>
          <div className="flex flex-wrap gap-3 text-sm text-[#0504AA]">
            {!row.verified_at && <button type="button" disabled={busy} className="underline" onClick={event=>void submit(event,{action:'retry',email:row.email,id:row.attempt_id},'New verification sent. Use only the latest code.')}>Resend after one minute</button>}
            {row.verified_at && !row.primary_contact && <button type="button" disabled={busy} onClick={()=>stage({action:'primary',id:row.id})} className="underline">Set as primary contact</button>}
            <button type="button" disabled={busy} onClick={()=>stage({action:'remove',id:row.id})} className="underline">Remove address</button>
          </div>
        </li>)}</ul>:<p className="text-sm text-slate-600">No secondary contact addresses.</p>}
        {rows.some(row=>row.primary_contact)?<button type="button" disabled={busy} className="text-sm font-semibold text-[#0504AA] underline" onClick={()=>stage({action:'default'})}>Use sign-in email as primary contact</button>
          : <p className="text-sm text-slate-600">Your sign-in email is the primary contact.</p>}
      </>}
    {confirmation && <form className="grid gap-2 rounded-xl border p-3" onSubmit={event=>void submit(event,{...confirmation,password},'Contact preference saved.')}>
      <label className="grid gap-1 text-sm">Confirm {confirmation.action==='remove'?'address removal':'the primary contact change'} with your current password<input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} className="rounded-lg border p-2" /></label>
      <div className="flex gap-3 text-sm"><button type="submit" disabled={busy} className="rounded-lg bg-[#0504AA] px-3 py-2 text-white">Confirm change</button><button type="button" disabled={busy} onClick={()=>{confirm(null);setPassword('')}}>Cancel</button></div>
    </form>}
    <form className="grid gap-2" onSubmit={event=>void submit(event,{action:'request',email},'Verification email sent. Use the link or enter the code below.')}>
      <label className="grid gap-1 text-sm font-semibold">Add contact email<input required type="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} className="rounded-xl border p-3 font-normal" /></label>
      <button disabled={busy} type="submit" className="justify-self-start rounded-xl bg-[#0504AA] px-4 py-2 text-sm font-semibold text-white">Send verification</button>
    </form>
    <form className="grid gap-2" onSubmit={event=>void submit(event,{action:'verify',code:code.trim()},'Contact email verified.')}>
      <label className="grid gap-1 text-sm font-semibold">Verification code<input required maxLength={64} autoComplete="off" value={code} onChange={e=>setCode(e.target.value)} className="rounded-xl border p-3 font-normal" /></label>
      <button disabled={busy} type="submit" className="justify-self-start rounded-xl border border-[#0504AA] px-4 py-2 text-sm font-semibold text-[#0504AA]">Verify address</button>
    </form>
    {busy && <p role="status" className="text-sm">Saving contact change…</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
  </section>
}
