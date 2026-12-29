import type { SupabaseClient } from '@supabase/supabase-js'

type Scope = { staffId: string } | { owner: string; ticket?: string; tickets?: string[] }

// Never merge event payloads into the UI. Read through the existing authorized queries.
export function watchSupport(client: SupabaseClient, scope: Scope, refresh: () => void) {
  const staff = 'staffId' in scope
  const name = staff ? 'staff-inbox-' + scope.staffId : 'member-support-' + scope.owner + '-' + (scope.ticket || 'inbox')
  // removeChannel is asynchronous, and the SDK reuses channels by topic.
  // A newly mounted thread must not attach to the previous route's closing channel.
  let channel: ReturnType<SupabaseClient['channel']> | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let active = true
  const invalidate = () => {
    if (!active || timer !== undefined) return
    timer = setTimeout(() => { timer = undefined; if (active) refresh() }, 150)
  }
  // A disabled transport must not prevent authorized HTTP reads or sends.
  try {
    channel = client.channel(name + '-' + crypto.randomUUID())
    // An inbox belongs to a member; last_message_at on its conversations changes on insert.
    for (const event of ['INSERT', 'UPDATE'] as const) {
      channel.on('postgres_changes', {event, schema:'public', table:'support_conversations',
        ...(!staff && {filter:scope.ticket ? 'id=eq.'+scope.ticket : 'user_id=eq.'+scope.owner})}, invalidate)
      if (staff) channel.on('postgres_changes', {event, schema:'public', table:'support_messages'}, invalidate)
      else {
        const tickets = scope.ticket ? [scope.ticket] : [...new Set(scope.tickets ?? [])]
        for (const ticket of tickets) channel.on('postgres_changes', {
          event,schema:'public',table:'support_messages',filter:'conversation_id=eq.'+ticket,
        },invalidate)
      }
    }
    channel.subscribe(status => { if (status === 'SUBSCRIBED') invalidate() })
  } catch {
    // Inbox and ticket SWR polling continues independently.
    invalidate()
  }
  return () => {
    active = false
    clearTimeout(timer)
    if (channel) void client.removeChannel(channel)
  }
}

export function subscribeToInbox(client: SupabaseClient, staffId: string, refresh: () => void) {
  return watchSupport(client,{staffId},refresh)
}
