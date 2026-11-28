import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ROUTES } from '@/constants/routes'
import { finishGithubSignIn } from '@/lib/githubOAuthClient'
import type { GithubResult } from '@/lib/githubOAuth'
import { AuthCard } from './AuthCard'

const messages = {
  denied: 'GitHub authorization was cancelled or denied.',
  invalid: 'This GitHub authorization is invalid or has expired.',
  profile: 'GitHub verified your sign-in, but we could not prepare your member profile. Contact support if this continues.',
  session: 'We could not start your member session.',
}

export function GithubCallbackPage() {
  const [status, setStatus] = useState<GithubResult | 'loading'>('loading')
  const navigate = useNavigate()
  useEffect(() => {
    let active = true
    void finishGithubSignIn().then(result => {
      if (!active) return
      if (result === 'success' || result === 'incomplete') {
        navigate(result === 'incomplete' ? ROUTES.PROFILE : ROUTES.DASHBOARD, { replace: true })
      } else setStatus(result)
    })
    return () => { active = false }
  }, [navigate])

  return <AuthCard eyebrow="Member access" title="GitHub sign-in" subtitle="Return securely to your EVERMONT member account.">
    {status === 'loading' || status === 'success' || status === 'incomplete'
      ? <p role="status" className="text-sm text-slate-700">Finishing GitHub sign-in…</p>
      : <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">
        <p>{messages[status]}</p>
        <Link className="mt-2 inline-block font-semibold text-[#0504AA] underline" to={ROUTES.LOGIN}>Back to sign in</Link>
      </div>}
  </AuthCard>
}
