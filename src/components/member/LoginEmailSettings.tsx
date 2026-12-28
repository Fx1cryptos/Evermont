import { useRef, useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { useAuth } from '@/contexts/AuthContext'
import { captureAttempt, submissionGate } from '@/lib/authAttempt'
import { EmailChangeError, requestEmailChange } from '@/lib/settingsEmail'
import { privatePasswordAuth, supabase } from '@/lib/supabase'

export function LoginEmailSettings() {
  const {user}=useAuth()
  const [email,setEmail]=useState('')
  const [password,setPassword]=useState('')
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const [failure,setFailure]=useState('')
  const gate=useRef(submissionGate())
  const account=useSWR(user?['settings-login-email',user.id]:null,async ([,owner])=>{
    const {data,error}=await supabase.auth.getUser()
    if(error||data.user?.id!==owner) throw Error('Email status unavailable.')
    return data.user
  })
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || !gate.current.begin()) return
    setBusy(true); setNotice(''); setFailure('')
    let verifier:ReturnType<typeof privatePasswordAuth>|undefined
    try {
      verifier=privatePasswordAuth()
      await requestEmailChange(supabase.auth,verifier,user.id,email,password,captureAttempt().current)
      setNotice('Email change requested. Check both your current and new inboxes for confirmation links. Your sign-in address remains unchanged until verification completes.')
      setEmail('')
      void account.mutate()
    } catch (err) {
      setFailure(err instanceof EmailChangeError ? err.message : 'Could not request a sign-in email change.')
    } finally {
      setPassword('')
      try { await verifier?.dispose() } finally { gate.current.end();setBusy(false) }
    }
  }
  return <section aria-labelledby="login-email-heading" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
    <h2 id="login-email-heading" className="font-semibold text-[#0504AA]">Sign-in email</h2>
    <p className="mt-2 text-sm text-slate-600">Your account has one authentication email. Changing it requires confirmation from the authentication provider.</p>
    {account.error ? <p className="mt-3 text-sm" role="alert">Sign-in email status unavailable. <button type="button" className="underline" onClick={()=>void account.mutate()}>Retry</button></p> : account.isLoading ? <p className="mt-3 text-sm" role="status">Checking email status…</p> : account.data && <dl className="mt-3 space-y-2 break-words text-sm">
      <div><dt className="font-semibold">Current authentication email</dt><dd>{account.data.email || 'Unavailable'}{account.data.email && (account.data.email_confirmed_at?' · Verified':' · Verification not confirmed')}</dd></div>
      {account.data.new_email && <div><dt className="font-semibold">Pending verification</dt><dd>{account.data.new_email}</dd></div>}
    </dl>}
    <form className="mt-5 grid gap-4" onSubmit={submit}>
      <label className="grid gap-1 text-sm font-semibold">New sign-in email<input value={email} onChange={e=>setEmail(e.target.value)} required type="email" autoComplete="email" maxLength={254} className="rounded-xl border p-3 font-normal" /></label>
      <label className="grid gap-1 text-sm font-semibold">Confirm your current password<input value={password} onChange={e=>setPassword(e.target.value)} required type="password" autoComplete="current-password" className="rounded-xl border p-3 font-normal" /></label>
      <button type="submit" disabled={busy || !account.data || !!account.error} className="justify-self-start rounded-xl bg-[#0504AA] px-4 py-2 font-semibold text-white disabled:opacity-60">{busy?'Verifying…':'Request sign-in email change'}</button>
    </form>
    {notice && <p className="mt-4 text-sm" role="status">{notice}</p>}
    {failure && <p className="mt-4 text-sm text-red-700" role="alert">{failure}</p>}
  </section>
}
