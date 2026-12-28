import { Link } from 'react-router-dom'
import { ROUTES } from '@/constants/routes'
import { confirmPasswordFactor, PasswordChangeError } from '@/lib/settingsPassword'
import { useRef, useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { useAuth } from '@/contexts/AuthContext'
import { captureAttempt, submissionGate } from '@/lib/authAttempt'
import { confirmedAddress, maskedLogin, EmailChangeError, requestEmailChange } from '@/lib/settingsEmail'
import { privatePasswordClient, supabase } from '@/lib/supabase'

export function LoginEmailSettings() {
  const {user}=useAuth()
  const [email,setEmail]=useState('')
  const [confirmation,setConfirmation]=useState('')
  const [code,setCode]=useState('')
  const [password,setPassword]=useState('')
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const [failure,setFailure]=useState('')
  const gate=useRef(submissionGate())
  const account=useSWR(user?['settings-login-email',user.id]:null,async ([,owner])=>{
    const {data,error}=await supabase.auth.getUser()
    if(error||data.user?.id!==owner) throw Error('Email status unavailable.')
    const status=await supabase.rpc('login_email_status',{p_member:owner})
    if(status.error || !status.data) throw Error('Email status unavailable.')
    return {...data.user,request:status.data as {id:string;state:string}}
  })
  async function cancel() {
    if(!user || !account.data || !window.confirm('Cancel this email change and block its confirmation links?') || !gate.current.begin()) return
    setBusy(true);setFailure('');setNotice('')
    try {
      const result=await supabase.rpc('cancel_login_email',{p_request:account.data.request.id})
      if(result.error || result.data!==true) throw Error()
      setNotice('Email change cancelled. Sign in with your existing address.')
    } catch { setFailure('Could not confirm cancellation. Refresh your email status before retrying.') }
    finally { void account.mutate(); gate.current.end();setBusy(false) }
  }
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || !gate.current.begin()) return
    setBusy(true); setNotice(''); setFailure('')
    let verifier:ReturnType<typeof privatePasswordClient>|undefined
    try {
      const target=confirmedAddress(email,confirmation)
      const client=privatePasswordClient()
      verifier=client
      const {current}=captureAttempt()
      await requestEmailChange(supabase.auth,client.auth,user.id,target,password,current,async(identity,address)=>{
        await confirmPasswordFactor(client.auth,identity,code)
        if(!current()) throw new EmailChangeError('Session changed. Sign in again.')
        const result=await client.rpc('prepare_login_email',{p_address:address})
        if(result.error?.code==='PT429') throw new EmailChangeError('Please wait before requesting another change.')
        if(result.error || !result.data) throw new EmailChangeError('Unable to authorize this change. Refresh your status or request identity review.')
      })
      setNotice('Email change requested. Check both your current and new inboxes for confirmation links. Your sign-in address remains unchanged until verification completes.')
      setEmail(''); setConfirmation('')
    } catch (err) {
      setFailure(err instanceof EmailChangeError || err instanceof PasswordChangeError ? err.message : 'Could not request a sign-in email change.')
    } finally {
      setPassword('');setCode('')
      void account.mutate()
      try { await verifier?.auth.dispose() } finally { gate.current.end();setBusy(false) }
    }
  }
  return <section aria-labelledby="login-email-heading" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
    <p className="text-sm text-slate-600">Personal Information</p>
    <h2 id="login-email-heading" className="font-semibold text-[#0504AA]">Change Email Address</h2>
    <p className="mt-2 text-sm text-slate-600">Your account has one authentication email. Changing it requires confirmation from the authentication provider.</p>
    {account.error ? <p className="mt-3 text-sm" role="alert">Sign-in email status unavailable. <button type="button" className="underline" onClick={()=>void account.mutate()}>Retry</button></p> : account.isLoading ? <p className="mt-3 text-sm" role="status">Checking email status…</p> : account.data && <dl className="mt-3 space-y-2 break-words text-sm">
      <div><dt className="font-semibold">Current authentication email</dt><dd>{maskedLogin(account.data.email)}{account.data.email && (account.data.email_confirmed_at?' · Verified':' · Verification not confirmed')}</dd></div>
      {account.data.request.state==="pending" && <div><dt className="font-semibold">Pending verification</dt><dd>{maskedLogin(account.data.new_email)} <button type="button" disabled={busy} className="underline" onClick={cancel}>Cancel request</button></dd></div>}
    </dl>}
    {account.data?.request.state==='cancelled' && <p className="mt-2 text-sm">Previous request cancelled. Disregard its links.</p>}
    {account.data?.request.state==='confirmed' && <p className="mt-2 text-sm" role="status">Email change confirmed. Use your verified address to sign in.</p>}
    {account.data?.request.state!=='pending' && <form className="mt-5 grid gap-4" onSubmit={submit}>
      <label className="grid gap-1 text-sm font-semibold">New sign-in email<input value={email} onChange={e=>setEmail(e.target.value)} required type="email" autoComplete="email" maxLength={254} className="rounded-xl border p-3 font-normal" /></label>
      <label className="grid gap-1 text-sm font-semibold">Confirm new email<input value={confirmation} onChange={e=>setConfirmation(e.target.value)} required type="email" autoComplete="off" maxLength={254} className="rounded-xl border p-3 font-normal" /></label>
      <label className="grid gap-1 text-sm font-semibold">Authenticator code (if enrolled)<input value={code} onChange={e=>setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="rounded-xl border p-3 font-normal" /></label>
      <label className="grid gap-1 text-sm font-semibold">Confirm your current password<input value={password} onChange={e=>setPassword(e.target.value)} required type="password" autoComplete="current-password" className="rounded-xl border p-3 font-normal" /></label>
      <button type="submit" disabled={busy || !account.data || !!account.error} className="justify-self-start rounded-xl bg-[#0504AA] px-4 py-2 font-semibold text-white disabled:opacity-60">{busy?'Verifying…':'Request sign-in email change'}</button>
    </form>}
    <p className="mt-4 text-sm">Lost your old inbox or unable to verify? <Link className="underline" to={ROUTES.SUPPORT}>Open a private identity review case</Link> and request login email recovery. Never send passwords, codes or identity documents in chat.</p>
    {notice && <p className="mt-4 text-sm" role="status">{notice}</p>}
    {failure && <p className="mt-4 text-sm text-red-700" role="alert">{failure}</p>}
  </section>
}
