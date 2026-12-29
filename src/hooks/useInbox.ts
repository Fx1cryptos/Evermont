import { useEffect } from 'react'
import useSWR, { useSWRConfig } from 'swr'
import { supportService } from '@/services/supportService'
import { supabase } from '@/lib/supabase'
import { watchSupport } from '@/lib/supportRealtime'

export function useInboxUpdates(owner: string | undefined, staff = false) {
  const { mutate } = useSWRConfig()
  useEffect(() => {
    if (!owner) return
    const keys = staff ? ['admin-support-unread','support-inbox','support-ticket','command-overview']
      : ['member-unread','support-list','member-thread']
    return watchSupport(supabase, staff ? { staffId: owner } : { owner }, () => {
      void mutate(key => Array.isArray(key) && key[1] === owner && keys.includes(key[0]))
        .catch(() => undefined)
    })
  }, [owner, staff, mutate])
}

export function useIncomingCount(userId?: string) {
  useInboxUpdates(userId)
  const { data, error } = useSWR(userId ? ['member-unread', userId] : null,
    ([, owner]) => supportService.incomingCount(owner),
    { refreshInterval: 15000 })
  return error ? undefined : data
}
