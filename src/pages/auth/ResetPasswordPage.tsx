import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import { PasswordChangeError, confirmPasswordFactor, passwordError } from '@/lib/settingsPassword'
import { captureAttempt } from '@/lib/authAttempt'
import { getRecoveryAuth, supabase } from '@/lib/supabase'
import { authLinkMessage, passwordLink, useAuthLink } from '@/lib/authCallback'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ROUTES } from '@/constants/routes'
import { strongPasswordIssue } from '@/utils/validation'
import { AuthCard } from './AuthCard'

type Status = 'working' | 'ready' | 'missing' | 'error' | 'done'

/** Landing page for the password-recovery redirect from resetPasswordForEmail. */
export const ResetPasswordPage: React.FC = () => {
  const authLink = useAuthLink()
  const [status, setStatus] = useState<Status>('working')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const pending = useRef(false)
  const elevated = useRef<string>()
  const [needsCode, setNeedsCode] = useState(false)
  const [code, setCode] = useState('')
  const [recipient, setRecipient] = useState<string | null>(null)

  const mounted = useRef(false)
  const guard = useRef<ReturnType<typeof captureAttempt> | null>(null)
  useEffect(() => {
    if (!passwordLink) { setStatus('missing'); return }
    const link = passwordLink
    const attempt = captureAttempt()
    guard.current = attempt
    mounted.current = true
    const fail = () => {
      attempt.cancel()
      link.finish()
      setError('Your recovery session changed. Request a fresh link.')
      setStatus('error')
    }
    let initial: string | null | undefined
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const id = session?.user.id ?? null
      if (event === 'SIGNED_OUT' || (initial !== undefined && id !== initial) || !attempt.current()) fail()
      initial = id
    })
    void (async () => {
      const recovery = getRecoveryAuth()
      const id = await link.verify(recovery)
      const current = await recovery.getSession()
      const portal = await supabase.auth.getSession()
      if (portal.error || (portal.data.session && portal.data.session.user.id !== id) || !attempt.current() || current.error || !link.matchesSession(current.data.session?.access_token) ||
          current.data.session?.user.id !== id || (initial && initial !== id)) throw Error('Recovery session changed')
      setNeedsCode(Boolean(current.data.session.user.factors?.some(f=>f.status==='verified')))
      setRecipient(id); setStatus('ready')
    })().catch(() => {
      if (!mounted.current || guard.current !== attempt || !attempt.current()) return
      const outcome = link.expired ? { ...authLink, errorCode: 'otp_expired', hasError: true } : authLink
      setError(outcome.hasError ? authLinkMessage(outcome) :
        'Invalid or already used reset link. Request a fresh link and open it in the same browser.')
      setStatus('error')
    })
    return () => {
      mounted.current = false; attempt.cancel(); subscription.unsubscribe()
      // React StrictMode immediately reattaches the same link; real navigation consumes it.
      queueMicrotask(() => { if (!mounted.current) link.finish() })
    }
  }, [authLink])

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    const issue = strongPasswordIssue(password)
    if (issue) { setError(issue); return }
    if (password !== confirm) { setError('Passwords do not match.'); return }
    if (pending.current || !passwordLink || status !== 'ready' || !recipient) return
    const link = passwordLink
    pending.current = true
    const attempt = guard.current
    try {
      setLoading(true)
      const recovery = getRecoveryAuth()
      const changed = new PasswordChangeError('Your recovery session changed. Request a fresh link.')
      const check = async () => {
        const portal = await supabase.auth.getSession()
        const bound = await recovery.getSession()
        const session = bound.data.session
        if (!attempt?.current() || portal.error || (portal.data.session && portal.data.session.user.id !== recipient) ||
            bound.error || session?.user.id !== recipient ||
            !(elevated.current ? session.access_token === elevated.current : link.matchesSession(session.access_token))) throw changed
      }
      const { data, error: identityError } = await recovery.getUser()
      if (identityError || data.user?.id !== recipient) throw changed
      await check()
      if (!elevated.current && data.user.factors?.some(f=>f.status==='verified')) {
        setNeedsCode(true)
        // A successful challenge rotates the token in this isolated recovery client.
        elevated.current = await confirmPasswordFactor(recovery,data.user,code)
        await check()
      }
      const result = await recovery.updateUser({ password })
      if (result.error) throw passwordError(result.error)
      if (!attempt?.current() || result.data.user?.id !== recipient) throw changed
      passwordLink.finish()
      elevated.current = undefined
      setPassword(''); setConfirm(''); setShowPassword(false)
      setStatus('done')
      void recovery.signOut({scope:'local'}).catch(()=>undefined)
    } catch (err) {
      if (mounted.current) setError(err instanceof PasswordChangeError ? err.message : 'Password change not confirmed. Check your connection and try signing in.')
    } finally {
      pending.current = false
      setCode('')
      setLoading(false)
    }
  }

  return (
    <AuthCard eyebrow={passwordLink?.type === 'invite' ? 'Account invitation' : 'Account recovery'} title="Choose a new password" subtitle="Use at least 8 characters, with an uppercase letter, a lowercase letter, and a number.">
      {status === 'working' && <p className="text-sm text-slate-600">Checking your reset link…</p>}
      {status === 'done' && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <p>Your password has been updated.</p>
          <Link to={ROUTES.LOGIN} className="mt-3 inline-block font-semibold text-[#0504AA] hover:text-[#C9A227]">Sign in with your new password</Link>
        </div>
      )}
      {status === 'missing' && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Open this page from the reset link in your email. Links expire. <Link to={ROUTES.FORGOT_PASSWORD} className="font-semibold underline">Request a new one</Link> if needed.
        </div>
      )}
      {status === 'error' && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p>{error}</p>
          <Link to={ROUTES.FORGOT_PASSWORD} className="mt-3 inline-block font-semibold text-[#0504AA]">Request a new link</Link>
        </div>
      )}
      {status === 'ready' && (
        <form onSubmit={onSubmit} className="space-y-5" noValidate>
          {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
          <div className="relative">
            <Input type={showPassword ? 'text' : 'password'} label="New password" value={password} onChange={e => setPassword(e.target.value)} disabled={loading} required autoComplete="new-password" />
            <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(value => !value)} className="absolute right-3 top-9 text-slate-500 hover:text-[#0504AA]" disabled={loading}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
          <Input type={showPassword ? 'text' : 'password'} label="Confirm password" value={confirm} onChange={e => setConfirm(e.target.value)} disabled={loading} required autoComplete="new-password" />
          {needsCode && !elevated.current && <Input label="Authenticator code" value={code} onChange={event=>setCode(event.target.value)} autoComplete="one-time-code" inputMode="numeric" maxLength={6} disabled={loading} />}
          <Button type="submit" variant="primary" size="lg" className="w-full rounded-xl bg-[#0504AA] py-3.5 hover:bg-[#03037d]" loading={loading} disabled={loading}>{loading ? 'Updating…' : 'Save New Password'}</Button>
        </form>
      )}
      {status !== 'done' && <p className="mt-6 text-center text-sm text-slate-500"><Link to={ROUTES.LOGIN} className="font-semibold text-[#0504AA] hover:text-[#C9A227]">Back to sign in</Link></p>}
    </AuthCard>
  )
}
export default ResetPasswordPage
