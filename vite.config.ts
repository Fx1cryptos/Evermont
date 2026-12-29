import { defineConfig, loadEnv, type UserConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

import { resolveSupabaseAnonKey, resolveSupabaseUrl } from './shared/supabasePublicConfig'

export default defineConfig(async ({ command, mode }): Promise<UserConfig> => {
  const env = loadEnv(mode, process.cwd(), '')
  // Vercel Preview is a static, isolated review surface. It receives no Supabase
  // URL/key, so browser auth and member-data requests remain unavailable there.
  const isolatedPreview = env.VERCEL_ENV === 'preview'
  const offline = command === 'serve' && mode === 'offline'
  const supabaseUrl = offline || isolatedPreview ? '' : resolveSupabaseUrl(env,true)
  const supabaseAnonKey = offline || isolatedPreview ? '' : await resolveSupabaseAnonKey({
    VITE_SUPABASE_PUBLISHABLE_KEY: env.VITE_SUPABASE_PUBLISHABLE_KEY,
    VITE_SUPABASE_ANON_KEY: env.VITE_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_ANON_KEY: env.SUPABASE_ANON_KEY,
  }, supabaseUrl)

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
    },
    define: {
      'import.meta.env.VITE_GITHUB_OAUTH_ORIGIN': JSON.stringify(''),
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(supabaseUrl),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(supabaseAnonKey),
    },
  }
})
