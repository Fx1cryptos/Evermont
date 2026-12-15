import type { SupabaseClient } from '@supabase/supabase-js'

/** Broadcast payloads never supply message content or counts. Re-read with current permissions. */
export function subscribeToInbox(client: SupabaseClient, topic: string | undefined, refresh: () => void, connected?: (value:boolean) => void) {
  connected?.(false)
  if (!topic?.trim()) return () => {}
  let active = true
  let timer: ReturnType<typeof setTimeout> | undefined
  const invalidate = () => {
    if (!active || timer) return
    timer = setTimeout(() => { timer = undefined; if (active) refresh() }, 150)
  }
  const channel = client.channel(topic.trim(), {config:{private:true}})
    .on('broadcast', {event:'*'}, invalidate)
    .subscribe(status => {
      if (!active) return
      connected?.(status === 'SUBSCRIBED')
      if (status === 'SUBSCRIBED') invalidate()
    })
  return () => {
    active = false
    clearTimeout(timer)
    void client.removeChannel(channel)
  }
}

export function memberTopic(owner: string) {
  const template = import.meta.env.VITE_SUPPORT_MEMBER_TOPIC
  return template?.includes('{userId}') ? template.replace('{userId}',owner) : undefined
}
