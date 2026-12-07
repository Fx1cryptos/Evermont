import type { SupabaseClient } from '@supabase/supabase-js'

export async function requestEmailChange(auth: Pick<SupabaseClient['auth'],'getUser'|'updateUser'>, verifier: Pick<SupabaseClient['auth'],'signInWithPassword'|'updateUser'>, member: string, input: string, password:string, current:()=>boolean) {
  const email = input.trim()
  const {data,error} = await auth.getUser()
  if (error || !current() || data.user?.id !== member || !data.user.email_confirmed_at)
    throw Error('Sign in again with your confirmed account.')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.toLowerCase()===data.user.email?.toLowerCase())
    throw Error('Enter a different, valid email address.')
  const login = await verifier.signInWithPassword({email:data.user.email!,password})
  if (login.error || login.data.user?.id !== member || !current()) throw Error('Your current password or session could not be verified.')
  const result = await verifier.updateUser({email}, {emailRedirectTo:window.location.origin+'/settings'})
  if (result.error) throw result.error
}
