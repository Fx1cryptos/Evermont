const ref = 'buwormipuvioeqowwseq'
const url = 'https://' + ref + '.supabase.co'

// Fail closed before a preview probes a public key or constructs a privileged client.
export function supportStagingRef(env) {
  if (env.VERCEL_ENV === 'production' || (env.VERCEL_ENV !== 'preview' && env.STAGING_SUPABASE_PROJECT_REF === undefined)) return null
  if (env.STAGING_SUPABASE_PROJECT_REF !== ref || env.SUPABASE_URL !== url ||
      env.VITE_SUPABASE_URL !== url || (env.NEXT_PUBLIC_SUPABASE_URL !== undefined && env.NEXT_PUBLIC_SUPABASE_URL !== url))
    throw new Error('Preview requires the approved staging project for browser and server.')
  return ref
}
