import { createClient } from '@supabase/supabase-js'
import { githubCallback } from './authCallback'
import { completeGithubOAuth, githubReturnUrl, startGithubOAuth, type GithubResult } from './githubOAuth'
import { isSupabaseConfigured, supabase } from './supabase'

export function getGithubReturnUrl() {
  if (!isSupabaseConfigured || typeof window === 'undefined') return null
  return githubReturnUrl(import.meta.env.VITE_GITHUB_OAUTH_ORIGIN || '', window.location.origin)
}

// Keep the OAuth PKCE verifier isolated from email links and install the member
// session on the existing client only after exchange, verification and provisioning.
function oauthClient() {
  const session = new Map<string, string>()
  const storage = {
    getItem: (key: string) => key.endsWith('-code-verifier') ? sessionStorage.getItem(key) : session.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (key.endsWith('-code-verifier')) sessionStorage.setItem(key, value)
      else session.set(key, value)
    },
    removeItem: (key: string) => {
      if (key.endsWith('-code-verifier')) sessionStorage.removeItem(key)
      else session.delete(key)
    },
  }
  return createClient(import.meta.env.VITE_SUPABASE_URL!, import.meta.env.VITE_SUPABASE_ANON_KEY!, {
    auth: { flowType: 'pkce', detectSessionInUrl: false, autoRefreshToken: false, persistSession: true,
      storage, storageKey: 'evermont-github-pkce' },
  })
}

export async function redirectToGithub() {
  const url = getGithubReturnUrl()
  if (!url) throw new Error('GitHub sign-in is unavailable.')
  window.location.assign(await startGithubOAuth(oauthClient().auth, url, sessionStorage))
}

// The callback owns the exchange exactly once even if React remounts the page.
let completion: Promise<GithubResult> | undefined
export function finishGithubSignIn(): Promise<GithubResult> {
  if (!githubCallback || !getGithubReturnUrl()) return Promise.resolve('invalid')
  return completion ??= completeGithubOAuth(githubCallback, oauthClient(), supabase.auth, sessionStorage)
    .catch(() => 'session')
}
