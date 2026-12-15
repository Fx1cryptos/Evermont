import { defineConfig, loadEnv, type UserConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

import { requiresStagingTarget, resolveSupabaseAnonKey, resolveSupabaseUrl } from './shared/supabasePublicConfig'

export default defineConfig(async ({ command, mode }): Promise<UserConfig> => {
  const env = loadEnv(mode, process.cwd(), '')
  const offline = command === 'serve' && mode === 'offline' && !requiresStagingTarget(env)
  const supabaseUrl = offline ? '' : resolveSupabaseUrl(env,true)
  const supabaseAnonKey = offline ? '' : await resolveSupabaseAnonKey({
    VITE_SUPABASE_PUBLISHABLE_KEY: env.VITE_SUPABASE_PUBLISHABLE_KEY,
    VITE_SUPABASE_ANON_KEY: env.VITE_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_ANON_KEY: env.SUPABASE_ANON_KEY,
  }, supabaseUrl)

  const oauthOrigin = env.EVERMONT_GITHUB_OAUTH_ORIGIN?.trim() || ''
  const githubOAuthOrigin = env.VERCEL_ENV === 'preview' &&
    supabaseUrl === 'https://buwormipuvioeqowwseq.supabase.co' &&
    /^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(oauthOrigin) ? oauthOrigin : ''

  return {
    // Only the explicitly classified public values below enter browser code.
    envPrefix: [],
    plugins: [react()],
    ssr: { noExternal: ['react-helmet-async'] },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: 5173,
      strictPort: false,
      allowedHosts: true,
    },
    define: {
      ...(env.VITE_SUPPORT_STAFF_TOPIC ? {'import.meta.env.VITE_SUPPORT_STAFF_TOPIC': JSON.stringify(env.VITE_SUPPORT_STAFF_TOPIC)} : {}),
      ...(env.VITE_SUPPORT_MEMBER_TOPIC?.includes('{userId}') ? {'import.meta.env.VITE_SUPPORT_MEMBER_TOPIC': JSON.stringify(env.VITE_SUPPORT_MEMBER_TOPIC)} : {}),
      ...(env.VERCEL_ENV === 'preview' && supabaseUrl === 'https://buwormipuvioeqowwseq.supabase.co' && env.EVERMONT_REVIEW_BALANCE_WORKSPACE === 'true'
        ? { 'import.meta.env.VITE_REVIEW_BALANCE_WORKSPACE': 'true' } : {}),
      'import.meta.env.VITE_GITHUB_OAUTH_ORIGIN': JSON.stringify(githubOAuthOrigin),
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(supabaseUrl),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(supabaseAnonKey),
    },
  }
})
