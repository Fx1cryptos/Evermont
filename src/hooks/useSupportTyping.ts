import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'

const TYPING_EXPIRY_MS = 5000
const STOP_DEBOUNCE_MS = 900

/** Ephemeral presence for one conversation. The payload carries no identity or message text. */
export function useSupportTyping(conversationId: string | undefined, enabled: boolean) {
  const [otherTyping, setOtherTyping] = useState(false)
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const stopTimer = useRef<ReturnType<typeof setTimeout> | undefined>()
  const expiryTimer = useRef<ReturnType<typeof setTimeout> | undefined>()
  const localTyping = useRef(false)

  useEffect(() => {
    setOtherTyping(false)
    localTyping.current = false
    if (!conversationId || !enabled) return
    let active = true
    let channel: ReturnType<typeof supabase.channel>
    try { channel = supabase.channel(`support-typing:${conversationId}`, { config: { private: true } }) } catch { return }
    channelRef.current = channel
    channel.on('broadcast', { event: 'typing' }, ({ payload }) => {
      if (!active || typeof payload?.typing !== 'boolean') return
      setOtherTyping(payload.typing)
      clearTimeout(expiryTimer.current)
      if (payload.typing) expiryTimer.current = setTimeout(() => setOtherTyping(false), TYPING_EXPIRY_MS)
    })
    try { channel.subscribe() } catch {
      channelRef.current = null
      void supabase.removeChannel(channel)
      return
    }
    return () => {
      active = false
      clearTimeout(stopTimer.current)
      clearTimeout(expiryTimer.current)
      if (localTyping.current) void channel.send({ type: 'broadcast', event: 'typing', payload: { typing: false } })
      localTyping.current = false
      channelRef.current = null
      setOtherTyping(false)
      void supabase.removeChannel(channel)
    }
  }, [conversationId, enabled])

  const stop = useCallback(() => {
    clearTimeout(stopTimer.current)
    if (!localTyping.current) return
    localTyping.current = false
    const channel = channelRef.current
    if (channel) void channel.send({ type: 'broadcast', event: 'typing', payload: { typing: false } })
  }, [])

  const typing = useCallback(() => {
    const channel = channelRef.current
    if (!channel) return
    if (stopTimer.current) clearTimeout(stopTimer.current)
    if (!localTyping.current) {
      localTyping.current = true
      void channel.send({ type: 'broadcast', event: 'typing', payload: { typing: true } })
    }
    stopTimer.current = setTimeout(stop, STOP_DEBOUNCE_MS)
  }, [stop])

  return { otherTyping, typing, stop }
}
