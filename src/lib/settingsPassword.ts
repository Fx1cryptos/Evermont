import type { SupabaseClient } from '@supabase/supabase-js'
type Auth = SupabaseClient['auth']

export class PasswordChangeError extends Error {}

export function passwordError(error: {code?:string; message:string; status?:number}, verifying = false) {
  // Older gateways can omit the API version header used to decode structured codes.
  const code = error.code ?? (error.status === 422 && /^weak password/i.test(error.message)
    ? 'weak_password' : verifying && error.status === 400 && /^invalid (login )?credentials$/i.test(error.message)
      ? 'invalid_credentials' : undefined)
  if (error.status === 429) return new PasswordChangeError('Too many attempts. Please wait before retrying.')
  switch (code) {
    case 'weak_password': return new PasswordChangeError('Weak password. Choose a stronger password that meets the account policy.')
    case 'same_password': return new PasswordChangeError('Choose a password different from your current password.')
    case 'insufficient_aal': return new PasswordChangeError('Complete multi-factor verification before changing your password.')
    case 'reauthentication_needed':
    case 'session_expired':
    case 'session_not_found': return new PasswordChangeError('Sign in again to confirm your identity, then retry.')
    case 'over_request_rate_limit': return new PasswordChangeError('Too many attempts. Wait before trying again.')
    case 'invalid_credentials': return new PasswordChangeError('Your current password could not be verified. If you use another sign-in method, use password recovery.')
    default: return new PasswordChangeError(verifying ? 'Password verification is unavailable. Try again later.' : 'Password update could not be confirmed. Try signing in again or use password recovery.')
  }
}

export async function verifyCurrentPassword(portal: Pick<Auth,'getUser'>, verifier: Auth,
  member: string | undefined, current: () => boolean, currentPassword: string) {
  const identity = await portal.getUser()
  const user = identity.data.user
  if (identity.error || !user?.email || user.id !== member || !current()) throw new PasswordChangeError('Sign in again to continue.')
  const verification = await verifier.signInWithPassword({email:user.email,password:currentPassword})
  if (verification.error) throw passwordError(verification.error, true)
  if (verification.data.user?.id !== user.id || (verification.data.user.email && verification.data.user.email !== user.email)) throw new PasswordChangeError('Your current password could not be verified.')
  const latest = await portal.getUser()
  if (!current() || latest.error || latest.data.user?.id !== user.id || latest.data.user.email !== user.email) throw new PasswordChangeError('Your session changed. Sign in again.')
  return user
}

// An isolated password sign-in does not inherit MFA from the portal.
export async function confirmPasswordFactor(auth: Auth, user: import('@supabase/supabase-js').User, code: string) {
  const factors = user.factors?.filter(f => f.status === 'verified') ?? []
  if (!factors.length) return
  const factor = factors.find(f => f.factor_type === 'totp')
  if (!factor) throw new PasswordChangeError('Your verification method requires additional support. Contact Evermont.')
  if (!/^\d{6}$/.test(code.trim())) throw new PasswordChangeError('Enter your six-digit authenticator code.')
  const result = await auth.mfa.challengeAndVerify({factorId:factor.id, code:code.trim()})
  if (result.error || !result.data?.access_token || result.data.user?.id !== user.id) throw new PasswordChangeError('Authenticator verification failed. Try a new code.')
  return result.data.access_token
}

export async function changeSettingsPassword(portal: Pick<Auth,'getUser'>, verifier: Auth,
  member: string | undefined, current: () => boolean, currentPassword: string, password: string, code = '') {
  const user = await verifyCurrentPassword(portal,verifier,member,current,currentPassword)
  await confirmPasswordFactor(verifier,user,code)
  if (!current()) throw new PasswordChangeError('Your session changed. Sign in again.')
  const { data, error } = await verifier.updateUser({current_password:currentPassword,password})
  if (error) throw passwordError(error)
  if (!current() || data.user?.id !== member) throw new PasswordChangeError('Your session changed. Sign in again to check your password.')
}
