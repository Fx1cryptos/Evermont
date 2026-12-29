import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useAdminAuth } from '@/contexts/AdminAuthContext'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { verifyStaffFactor } from '@/lib/staffVerification'
import { AdminLayout } from './AdminLayout'

// This only gates rendering. The database still enforces SUPER_ADMIN + AAL2
// on each privileged write. Never replay an earlier operation after step-up.
export function FinancialAccess({children}: {children: ReactNode}) {
  const {role} = useAdminAuth()
  const {user} = useAuth()
  if (role !== 'SUPER_ADMIN' || !user) {
    return <AdminLayout><p role="alert">Verified Super Admin access required.</p></AdminLayout>
  }
  return <FinancialChallenge key={user.id} owner={user.id}>{children}</FinancialChallenge>
}

async function verified(owner: string) {
  const level = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  const session = await supabase.auth.getSession()
  return !level.error && level.data.currentLevel === 'aal2' && !session.error &&
    session.data.session?.user.id === owner
}

function FinancialChallenge({owner, children}: {owner: string; children: ReactNode}) {
  const [state, setState] = useState<'checking'|'prompt'|'verifying'|'ready'>('checking')
  const [error, setError] = useState('')
  const submitting = useRef(false)
  useEffect(() => {
    let active = true
    void verified(owner).catch(() => false).then(ok => {
      if (active) setState(ok ? 'ready' : 'prompt')
    })
    return () => { active = false }
  }, [owner])

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return
    const form = event.currentTarget
    const code = String(new FormData(form).get('code') ?? '').trim()
    form.reset()
    submitting.current = true
    setState('verifying')
    setError('')
    try {
      const session = await supabase.auth.getSession()
      if (session.error || session.data.session?.user.id !== owner) throw Error()
      await verifyStaffFactor(code)
      if (!await verified(owner)) throw Error()
      setState('ready')
    } catch {
      setError('Verification failed. Check your session and try a fresh code from your enrolled authenticator.')
      setState('prompt')
    } finally {
      submitting.current = false
    }
  }

  if (state === 'ready') return <>{children}</>
  return <AdminLayout>
    {state === 'checking' ? <p role="status">Checking financial access…</p> :
      <form onSubmit={verify} className="private-surface mx-auto grid max-w-md gap-4 p-6">
        <h1 className="text-xl font-bold">Verify financial access</h1>
        <label>Authenticator code
          <input className="mt-2 w-full rounded-lg border p-3" name="code" required pattern="[0-9]{6}"
            inputMode="numeric" autoComplete="one-time-code" />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="member-action member-action--primary" disabled={state === 'verifying'}>
          {state === 'verifying' ? 'Verifying…' : 'Verify and continue'}
        </button>
      </form>}
  </AdminLayout>
}
