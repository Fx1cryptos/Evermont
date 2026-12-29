import {matchesEmailChange,pendingEmailChange} from '@/lib/settingsEmail'
import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { authLinkMessage, githubCallback, passwordLink, useAuthLink } from '@/lib/authCallback'
import { ROUTES } from '@/constants/routes'
import { GithubCallbackPage } from './GithubCallbackPage'
import { AuthCard } from './AuthCard'

type Status = 'pending' | 'working' | 'confirmed' | 'error' | 'idle'

/** Landing page for the signup confirmation redirect. */
const EmailConfirmation: React.FC = () => {
  const navigate = useNavigate()
  const authLink = useAuthLink()
  const [params] = useSearchParams()
  const changing = params.get('intent') === 'email-change' || authLink.type === 'email_change'
  const [status, setStatus] = useState<Status>('working')
  const [detail, setDetail] = useState<string | null>(null)

  useEffect(() => {
    if (passwordLink) {
      navigate(ROUTES.RESET_PASSWORD, { replace: true })
      return
    }
    if (authLink.hasError) {
      setStatus('error')
      setDetail(authLinkMessage(authLink))
      return
    }
    const awaitingSession = changing || authLink.hasCode || authLink.hasAccessToken || Boolean(authLink.type)
    if (!awaitingSession) {
      setStatus('idle')
      return
    }

    let active = true
    void supabase.auth.initialize().then(async (result) => {
      if (!active) return
      if (result.error) {
        setStatus('error')
        setDetail(authLinkMessage(authLink))
        return
      }
      const { data: sessionData } = await supabase.auth.getSession()
      if (!active) return
      if (!sessionData.session) {
        setStatus('error')
        setDetail(changing ? 'Sign in with your verified email address to check whether the change completed.' : authLinkMessage(authLink))
        return
      }
      if (changing) {
        const {data,error}=await supabase.auth.getUser()
        if (!active) return
        if (!error && await pendingEmailChange(sessionData.session.user.id,data.user)) {
          const status=await supabase.rpc('login_email_status',{p_member:sessionData.session.user.id})
          if (!active) return
          if (!status.error && status.data?.state==='pending') {
            setStatus('pending')
            return
          }
        }
        if (error || !await matchesEmailChange(sessionData.session.user.id,data.user)) {
          setStatus('error')
          setDetail('We could not confirm this change in this browser. Check both inboxes and verify the sign-in address in Settings.')
          return
        }
      }
      if (!active) return
      setStatus('confirmed')
    }).catch(() => {
      if (!active) return
      setStatus('error')
      setDetail('Connection failed. Check your internet connection and open the link again.')
    })

    return () => { active = false }
  }, [authLink, navigate, changing])

  return (
    <AuthCard eyebrow="Email verification" title={status === 'confirmed' ? 'Email confirmed' : 'Confirm your email'} subtitle="This page opens from the verification link we email you.">
      {status === 'pending' && <div className="text-sm text-slate-700" role="status">
        <p>Your email change is still pending. Check both inboxes for the remaining confirmation link. Your current address is still active.</p>
        <Link className="underline" to={ROUTES.SETTINGS}>Review request in Account Settings</Link>
      </div>}
      {status === 'working' && <p className="text-sm text-slate-600">Confirming your email…</p>}
      {status === 'confirmed' && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <p>{changing ? 'Your sign-in email changed. Use the new address the next time you sign in.' : 'Your email is confirmed. You can continue to your member account.'}</p>
          <Link to={changing ? ROUTES.SETTINGS : ROUTES.DASHBOARD} className="mt-3 inline-block font-semibold text-[#0504AA] hover:text-[#C9A227]">Continue</Link>
        </div>
      )}
      {status === 'error' && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p>{detail}</p>
          <Link to={changing ? ROUTES.SETTINGS : ROUTES.REGISTER} className="mt-3 inline-block font-semibold text-[#0504AA]">{changing ? 'Return to settings' : 'Back to create account'}</Link>
        </div>
      )}
      {status === 'idle' && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <p>Open the verification link in your email to confirm your address.</p>
          <Link to={ROUTES.LOGIN} className="mt-3 inline-block font-semibold text-[#0504AA]">Back to sign in</Link>
        </div>
      )}
    </AuthCard>
  )
}

export const EmailConfirmedPage = () => githubCallback ? <GithubCallbackPage /> : <EmailConfirmation />

export default EmailConfirmedPage
