import { createContext, useContext, useEffect, useState } from 'react'
import { Mail } from 'lucide-react'
import { Link } from 'react-router-dom'
import useSWR, { useSWRConfig } from 'swr'
import { supabase } from '@/lib/supabase'
import { memberTopic, subscribeToInbox } from '@/lib/supportRealtime'
import { supportService } from '@/services/supportService'
import { ROUTES } from '@/constants/routes'

export const SupportConnection = createContext(false)

// The shell owns the subscription so the badge, embedded inbox and open case
// never join competing channels for the same member.
export function useMemberInbox(owner?: string) {
  const { mutate } = useSWRConfig()
  const [connected, setConnected] = useState(false)
  useEffect(() => {
    if (!owner) return
    return subscribeToInbox(supabase, memberTopic(owner), () => {
      void mutate(key => Array.isArray(key) && key[1] === owner &&
        ['member-unread','support-list','member-thread','support-stage'].includes(key[0])).catch(() => undefined)
    }, setConnected)
  }, [owner, mutate])
  return connected
}

export function SupportConnectionStatus() {
  const connected = useContext(SupportConnection)
  return <p className="text-xs" role="status">{connected ? 'Private channel connected' : 'Live updates unavailable · Refreshing periodically'}</p>
}

export function SupportBadge({ owner }: { owner?: string }) {
  const { data,error } = useSWR(owner ? ['member-unread',owner] : null,
    ([,id]) => supportService.unreadSummary(id), {refreshInterval:15000})
  const count = error ? undefined : data?.count
  return <Link to={count && data?.latest ? `${ROUTES.SUPPORT}/${data.latest}` : ROUTES.SUPPORT}
    className="relative grid size-11 place-items-center rounded-xl border border-slate-200 bg-white text-[#080A9F] hover:bg-blue-50"
    aria-label={count == null ? 'Messages, unread count unavailable' : `Messages, ${count} unread`}>
    <Mail size={21} aria-hidden="true" />
    {!!count && <span aria-live="polite" className="absolute -right-1 -top-1 min-w-5 rounded-full bg-[#C9A44C] px-1 text-center text-xs font-bold leading-5 text-[#07143D]">{count>99?'99+':count}</span>}
  </Link>
}
