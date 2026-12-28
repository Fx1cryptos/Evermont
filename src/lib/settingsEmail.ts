import type { SupabaseClient, User } from '@supabase/supabase-js'

export class EmailChangeError extends Error {}

type Auth = SupabaseClient['auth']
const intentKey = 'evermont-email-intent'

// Correlation only: neither a sign-in credential nor a verification code.
async function intent(member:string, email:string) {
  const input = new TextEncoder().encode(member + ':' + email.trim().toLowerCase())
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256',input))
  return Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')
}

export async function matchesEmailChange(member:string, user:User|null) {
  if (!user?.email || user.id !== member || !user.email_confirmed_at || user.new_email) return false
  try {
    const expected = await intent(member,user.email)
    const saved = JSON.parse(localStorage.getItem(intentKey) || 'null')
    if (saved?.digest !== expected || !Number.isFinite(saved.expires) || saved.expires <= Date.now()) return false
    localStorage.removeItem(intentKey)
    return true
  }
  catch { return false }
}

export async function requestEmailChange(auth: Pick<Auth,'getUser'>, verifier: Pick<Auth,'signInWithPassword'|'updateUser'>,
  member:string, input:string, password:string, current:()=>boolean) {
  const email = input.trim().toLowerCase()
  const {data,error} = await auth.getUser()
  if (error || !current() || data.user?.id !== member || !data.user.email || !data.user.email_confirmed_at)
    throw new EmailChangeError('Sign in again with your confirmed account.')
  if (email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email===data.user.email.toLowerCase())
    throw new EmailChangeError('Enter a different, valid email address.')
  const login = await verifier.signInWithPassword({email:data.user.email,password})
  if (login.error || login.data.user?.id !== member || login.data.user.email !== data.user.email || !current()) throw new EmailChangeError('Your current password or session could not be verified.')
  const latest = await auth.getUser()
  if (latest.error || latest.data.user?.id !== member || latest.data.user.email !== data.user.email || !current())
    throw new EmailChangeError('Your session changed. Sign in again.')
  const result = await verifier.updateUser({email}, {emailRedirectTo:window.location.origin+'/auth/callback?intent=email-change'})
  if (result.error) {
    if (result.error.code === 'email_exists' || result.error.code === 'user_already_exists')
      throw new EmailChangeError('This address cannot be used. Choose a different email address.')
    if (result.error.status === 429 || result.error.message === "rate limited") throw new EmailChangeError('Email requests are rate limited. Wait before requesting another confirmation.')
    throw new EmailChangeError('Could not confirm the request. Check your connection and email status before retrying.')
  }
  if (result.data.user?.id !== member || !current() || result.data.user.new_email?.toLowerCase() !== email)
    throw new EmailChangeError('The provider did not confirm a pending change. Check your sign-in address in Settings.')
  try { localStorage.setItem(intentKey, JSON.stringify({digest:await intent(member,email), expires:Date.now()+3600000})) }
  catch { /* Verification still works; check Settings in another browser. */ }
}
