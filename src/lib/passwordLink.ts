// Parse only password-related landing pages. Keep one-time values in page memory;
// consume each once even across React Strict Mode remounts.
import type { Session, SupabaseClient } from '@supabase/supabase-js'

export function capturePasswordLink(url: URL, clean: (path: string) => void) {
  const fragment = new URLSearchParams(url.hash.slice(1))
  const params = url.searchParams
  const type = fragment.get('type') ?? params.get('type')
  const path = url.pathname.replace(/\/$/, '')
  const isReset = path === '/reset-password'
  // A provider fallback to the portal Site URL can drop the requested path.
  // A bare PKCE code still needs the recovery client's local verifier and purpose.
  const fallback = path === '' && (type === 'recovery' ||
    (!type && params.has('code') && !params.has('provider') && !params.has('intent')))
  if (!fallback && !isReset && !(path === '/auth/callback' && (type === 'invite' || type === 'recovery'))) return null
  const provider = params.has('provider') || fragment.has('provider')
  const invalid = ['error','error_code','error_description'].some(k => fragment.has(k) || params.has(k))
  const hash = fragment.get('token_hash') ?? params.get('token_hash')
  const code = params.get('code')
  const bearer = ['access_token', 'refresh_token'].some(key => fragment.has(key) || params.has(key))
  if (!invalid && !hash && !code && !bearer && type !== 'recovery') return null
  const ambiguous = ['code', 'type', 'token_hash'].some(key =>
    params.getAll(key).length + fragment.getAll(key).length > 1)
  // Consume before the shared SDK can interpret this URL as a normal sign-in.
  clean('/reset-password')
  let pending: Promise<string> | undefined
  let expired = false
  let consumed = false
  let verifiedToken: string | undefined
  async function verify(recovery: SupabaseClient['auth']) {
    if (invalid || provider || ambiguous || bearer || (code && hash) || (type && type !== 'invite' && type !== 'recovery')) throw Error('Invalid password link')
    let session: Session | null = null
    if (hash && (type === 'invite' || type === 'recovery')) {
      const { data, error } = await recovery.verifyOtp({ token_hash: hash, type })
      expired = error?.code === 'otp_expired'
      if (!error) session = data.session
    } else if (code && (!type || type === 'recovery')) {
      const { data, error } = await recovery.exchangeCodeForSession(code)
      expired = error?.code === 'flow_state_expired'
      // Read the SDK's locally stored verifier purpose, never the URL's claim.
      if (!error && 'redirectType' in data && data.redirectType === 'recovery') session = data.session
    }
    if (!consumed && session?.access_token) {
      verifiedToken = session.access_token
      return session.user.id
    }
    throw Error('Invalid password link')
  }
  return {
    type,
    get expired() { return expired },
    verify(recovery: SupabaseClient['auth']) {
      if (consumed) return Promise.reject(Error('Link already used'))
      return pending ??= verify(recovery)
    },
    matchesSession(accessToken?: string) { return !consumed && !!verifiedToken && verifiedToken === accessToken },
    finish() { consumed = true; pending = undefined; verifiedToken = undefined },
  }
}
