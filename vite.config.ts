import { defineConfig, loadEnv, type UserConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

import { blocksHostedAccess, resolveSupabaseAnonKey, resolveSupabaseUrl } from './shared/supabasePublicConfig'

export default defineConfig(async ({ command, mode }): Promise<UserConfig> => {
  const env = loadEnv(mode, process.cwd(), '')
  const offline = command === 'serve' && mode === 'offline' && !blocksHostedAccess(env)
  const supabaseUrl = offline ? '' : resolveSupabaseUrl(env,true)
  const supabaseAnonKey = offline ? '' : await resolveSupabaseAnonKey({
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
