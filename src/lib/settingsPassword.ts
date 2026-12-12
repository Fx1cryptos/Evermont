import type { SupabaseClient } from '@supabase/supabase-js'
type Auth = SupabaseClient['auth']

export async function changeSettingsPassword(portal: Pick<Auth,'getUser'>, verifier: Auth,
  member: string | undefined, current: () => boolean, currentPassword: string, password: string) {
  const identity = await portal.getUser()
  const user = identity.data.user
  if (identity.error || !user?.email || user.id !== member || !current()) throw Error('Sign in again to change your password.')
  const verification = await verifier.signInWithPassword({email:user.email,password:currentPassword})
  if (verification.error || verification.data.user?.id !== user.id) throw Error('Your current password could not be verified.')
  const latest = await portal.getUser()
  if (!current() || latest.error || latest.data.user?.id !== user.id) throw Error('Your session changed. Sign in again.')
  const { error } = await verifier.updateUser({current_password:currentPassword,password})
  if (error) throw error
}
