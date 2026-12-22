import { mutate } from 'swr'
import { supabase } from '@/lib/supabase'

async function getAccessToken(): Promise<string> {
  const { data, error } = await supabase.auth.getSession()
  if (error || !data.session?.access_token) throw new Error('Your session has expired. Sign in again.')
  return data.session.access_token
}

export async function supportRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getAccessToken()
  const response = await fetch(path, {
    signal: AbortSignal.timeout(15000),
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...init.headers,
    },
  })
  const result = await response.json() as T & { error?: string }
  if (!response.ok) throw new Error(result.error || 'Support request failed.')
  return result
}

export type Recipient = {member_id:string; email:string; first_name:string | null; last_name:string | null}
export async function lookupRecipient(email: string) {
  const result = await supportRequest<{recipient: Recipient}>('/api/support', {
    method:'POST', body:JSON.stringify({action:'recipient',email}),
  })
  return result.recipient
}

export function refreshSupport(userId: string) {
  return mutate(key => Array.isArray(key) && key[1] === userId &&
    ['support-stage','support-inbox','support-ticket','admin-support-unread','support-panel'].includes(key[0]))
    .catch(() => undefined)
}
