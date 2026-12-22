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
  let channel: ReturnType<SupabaseClient['channel']> | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  let delay = 1000
  const join = () => {
    if (!active) return
    const current = client.channel(topic.trim(), {config:{private:true}})
    channel = current
    current.on('broadcast', {event:'*'}, () => {
      if (current === channel) invalidate()
    }).subscribe(status => {
      if (!active || current !== channel) return
      connected?.(status === 'SUBSCRIBED')
      if (status === 'SUBSCRIBED') {
        delay = 1000
        invalidate() // Catch up on events missed while disconnected.
      } else if (status === 'CLOSED') {
        // The SDK retries transient errors itself, but a closed channel is final.
        channel = undefined
        retry = setTimeout(join, delay)
        delay = Math.min(30000, delay * 2)
      }
    })
  }
  join()
  return () => {
    active = false
    clearTimeout(timer)
    clearTimeout(retry)
    if (channel) void client.removeChannel(channel)
  }
}

export function memberTopic(owner: string) {
  const template = import.meta.env.VITE_SUPPORT_MEMBER_TOPIC
  return template?.includes('{userId}') ? template.replace('{userId}',owner) : undefined
}
