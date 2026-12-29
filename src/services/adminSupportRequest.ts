import { memberRequest } from '@/lib/memberRequest'
import { supabase } from '@/lib/supabase'

export async function supportRequest<T>(path: string, init: RequestInit = {}, expectedUserId?: string): Promise<T> {
  if (expectedUserId !== undefined) {
    return memberRequest(expectedUserId, authorization => send<T>(path, init, authorization))
  }
  const { data, error } = await supabase.auth.getSession()
  if (error || !data.session?.access_token) throw new Error('Your session has expired. Sign in again.')
  return send<T>(path, init, 'Bearer ' + data.session.access_token)
}

async function send<T>(path: string, init: RequestInit, authorization: string): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Authorization', authorization)
  headers.set('Content-Type', 'application/json')
  const response = await fetch(path, { signal: AbortSignal.timeout(15000), ...init, headers })
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('The staff API is unavailable on this site. Open the banking portal or contact your administrator.')
  }
  const result = await response.json() as T & { error?: string }
  if (!response.ok) throw new Error(result.error || 'Support request failed.')
  return result
}
