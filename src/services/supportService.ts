import { supportPages } from '../../shared/supportPages'
import { supabase } from '@/lib/supabase'

export type SupportStatus = 'open' | 'pending_member' | 'pending_support' | 'resolved' | 'closed'
export type SupportConversation = { id: string; subject: string; status: SupportStatus; created_at: string; updated_at: string }
export type SupportMessage = { id: string; conversation_id: string; sender_role: 'member' | 'support' | 'system'; body: string; created_at: string; read_by_member: boolean; read_by_support: boolean }

async function notifySupportWorker(conversationId: string): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession()
    const accessToken = data.session?.access_token
    if (!accessToken) return
    await fetch('/api/support', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'notify', conversationId }),
      signal: AbortSignal.timeout(10000),
    })
  } catch {
    // The scheduled worker will deliver queued notifications if this best-effort request fails.
  }
}

export const supportService = {
  async requestHuman(conversationId: string) {
    try {
      const { data, error } = await supabase.auth.getSession()
      const accessToken = data.session?.access_token
      if (error || !accessToken) return { data: null, error: new Error('Sign in again to request support.') }
      const response = await fetch('/api/support', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'handoff', conversationId }),
        signal: AbortSignal.timeout(15000),
      })
      const result = await response.json() as { handedOff?: boolean; status?: SupportStatus; requestedAt?: string; notificationQueued?: boolean; notificationDelivered?: boolean; error?: string }
      if (!response.ok || !result.handedOff) return { data: null, error: new Error(result.error || 'We could not confirm your request. Please try again.') }
      return { data: result, error: null }
    } catch {
      return { data: null, error: new Error('We could not confirm your request. Please try again.') }
    }
  },
  async listConversations(userId: string) {
    const { data, error } = await supabase.from('support_conversations').select('id,subject,status,created_at,updated_at').eq('user_id', userId).order('updated_at', { ascending: false }).order('id', { ascending: false })
    return { data: (data || []) as SupportConversation[], error }
  },
  async getConversation(userId: string, id: string) {
    const { data, error } = await supabase.from('support_conversations').select('id,subject,status,created_at,updated_at').eq('id', id).eq('user_id', userId).maybeSingle()
    return { data: data as SupportConversation | null, error }
  },
  async listMessages(userId: string, conversationId: string) {
    const conversation = await this.getConversation(userId, conversationId)
    if (conversation.error || !conversation.data) return { data: [] as SupportMessage[], error: conversation.error || new Error('Conversation not found') }
    const { data, error } = await supportPages((start, end) => supabase.from('support_messages').select('id,conversation_id,sender_role,body,created_at,read_by_member,read_by_support').eq('conversation_id', conversationId).eq('is_internal', false).order('created_at', { ascending: true }).order('id').range(start, end))
    return { data: (data || []) as SupportMessage[], error }
  },
  async submit(requestId: string, ticket: string | null, subject: string | null, body: string) {
    try {
      const { data, error } = await supabase.rpc('submit_member_support_message', {
        p_request: requestId, p_ticket: ticket, p_subject: subject, p_body: body.trim(),
      }).abortSignal(AbortSignal.timeout(15000))
      if (error || typeof data !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(data) || (ticket && data !== ticket))
        return { data: null, error: error || new Error('No persistence confirmation') }
      void notifySupportWorker(data)
      return { data, error: null }
    } catch {
      return { data: null, error: new Error('No persistence confirmation') }
    }
  },
  async askAssistant(conversationId: string) {
    const { data } = await supabase.auth.getSession()
    if (!data.session) throw new Error('Sign in again to ask the assistant.')
    const response = await fetch('/api/support', {
      method: 'POST', headers: { Authorization: 'Bearer ' + data.session.access_token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'assistant', conversationId }), signal: AbortSignal.timeout(20000),
    })
    const result = await response.json()
    if (response.ok && result.answered === true) return
    if (result.reason === 'provider_failed') throw new Error('The AI provider did not return a usable answer.')
    if (result.reason === 'provider_unavailable') throw new Error('No AI provider is available.')
    throw new Error('No AI reply was confirmed.')
  },
}
