import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type { Notification } from '@/types'
import { supabase } from '@/lib/supabase'
import { notificationService as service } from '@/services/notificationService'

type Snapshot = { owner: string; rows: Notification[]; count: number | undefined; error?: string }
let channelId = 0

export function useNotifications(userId?: string) {
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [saving, setSaving] = useState<string>()
  const refresh = useRef<() => void>(() => {})
  const current = userId && snapshot?.owner === userId ? snapshot : undefined

  useEffect(() => {
    setSnapshot(undefined)
    setSaving(undefined)
    if (!userId || service.available === false) return
    let live = true, connected = false, fetching = false, queued = false
    let channel: ReturnType<typeof supabase.channel> | undefined
    // Never render change payloads. Serialize reads and repeat if an event raced the query.
    async function load() {
      if (!live || !userId) return
      if (fetching) { queued = true; return }
      fetching = true
      do {
        queued = false
        try {
          const [rows, count] = await Promise.all([
            service.getNotifications(userId), service.getUnreadCount(userId).catch(() => undefined),
          ])
          if (live && !queued) setSnapshot({
            owner:userId, rows, count,
            error: count === undefined ? 'Unread count unavailable.' : undefined,
          })
        } catch {
          connected = false
          if (live && !queued) setSnapshot(previous => ({owner:userId, rows:previous?.owner === userId ? previous.rows : [], count:undefined, error:'Alerts could not be refreshed.'}))
        }
      } while (live && queued)
      fetching = false
    }
    refresh.current = load
    const resume = () => { if (!document.hidden) void load() }
    const offline = () => { connected = false }
    try {
      channel = supabase.channel('alerts:' + userId + ':' + ++channelId)
      for (const event of ['INSERT','UPDATE'] as const) {
        channel.on('postgres_changes', {event, schema:'public', table:'notifications', filter:'user_id=eq.'+userId},
          payload => { if ('user_id' in payload.new && payload.new.user_id === userId) void load() })
      }
      channel.subscribe(status => {
        connected = status === 'SUBSCRIBED'
        if (connected) void load()
      })
    } catch { offline() }
    void load()
    // A joined channel alone does not establish publication membership.
    let ticks = 0
    const timer = setInterval(() => {
      if (!connected || ++ticks >= 10) { ticks = 0; resume() }
    }, 30000)
    window.addEventListener('online', resume)
    window.addEventListener('offline', offline)
    document.addEventListener('visibilitychange', resume)
    return () => {
      live = false
      refresh.current = () => {}
      clearInterval(timer)
      window.removeEventListener('online', resume)
      window.removeEventListener('offline', offline)
      document.removeEventListener('visibilitychange', resume)
      if (channel) void supabase.removeChannel(channel)
    }
  }, [userId])

  async function write(action: (owner:string) => Promise<void>) {
    if (!userId || saving === userId) return
    const reload = refresh.current
    setSaving(userId)
    try {
      await action(userId)
      reload()
    } catch {
      if (reload === refresh.current) setSnapshot(previous => ({owner:userId, rows:previous?.owner === userId ? previous.rows : [], count:undefined, error:'Could not update alerts. Try again.'}))
    } finally {
      if (reload === refresh.current) setSaving(undefined)
    }
  }

  return {
    unavailable: service.available === false,
    notifications: current?.rows ?? [], unreadCount: current?.error ? undefined : current?.count,
    loading: service.available !== false && !!userId && !current, updating: !!userId && saving === userId, error: service.available === false ? 'Member notifications are unavailable.' : current?.error,
    retry: () => refresh.current(),
    markAsRead: (id:string) => write(owner => service.markAsRead(id,owner)),
    markAllAsRead: () => write(owner => service.markAllAsRead(owner)),
    deleteNotification: (id:string) => write(owner => service.deleteNotification(id,owner)),
  }
}

export const NotificationContext = createContext<ReturnType<typeof useNotifications> | null>(null)
export function usePortalAlerts() {
  const alerts = useContext(NotificationContext)
  if (!alerts) throw Error('Alerts require the member shell.')
  return alerts
}
