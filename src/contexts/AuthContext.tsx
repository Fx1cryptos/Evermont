import { PasswordChangeError } from '@/lib/settingsPassword'
import { readAdminRole } from '@/services/adminRole'
import { changeSettingsPassword } from '@/lib/settingsPassword'
import { invalidateAuthAttempts, captureAttempt, guardedInstall } from '@/lib/authAttempt'
import React, { createContext, useContext, useEffect, useState } from 'react'
import { AuthContextType, User } from '@/types'
import { mapSignInError, SIGN_IN_EMAIL_REQUIRED } from '@/lib/authErrors'
import { getRecoveryAuth, privatePasswordAuth, isSupabaseConfigured, supabase } from '@/lib/supabase'

const AuthContext = createContext<AuthContextType | undefined>(undefined)

type SessionUser = {
  id: string
  email?: string | null
  created_at?: string
  updated_at?: string
  user_metadata?: Record<string, unknown>
}

function memberFromRow(profile: {
  id: string
  email: string
  first_name?: string | null
  last_name?: string | null
  created_at: string
  updated_at: string
}): User {
  return {
    id: profile.id,
    email: profile.email,
    firstName: profile.first_name || '',
    lastName: profile.last_name || '',
    createdAt: profile.created_at,
    updatedAt: profile.updated_at,
  }
}

async function resolveMember(sessionUser: SessionUser): Promise<User> {
  const read = () => supabase.from('profiles')
    .select('id, email, first_name, last_name, created_at, updated_at').eq('id', sessionUser.id).maybeSingle()
  let result = await read()
  if (!result.error && !result.data) {
    const provision = await supabase.rpc('ensure_confirmed_email_profile')
    if (provision.error) throw Error('Member profile unavailable')
    result = await read()
  }
  if (result.error || result.data?.id !== sessionUser.id) throw Error('Member profile unavailable')
  return memberFromRow({ ...result.data, email: sessionUser.email ?? '' })
}

