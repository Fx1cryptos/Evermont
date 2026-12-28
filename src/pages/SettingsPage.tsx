import {supabase} from '@/lib/supabase'
import { ContactEmailSettings } from '@/components/member/ContactEmailSettings'
import React, { useRef, useState } from 'react'
import { submissionGate } from '@/lib/authAttempt'
import { LoginEmailSettings } from '@/components/member/LoginEmailSettings'
import { LockKeyhole, ShieldCheck } from 'lucide-react'
import { PortalShell, SupportCard } from '@/components/member/PortalShell'
import { useAuth } from '@/contexts/AuthContext'
import { passwordChangeIssue, strongPasswordIssue } from '@/utils/validation'

export const SettingsPage: React.FC = () => {
  const { user, updatePassword, signOut, adminRole, adminRoleUnavailable } = useAuth()
  const [pending,setPending] = useState(false)
  const [feedback,setFeedback] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [code,setCode] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)
  const submission = useRef(submissionGate())
  const [visible, setVisible] = useState(false)
  const [saving, setSaving] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setMessage('')
    setIsError(false)
    const passwordError = passwordChangeIssue(currentPassword,next,confirm)
    if (passwordError) {
      setMessage(passwordError)
      setIsError(true)
      return
    }

    if (!submission.current.begin()) return
    setSaving(true)
    try {
      await updatePassword(currentPassword, next, code)
      setMessage('Password updated. Use your new password next time you sign in.')
      setNext('')
      setConfirm('')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'We could not update your password. Verify your current password and try again.')
      setIsError(true)
    } finally {
      setCode('')
      setCurrentPassword('')
      setVisible(false)
      submission.current.end()
      setSaving(false)
    }
  }

  return (
    <PortalShell title="Account Settings" eyebrow="Preferences and security">
      <div className="mt-7 grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-blue-50 p-3 text-[#0504AA]"><LockKeyhole className="size-5" aria-hidden="true" /></div>
              <div>
                <h2 className="font-semibold">Change password</h2>
                <p className="text-sm text-slate-500">Verify your identity before choosing a new password.</p>
              </div>
            </div>
            <form onSubmit={submit} className="mt-6 grid gap-4 sm:max-w-lg">
              <label htmlFor="current-password" className="text-sm font-semibold">Current password
                <input id="current-password" required autoComplete="current-password" type={visible ? 'text' : 'password'} value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-[#0504AA]" />
              </label>
              <label htmlFor="new-password" className="text-sm font-semibold">New password
                <input id="new-password" required autoComplete="new-password" type={visible ? 'text' : 'password'} value={next} onChange={event => setNext(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-[#0504AA]" />
              </label>
              <label htmlFor="confirm-password" className="text-sm font-semibold">Confirm new password
                <input id="confirm-password" required autoComplete="new-password" type={visible ? 'text' : 'password'} value={confirm} onChange={event => setConfirm(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-[#0504AA]" />
              </label>
              <label className="text-sm font-semibold">Authenticator code (if enrolled)
                <input type="text" autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={code} onChange={event=>setCode(event.target.value)} className="mt-2 block w-full rounded-xl border px-4 py-3" />
              </label>
              <button type="button" aria-pressed={visible} className="justify-self-start text-sm font-semibold text-[#0504AA] underline" onClick={()=>setVisible(!visible)}>{visible?'Hide passwords':'Show passwords'}</button>
              <p className="text-sm text-slate-600" aria-live="polite">{next ? strongPasswordIssue(next) || 'Meets the portal password rules.' : 'Use at least eight characters, including uppercase, lowercase and a number.'}</p>
              {message && <p role={isError ? 'alert' : 'status'} className={`rounded-xl p-3 text-sm ${isError ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>{message}</p>}
              <button type="submit" disabled={saving} className="w-fit rounded-xl bg-[#0504AA] px-5 py-3 font-semibold text-white disabled:opacity-60">{saving ? 'Verifying...' : 'Update password'}</button>
            </form>
          </section>
          <LoginEmailSettings key={user?.id} />
          <ContactEmailSettings />
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 size-5 text-[#0504AA]" aria-hidden="true" />
              <div>
                <h2 className="font-semibold">Account security</h2>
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
