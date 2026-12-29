import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { supportService, type MemberSupportNotice } from '@/services/supportService'
import { watchSupport } from '@/lib/supportRealtime'

type NotificationSnapshot = {
  ownerId: string | undefined
  messages: MemberSupportNotice[]
  unreadCount: number | null
  loading: boolean
  error: boolean
  conversationIds: string[]
}

const emptySnapshot = (ownerId: string | undefined): NotificationSnapshot => ({
  ownerId,messages:[],unreadCount:ownerId ? null : 0,loading:Boolean(ownerId),error:false,conversationIds:[],
})

export function useSupportNotifications(userId: string | undefined) {
  const [snapshot,setSnapshot] = useState<NotificationSnapshot>(()=>emptySnapshot(userId))
  const visible = snapshot.ownerId === userId ? snapshot : emptySnapshot(userId)
  const request = useRef(0)
  const activeOwner = useRef(userId)

  // Owner-tagged rendering hides the previous member synchronously, before an
  // effect or network request can run. Invalidate its in-flight responses too.
  if (activeOwner.current !== userId) {
    activeOwner.current = userId
    request.current++
  }

  const refresh = useCallback(async() => {
    if (!userId) {
      setSnapshot(emptySnapshot(undefined))
      return
    }
    if (activeOwner.current !== userId) return
    const current = ++request.current
    setSnapshot(previous=>previous.ownerId === userId
      ? {...previous,loading:true,error:false}
      : emptySnapshot(userId))
    try {
      const result = await supportService.getMemberNotices(userId)
      if (activeOwner.current !== userId || current !== request.current) return
      if (result.error || result.unreadCount === null) throw result.error || new Error('Unread count unavailable')
      setSnapshot({ownerId:userId,messages:result.data,unreadCount:result.unreadCount,
        loading:false,error:false,conversationIds:result.conversationIds})
    } catch {
      if (activeOwner.current === userId && current === request.current)
        setSnapshot({...emptySnapshot(userId),loading:false,error:true})
    } finally {
      if (activeOwner.current === userId && current === request.current)
        setSnapshot(previous=>previous.ownerId === userId ? {...previous,loading:false} : previous)
    }
  },[userId])

  useEffect(() => {
    void refresh()
    if (!userId || typeof window === 'undefined' || typeof document === 'undefined') return
    const resume = () => { if (!document.hidden) void refresh() }
    const interval = setInterval(resume, 30000)
    window.addEventListener('online',resume)
    document.addEventListener('visibilitychange',resume)
    const generation = request
    return () => {
      generation.current++
      clearInterval(interval)
      window.removeEventListener('online',resume)
      document.removeEventListener('visibilitychange',resume)
    }
  },[refresh,userId])

  const conversationKey = visible.conversationIds.join(',')
  useEffect(() => {
    if (!userId) return
    const tickets = conversationKey ? conversationKey.split(',') : []
    return watchSupport(supabase,{owner:userId,tickets},()=>void refresh())
  },[conversationKey,refresh,userId])

  const markRead = useCallback(async(message:MemberSupportNotice) => {
    if (!userId || message.read_by_member) return true
    const saved = await supportService.markMemberNoticeRead(userId,message.conversation_id,message.id)
    if (saved) await refresh()
    return saved
  },[refresh,userId])

  return {messages:visible.messages,unreadCount:visible.unreadCount,
    loading:visible.loading,error:visible.error,refresh,markRead}
}
