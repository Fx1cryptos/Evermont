import type { SupabaseClient } from '@supabase/supabase-js'

const callbackPath = '/auth/callback'
const flowKey = 'evermont-github-oauth-started'
const maxAge = 15 * 60 * 1000
type Auth = SupabaseClient['auth']

export function githubReturnUrl(approvedOrigin: string, currentOrigin: string): string | null {
  return approvedOrigin && currentOrigin === approvedOrigin
    ? approvedOrigin + callbackPath + '?provider=github'
    : null
}

export async function startGithubOAuth(auth: Auth, redirectTo: string, storage: Storage, now = Date.now()) {
  storage.removeItem(flowKey)
  const { data, error } = await auth.signInWithOAuth({
    provider: 'github',
    options: { redirectTo, skipBrowserRedirect: true },
  })
  if (error || !data.url) throw new Error('GitHub sign-in could not start.')
  const authorize = new URL(data.url)
  // The SDK uses this flag to suppress navigation and to ask GoTrue for JSON.
  // This request will be a browser navigation, so let GoTrue redirect to GitHub.
  authorize.searchParams.delete('skip_http_redirect')
  storage.setItem(flowKey, String(now))
  return authorize.href
}

export function captureGithubCallback(url: URL, clean: () => void) {
  if (url.pathname !== callbackPath || url.searchParams.get('provider') !== 'github') return null
  const fragment = new URLSearchParams(url.hash.slice(1))
  const errorKeys = ['error', 'error_code', 'error_description']
  const failed = errorKeys.some(key => url.searchParams.has(key) || fragment.has(key))
  const denied = [url.searchParams, fragment].some(params =>
    params.get('error') === 'access_denied' || params.get('error_code') === 'access_denied')
  const code = url.searchParams.get('code')
  clean()
  return { code, failed, denied }
}

export type GithubResult = 'success' | 'incomplete' | 'denied' | 'invalid' | 'profile' | 'session'

export async function completeGithubOAuth(
  callback: NonNullable<ReturnType<typeof captureGithubCallback>>,
  oauth: SupabaseClient,
  portal: Pick<Auth, 'setSession'>,
  storage: Storage,
  now = Date.now(),
  current = () => true,
): Promise<GithubResult> {
  const started = Number(storage.getItem(flowKey))
  storage.removeItem(flowKey)
  if (callback.denied) return 'denied'
  if (!started || started > now || now - started > maxAge || callback.failed || !callback.code) return 'invalid'
  const { data, error } = await oauth.auth.exchangeCodeForSession(callback.code)
  const session = data.session
  if (error || !session) return 'invalid'
  const verified = await oauth.auth.getUser(session.access_token)
  if (verified.error || verified.data.user?.id !== session.user.id) return 'session'
  if (!current()) return 'session'
  const profile = await oauth.rpc('ensure_github_member_profile')
  if (profile.error || typeof profile.data !== 'boolean') return 'profile'
  if (!current()) return 'session'
  const installed = await portal.setSession({ access_token: session.access_token, refresh_token: session.refresh_token })
  if (installed.error || installed.data.session?.user.id !== session.user.id) return 'session'
  return profile.data ? 'success' : 'incomplete'
}
