import type { SupabaseClient } from '@supabase/supabase-js'

type Scope = { staffId: string } | { owner: string; ticket?: string }

// Never merge event payloads into the UI. Read through the existing authorized queries.
export function watchSupport(client: SupabaseClient, scope: Scope, refresh: () => void) {
  const staff = 'staffId' in scope
  const name = staff ? 'staff-inbox-' + scope.staffId : 'member-support-' + scope.owner + '-' + (scope.ticket || 'inbox')
  // removeChannel is asynchronous, and the SDK reuses channels by topic.
  // A newly mounted thread must not attach to the previous route's closing channel.
  const channel = client.channel(name + '-' + crypto.randomUUID())
  let timer: ReturnType<typeof setTimeout> | undefined
  let active = true
  const invalidate = () => {
    if (!active || timer !== undefined) return
    timer = setTimeout(() => { timer = undefined; if (active) refresh() }, 150)
  }
  // An inbox belongs to a member; last_message_at on its conversations changes on insert.
  for (const event of ['INSERT', 'UPDATE'] as const) {
    channel.on('postgres_changes', {event, schema:'public', table:'support_conversations',
      ...(!staff && {filter:scope.ticket ? 'id=eq.'+scope.ticket : 'user_id=eq.'+scope.owner})}, invalidate)
    if (staff || scope.ticket) channel.on('postgres_changes', {event, schema:'public', table:'support_messages',
      ...(!staff && {filter:'conversation_id=eq.'+scope.ticket})}, invalidate)
  }
  channel.subscribe(status => { if (status === 'SUBSCRIBED') invalidate() })
  return () => {
    active = false
    clearTimeout(timer)
    void client.removeChannel(channel)
  }
}

export function subscribeToInbox(client: SupabaseClient, staffId: string, refresh: () => void) {
  return watchSupport(client,{staffId},refresh)
}
