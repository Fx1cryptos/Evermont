import {useState, type FormEvent} from 'react'
import {supabase} from '@/lib/supabase'
import {verifyStaffFactor} from '@/lib/staffVerification'

export function LoginRecoveryReview({member}:{member:string}) {
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  async function review(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form=event.currentTarget
    const data=new FormData(form)
    if(busy || !window.confirm('Record this final review decision and notify the member?')) return
    setBusy(true)
    setNotice('')
    try {
      await verifyStaffFactor(String(data.get('code')).trim())
      const result=await supabase.rpc('review_login_recovery',{
        p_member:member,p_ticket:data.get('ticket'),p_evidence:data.get('evidence'),
        p_verified:data.get('decision')==='verified'
      })
      if(result.error || result.data!==true) throw Error()
      form.reset()
      setNotice('Review recorded. The sign-in email has not changed.')
    } catch {
      setNotice('Decision not confirmed. Verify MFA, case ownership and whether this case was already reviewed.')
    } finally {
      (form.elements.namedItem('code') as HTMLInputElement).value=''
      setBusy(false)
    }
  }
  return <details className="private-surface p-5">
    <summary className="cursor-pointer font-semibold">Sign-in email recovery review</summary>
    <p className="my-3 text-sm">Check independent identity evidence under the approved recovery procedure. Chat messages alone are insufficient. Record only the evidence reference. Approval permits escalation only.</p>
    <form onSubmit={review}><fieldset disabled={busy} className="grid gap-3 text-sm">
      <label>Member support case UUID<input className="block w-full rounded border p-2" name="ticket" required /></label>
      <label>Identity review record UUID<input className="block w-full rounded border p-2" name="evidence" required /></label>
      <label>Verification outcome<select name="decision" className="block w-full rounded border p-2" required defaultValue="">
        <option value="">Choose outcome</option><option value="failed">Unable to verify</option>
        <option value="verified">Independently verified — approve escalation</option>
      </select></label>
      <label>Authenticator code if required<input className="block rounded border p-2" name="code" inputMode="numeric" autoComplete="one-time-code" /></label>
      <button className="rounded bg-[#0504AA] p-2 text-white">Record decision</button>
    </fieldset></form>
    <p role="status">{notice}</p>
  </details>
}
