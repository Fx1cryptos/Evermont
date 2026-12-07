import React, { useState } from 'react'
import { supabase, privatePasswordAuth } from '@/lib/supabase'
import { requestEmailChange } from '@/lib/settingsEmail'
import { captureAttempt } from '@/lib/authAttempt'
import { LockKeyhole, ShieldCheck } from 'lucide-react'
import { PortalShell, SupportCard } from '@/components/member/PortalShell'
import { useAuth } from '@/contexts/AuthContext'
import { strongPasswordIssue } from '@/utils/validation'

export const SettingsPage: React.FC = () => {
  const { updatePassword, user, signOut, adminRole, adminRoleUnavailable } = useAuth()
  const [currentPassword, setCurrentPassword] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)
  const [saving, setSaving] = useState(false)

  const [email,setEmail] = useState('')
  const [emailPassword,setEmailPassword] = useState('')
  const [pending,setPending] = useState(false)
  const [feedback,setFeedback] = useState('')
  async function changeEmail(event:React.FormEvent) {
    event.preventDefault()
    if (!user || pending) return
    setPending(true); setFeedback('')
    try {
      const verifier = privatePasswordAuth()
      try { await requestEmailChange(supabase.auth,verifier,user.id,email,emailPassword,captureAttempt().current) } finally { await verifier.dispose(); setEmailPassword('') }
      setEmail(''); setFeedback('Request accepted. Follow the confirmation instructions sent by email. Check both your current and new inboxes.')
    } catch (e) { setFeedback(e instanceof Error ? e.message : 'Email change request failed.') }
    finally { setPending(false) }
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setMessage('')
    setIsError(false)
    if (!currentPassword) {
      setMessage('Enter your current password to verify your identity.')
      setIsError(true)
      return
    }
    const passwordError = strongPasswordIssue(next)
    if (passwordError) {
      setMessage(passwordError)
      setIsError(true)
      return
    }
    if (next !== confirm) {
      setMessage('New passwords do not match.')
      setIsError(true)
      return
    }

    setSaving(true)
    try {
      await updatePassword(currentPassword, next)
      setMessage('Password updated successfully.')
      setCurrentPassword('')
      setNext('')
      setConfirm('')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'We could not update your password. Verify your current password and try again.')
      setIsError(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <PortalShell title="Settings" eyebrow="Preferences and security">
      <div className="mt-7 grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-blue-50 p-3 text-[#080A9F]"><LockKeyhole className="size-5" aria-hidden="true" /></div>
              <div>
                <h2 className="font-semibold">Change password</h2>
                <p className="text-sm text-slate-500">Verify your identity before choosing a new password.</p>
              </div>
            </div>
            <form onSubmit={submit} className="mt-6 grid gap-4 sm:max-w-lg">
              <label htmlFor="current-password" className="text-sm font-semibold">Current password
                <input id="current-password" required autoComplete="current-password" type="password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-[#080A9F]" />
              </label>
              <label htmlFor="new-password" className="text-sm font-semibold">New password
                <input id="new-password" required autoComplete="new-password" type="password" value={next} onChange={event => setNext(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-[#080A9F]" />
              </label>
              <label htmlFor="confirm-password" className="text-sm font-semibold">Confirm new password
                <input id="confirm-password" required autoComplete="new-password" type="password" value={confirm} onChange={event => setConfirm(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-[#080A9F]" />
              </label>
              {message && <p role={isError ? 'alert' : 'status'} className={`rounded-xl p-3 text-sm ${isError ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>{message}</p>}
              <button type="submit" disabled={saving} className="w-fit rounded-xl bg-[#080A9F] px-5 py-3 font-semibold text-white disabled:opacity-60">{saving ? 'Verifying...' : 'Update password'}</button>
            </form>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 size-5 text-[#080A9F]" aria-hidden="true" />
              <div>
                <h2 className="font-semibold">Sign-in email</h2>
                <form onSubmit={changeEmail} className="my-4 grid gap-3">
                  <label>New email address<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 block w-full rounded-xl border p-3"/></label>
                  <label>Current password<input type="password" autoComplete="current-password" required value={emailPassword} onChange={e=>setEmailPassword(e.target.value)} className="mt-2 block w-full rounded-xl border p-3"/></label>
                  <button disabled={pending} className="rounded-xl bg-[#080A9F] p-3 text-white">{pending?'Requesting…':'Request email change'}</button>
                </form>
                {!adminRole && !adminRoleUnavailable && import.meta.env.VITE_MEMBER_USERNAME_SYNC === 'true' && <button disabled={pending} className="underline" onClick={async()=>{
                  setPending(true)
                  try {
                    const {error,data} = await supabase.rpc('sync_confirmed_member_username')
                    setFeedback(error ? 'Username synchronization unavailable.' : data ? 'Username synchronized to your confirmed sign-in email.' : 'No approved username change is pending.')
                  } catch {setFeedback('Username synchronization unavailable.')} finally {setPending(false)}
                }}>Sync approved profile username</button>}
                <p role="status">{feedback}</p>
                <button type="button" className="my-2 underline" onClick={()=>void signOut().catch(()=>setFeedback('Sign out failed. Please retry.'))}>Sign out of Evermont</button>
                <p className="mt-1 text-sm leading-6 text-slate-500">Use a unique password and sign out when using a shared device.</p>
              </div>
            </div>
          </section>
        </div>
        <SupportCard />
      </div>
    </PortalShell>
  )
}
