import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getGithubReturnUrl, redirectToGithub } from '@/lib/githubOAuthClient'
import { getRememberMe, setRememberMe } from '@/lib/authStorage'

export function GithubSignIn({ remember, disabled, begin, end }: { begin: () => boolean; end: () => void; remember?: boolean; disabled?: boolean }) {
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const starting = useRef(false)
  const available = Boolean(getGithubReturnUrl())

  async function signIn() {
    if (!available || !consent || disabled || starting.current || !begin()) return
    starting.current = true
    setBusy(true)
    setError(false)
    try {
      setRememberMe(remember ?? getRememberMe())
      await redirectToGithub()
    } catch {
      end()
      setError(true)
      starting.current = false
      setBusy(false)
    }
  }

  return (
    <section aria-label="GitHub sign-in" className="mt-6 space-y-3 border-t border-slate-200 pt-5">
      {available && <label className="flex items-start gap-2 text-sm leading-5 text-slate-700">
        <input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)}
          disabled={busy || disabled} className="mt-1 size-4 shrink-0 accent-[#0504AA]" />
        <span>I agree to the <Link to="/terms" className="font-semibold text-[#0504AA] underline">Terms of Use</Link> and <Link to="/privacy" className="font-semibold text-[#0504AA] underline">Privacy Policy</Link> to continue with GitHub.</span>
      </label>}
      <button type="button" onClick={() => void signIn()} disabled={!available || disabled || busy || !consent} aria-busy={busy}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#0504AA] bg-white px-3 py-2.5 text-sm font-semibold text-[#0504AA] hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A227] disabled:border-slate-300 disabled:text-slate-600">
        <img src="/images/octicons/mark-github-16.svg" width="18" height="18" alt="" />
        {busy ? 'Opening GitHub…' : 'Continue with GitHub'}
      </button>
      {!available && <p className="text-sm text-slate-600">GitHub sign-in is unavailable here. Use email and password.</p>}
      {error && <p role="alert" className="text-sm text-red-700">Could not open GitHub sign-in. Please try again or use email and password.</p>}
    </section>
  )
}