function authRedirect(path: string) {
  return `${window.location.origin}${path}`
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [identity, setIdentity] = useState<{ user: User; adminRole: AuthContextType['adminRole']; adminRoleUnavailable: boolean } | null>(null)
  const user = identity?.user ?? null
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let generation = 0
    let initialized = false
    let memberId: string | undefined
    // INITIAL_SESSION covers restoration. Leave the auth callback before making SDK requests.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (_event === 'SIGNED_OUT' || (initialized && memberId !== session?.user.id)) invalidateAuthAttempts()
      initialized = true
      const current = ++generation
      if (!session || !isSupabaseConfigured) {
        memberId = undefined
        setIdentity(null)
        setLoading(false)
        return
      }
      if (memberId !== session.user.id) {
        setIdentity(null)
        setLoading(true)
      }
      memberId = session.user.id
      void Promise.resolve().then(async () => {
        const { data, error } = await supabase.auth.getUser(session.access_token)
        if (error || !data.user || data.user.id !== session.user.id) throw new Error('Session unavailable')
        const authUser = data.user
        const verifiedRole = await readAdminRole(authUser.id).catch(() => undefined)
        if (current !== generation) return
        const portalUser = verifiedRole === 'SUPER_ADMIN'
          ? memberFromRow({ id: authUser.id, email: authUser.email ?? '', created_at: authUser.created_at, updated_at: authUser.updated_at ?? authUser.created_at })
          : await resolveMember(authUser)
        if (current === generation) setIdentity({ user: portalUser, adminRole: verifiedRole ?? null, adminRoleUnavailable: verifiedRole === undefined })
      }).catch(() => {
        if (current === generation) { setIdentity(null); setError('We could not verify your member profile. Please retry or contact support.') }
      }).finally(() => {
        if (current === generation) setLoading(false)
      })
    })
    return () => { ++generation; subscription.unsubscribe() }
  }, [])

  const signUp = async (email: string, password: string, firstName: string, lastName: string, phone?: string) => {
    setError(null)
    if (!isSupabaseConfigured) throw new Error('Member registration is temporarily unavailable. Please try again later.')

    let verifier: ReturnType<typeof privatePasswordAuth> | undefined
    try {
      invalidateAuthAttempts()
      const attempt = captureAttempt()
      const metadata: { first_name: string; last_name: string; phone?: string; terms_accepted_at: string } = {
        first_name: firstName,
        last_name: lastName,
        terms_accepted_at: new Date().toISOString(),
      }
      if (phone) metadata.phone = phone

      verifier = privatePasswordAuth()
      const { data, error: signUpError } = await verifier.signUp({
        email,
        password,
        options: {
          emailRedirectTo: authRedirect('/auth/callback'),
          data: metadata,
        },
      })

      if (signUpError) {
        const code = 'code' in signUpError && typeof signUpError.code === 'string' ? signUpError.code : ''
        const detail = signUpError.message.toLowerCase()
        if (code === 'user_already_exists' || detail.includes('already registered') || detail.includes('already been registered')) {
          throw new Error('An account with this email already exists. Try signing in instead.')
        }
        if (detail.includes('password')) throw new Error('Please choose a stronger password and try again.')
        throw new Error('We could not create your account. Please check your details and try again.')
      }

      const identities = data.user?.identities
      if (data.user && Array.isArray(identities) && identities.length === 0) {
        throw new Error('An account with this email already exists. Try signing in instead.')
      }

      if (data.user && data.session) {
        const installed = await guardedInstall(data.session.access_token, attempt.current, () => supabase.auth.setSession(data.session!))
        if (installed.error) throw installed.error
      }

      return { user: data.user, session: data.session }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Registration failed'
      setError(message)
      throw err
    } finally { await verifier?.dispose() }
  }

  const signIn = async (identifier: string, password: string) => {
    setError(null)
    let verifier: ReturnType<typeof privatePasswordAuth> | undefined
    try {
      const email = identifier.trim()
      if (!email.includes('@')) throw new Error(SIGN_IN_EMAIL_REQUIRED)
      if (!isSupabaseConfigured) {
        throw new Error('Sign-in is temporarily unavailable. Please try again later.')
      }

      invalidateAuthAttempts()
      const attempt = captureAttempt()
      verifier = privatePasswordAuth()
      const { data, error } = await verifier.signInWithPassword({ email, password })
      if (error || !data.session) throw error || Error('Sign-in failed.')
      const installed = await guardedInstall(data.session.access_token, attempt.current, () => supabase.auth.setSession(data.session))
      if (installed.error) throw installed.error
    } catch (err) {
      const mapped = mapSignInError(err)
      setError(mapped.message)
      throw mapped
    } finally { await verifier?.dispose() }
  }

  const signOut = async () => {
    invalidateAuthAttempts()
    setError(null)
    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      setIdentity(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Logout failed'
      setError(message)
      throw err
    }
  }

  const resetPassword = async (email: string) => {
    setError(null)
    if (!isSupabaseConfigured) throw new Error('Password reset is temporarily unavailable. Please try again later.')
    try {
      const { error } = await getRecoveryAuth().resetPasswordForEmail(email, { redirectTo: authRedirect('/reset-password') })
      if (!error) return
      const code = error.code || ''
      if (code === 'over_request_rate_limit' || error.status === 429) {
        throw new Error('Too many reset attempts. Please wait a moment and try again.')
      }
      if (error.status === 0 || error.name === 'AuthRetryableFetchError') {
        throw new Error('Connection failed. Check your internet connection and try again.')
      }
      if ((error.status || 0) >= 500) throw new Error('Password reset is temporarily unavailable. Please try again later.')
      // A redirect-allowlist or unknown-user response must not reveal whether the email exists.
      console.error('Password reset was not accepted', code || error.name)
      throw new Error('Password reset is temporarily unavailable. Please try again later.')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Password reset failed'
      setError(message)
      throw err
    }
  }

  const updatePassword = async (currentPassword: string, password: string) => {
    setError(null)
    let verifier: ReturnType<typeof privatePasswordAuth> | undefined
    try {
      verifier = privatePasswordAuth()
      await changeSettingsPassword(supabase.auth,verifier,user?.id,captureAttempt().current,currentPassword,password)
    } catch (err) {
      const message = err instanceof PasswordChangeError
        ? err.message : 'Password update could not be confirmed. Check your connection and sign in again.'
      setError(message)
      throw new Error(message)
    } finally { await verifier?.dispose() }
  }

  return (
    <AuthContext.Provider
      value={{
        adminRole: identity?.adminRole ?? null,
        adminRoleUnavailable: identity?.adminRoleUnavailable ?? false,
        user,
        loading,
        error,
        signUp,
        signIn,
        signOut,
        resetPassword,
        updatePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
