import { currentAuthEpoch } from './authAttempt'
import { supabase } from '@/lib/supabase'

// Pin the actual bearer. Looking up a fresh token inside an async fetcher can
// otherwise attach a different session's response to the original SWR key.
export async function memberRequest<T>(owner: string, request: (authorization: string) => Promise<T>): Promise<T> {
  const epoch = currentAuthEpoch()
  async function token() {
    const { data, error } = await supabase.auth.getSession()
    if (!owner || error || !data.session?.access_token || data.session.user?.id !== owner ||
        currentAuthEpoch() !== epoch) throw Error('Your session has changed. Reload before continuing.')
    return data.session.access_token
  }
  const initial = await token()
  const result = await request('Bearer ' + initial)
  if (await token() !== initial) throw Error('Your session has changed. Refresh to confirm the result.')
  return result
}
