// Parse only password-related landing pages. Keep one-time values in page memory;
// consume each once even across React Strict Mode remounts.
import type { Session, SupabaseClient } from '@supabase/supabase-js'

export function capturePasswordLink(url: URL, clean: () => void) {
  const fragment = new URLSearchParams(url.hash.slice(1))
  const params = url.searchParams
  const type = fragment.get('type') ?? params.get('type')
  const isReset = url.pathname === '/reset-password'
  if (!isReset && !(url.pathname === '/auth/callback' && (type === 'invite' || type === 'recovery'))) return null
  const provider = params.has('provider') || fragment.has('provider')
  const invalid = ['error','error_code','error_description'].some(k => fragment.has(k) || params.has(k))
  const hash = fragment.get('token_hash')
  const code = params.get('code')
  const bearer = ['access_token', 'refresh_token'].some(key => fragment.has(key) || params.has(key))
  if (!invalid && !hash && !code && !bearer) return null
  const ambiguous = ['code', 'type', 'token_hash'].some(key =>
    params.getAll(key).length + fragment.getAll(key).length > 1)
  // Consume before the shared SDK can interpret this URL as a normal sign-in.
  clean()
  let pending: Promise<string> | undefined
  let consumed = false
  let verifiedToken: string | undefined
  async function verify(auth: SupabaseClient['auth'], recovery: SupabaseClient['auth']) {
    if (invalid || provider || ambiguous || bearer || (code && hash) || (type && type !== 'invite' && type !== 'recovery')) throw Error('Invalid password link')
    let session: Session | null = null
    if (hash && (type === 'invite' || type === 'recovery')) {
      const { data, error } = await recovery.verifyOtp({ token_hash: hash, type })
      if (!error) session = data.session
    } else if (code && (!type || type === 'recovery')) {
      const { data, error } = await recovery.exchangeCodeForSession(code)
      // Read the SDK's locally stored verifier purpose, never the URL's claim.
      if (!error && 'redirectType' in data && data.redirectType === 'recovery') session = data.session
    }
    if (session?.access_token) {
      const { access_token, refresh_token, user } = session
      const installed = await auth.setSession({ access_token, refresh_token })
      if (!installed.error && installed.data.session?.access_token === access_token && installed.data.session.user.id === user.id) {
        verifiedToken = access_token
        return user.id
      }
    }
    throw Error('Invalid password link')
  }
  return {
    type,
    verify(auth: SupabaseClient['auth'], recovery: SupabaseClient['auth']) {
      if (consumed) return Promise.reject(Error('Link already used'))
      return pending ??= verify(auth, recovery)
    },
    matchesSession(accessToken?: string) { return !consumed && !!verifiedToken && verifiedToken === accessToken },
    finish() { consumed = true; pending = undefined; verifiedToken = undefined },
  }
}
