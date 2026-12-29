import { supabase } from '@/lib/supabase'

export type SupportStatus = 'open' | 'pending_member' | 'pending_support' | 'resolved' | 'closed'
export type SupportConversation = {
  id: string
  subject: string
  status: SupportStatus
  created_at: string
  updated_at: string
  assistant_resumed?: boolean
  human_requested?: boolean
  assigned_to?: string | null
  unread?: { count: number }[]
  support_messages?: Pick<SupportMessage, 'body' | 'sender_role' | 'read_by_member'>[]
}
export type SupportMessage = {
  id: string
  conversation_id: string
  sender_role: 'member' | 'support' | 'system'
  read_by_support: boolean
  read_by_member: boolean
  body: string
  created_at: string
}
export type MemberSupportNotice = Pick<SupportMessage,
  'id' | 'conversation_id' | 'sender_role' | 'body' | 'created_at' | 'read_by_member'> &
  { subject: string }

export async function memberAction(
  conversationId: string,
  action: 'notify' | 'handoff' | 'read' | 'assistant',
  ids?: string[],
): Promise<boolean> {
  try {
    const { data } = await supabase.auth.getSession()
    const accessToken = data.session?.access_token
    if (!accessToken) return false
    const response = await fetch('/api/support', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, conversationId, ids }),
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) return false
    if (action === 'notify') return true
    const result = await response.json()
    if (action === 'handoff') return result.requested === true
    if (action === 'assistant') return result.answered === true
    return result.read === true && Array.isArray(result.readMessageIds) &&
      !!ids?.length && ids.every(id => result.readMessageIds.includes(id))
  } catch {
    return false
  }
}

// Report known rejections only. A lost connection or unknown completion status
// can arrive after commit; preserve the request key in either case.
export function submissionFailure(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error &&
      typeof error.code === 'string' && /^(?:22...|23...|42501|P0001)$/.test(error.code)) {
    return error.code === '42501'
      ? 'Your message was not saved. Support rejected the write for this account. Your draft is here.'
      : 'Your message was not saved. The database rejected the submission. Your draft is here.'
  }
  return 'Delivery could not be confirmed. Your draft is here. Please try sending again.'
}

export const supportService = {
  async getMemberNotices(userId: string, pageSize = 200) {
    const conversations: Array<{id:string;subject:string}> = []
    for (let start = 0; ; start += pageSize) {
      const {data,error} = await supabase.from('support_conversations')
        .select('id,subject').eq('user_id',userId)
        .order('updated_at',{ascending:false}).order('id').range(start,start+pageSize-1)
      if (error) return {data:[] as MemberSupportNotice[],unreadCount:null as number|null,conversationIds:[] as string[],error}
      const page = data ?? []
      conversations.push(...page)
      if (page.length < pageSize) break
    }
    const conversationIds = [...new Set(conversations.map(conversation=>conversation.id))]
    if (!conversations.length) return {data:[] as MemberSupportNotice[],unreadCount:0,conversationIds,error:null}

    const subjects = new Map(conversations.map(conversation=>[conversation.id,conversation.subject]))
    const unreadCounts:number[] = []
    const recent:MemberSupportNotice[] = []
    for (let start = 0; start < conversationIds.length; start += 100) {
      const ids = conversationIds.slice(start,start+100)
      const [unread,messages] = await Promise.all([
        supabase.from('support_messages').select('id',{count:'exact',head:true})
          .in('conversation_id',ids).eq('is_internal',false)
          .in('sender_role',['support','system']).eq('read_by_member',false),
        supabase.from('support_messages')
          .select('id,conversation_id,sender_role,body,created_at,read_by_member')
          .in('conversation_id',ids).eq('is_internal',false)
          .in('sender_role',['support','system'])
          .order('created_at',{ascending:false}).order('id',{ascending:false}).limit(20),
      ])
      if (unread.error || unread.count === null || !Number.isSafeInteger(unread.count) || unread.count < 0 ||
          messages.error || !Array.isArray(messages.data) || messages.data.some(message =>
            !ids.includes(message.conversation_id) || !['support','system'].includes(message.sender_role)))
        return {data:[] as MemberSupportNotice[],unreadCount:null as number|null,conversationIds,error:unread.error || messages.error || new Error('Support notices unavailable')}
      unreadCounts.push(unread.count)
      recent.push(...(messages.data ?? []).map(message=>({
        ...(message as Omit<MemberSupportNotice,'subject'>),
        subject:subjects.get(message.conversation_id) ?? 'Support conversation',
      })))
    }
    recent.sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id))
    return {data:recent.slice(0,20),unreadCount:unreadCounts.reduce((sum,count)=>sum+count,0),conversationIds,error:null}
  },
  async markMemberNoticeRead(userId: string, conversationId: string, messageId: string) {
    const owned = await this.getConversation(userId,conversationId)
    if (owned.error || !owned.data) return false
    return memberAction(conversationId,'read',[messageId])
  },
  async incomingCount(owner: string) {
    const result = await supabase.from('support_messages')
      .select('id,support_conversations!inner(user_id)', { head: true, count: 'exact' })
      .eq('support_conversations.user_id', owner)
      .eq('is_internal', false).eq('read_by_member', false).in('sender_role', ['support','system'])
    if (result.error || result.count === null || !Number.isSafeInteger(result.count) || result.count < 0) throw Error('Message count unavailable')
    return result.count
    },
  async listConversations(userId: string) {
    const rows: SupportConversation[] = []
    for (;;) {
      const { data, error } = await supabase
        .from('support_conversations')
        .select(
          'id,subject,status,created_at,updated_at,support_messages(body,sender_role,read_by_member),unread:support_messages(count)',
        )
        .eq('user_id', userId)
        .eq('unread.is_internal', false)
        .eq('unread.read_by_member', false)
        .in('unread.sender_role', ['support','system'])
        .eq('support_messages.is_internal', false)
        .order('created_at', { referencedTable: 'support_messages', ascending: false })
        .order('id', { referencedTable: 'support_messages', ascending: false })
        .limit(1, { referencedTable: 'support_messages' })
        .order('updated_at', { ascending: false })
        .order('id').range(rows.length, rows.length + 99)
      if (error || !data?.length) return { data: rows, error }
      rows.push(...data as SupportConversation[])
      if (data.length < 100) return { data: rows, error: null }
    }
  },
  async getConversation(userId: string, id: string) {
    const baseFields = 'id,subject,status,assigned_to,created_at,updated_at'
    const read = (fields: string) => supabase.from('support_conversations')
      .select(fields).eq('id', id).eq('user_id', userId).maybeSingle()
    let result = await read(baseFields + ',human_requested,assistant_resumed')
    // Older installations support staff messaging without the AI handoff columns.
    if (result.error?.code === '42703') result = await read(baseFields)
    const { data, error } = result
    return { data: data as unknown as SupportConversation | null, error }
  },
  async listMessages(userId: string, conversationId: string) {
    const conversation = await this.getConversation(userId, conversationId)
    if (conversation.error || !conversation.data)
      return {
        data: [] as SupportMessage[],
        error: conversation.error || new Error('Conversation not found'),
      }
    const messages: SupportMessage[] = []
    const size = 200
    for (let start = 0; ; start += size) {
      const { data, error } = await supabase
        .from('support_messages')
        .select('id,conversation_id,sender_role,body,created_at,read_by_member,read_by_support')
        .eq('conversation_id', conversationId)
        .eq('is_internal', false)
        .order('created_at')
        .order('id')
        .range(start, start + size - 1)
      if (error) return { data: [], error }
      if (!Array.isArray(data) || data.some(row => row?.conversation_id !== conversationId)) {
        return { data: [], error: new Error('Conversation history could not be verified.') }
      }
      messages.push(...(data as SupportMessage[]))
      if (!data || data.length < size) break
    }
    const seen = new Set<string>()
    const history = messages.filter(message => {
      if (!message.id) return true
      if (seen.has(message.id)) return false
      seen.add(message.id)
      return true
    })
    return { data: history, error: null }
  },
  // The database commits the ticket, message and outbox event before acknowledging.
  async submit(requestId: string, ticket: string | null, subject: string | null, body: string, authorization?: string) {
    const request = supabase.rpc('submit_member_support_message', {
      p_request: requestId, p_ticket: ticket, p_subject: subject, p_body: body.trim(),
    }).abortSignal(AbortSignal.timeout(15000))
    if (authorization) request.setHeader('Authorization',authorization)
    const result = await request
    if (result.error) return result
    if (typeof result.data !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(result.data)
        || (ticket !== null && result.data !== ticket)) {
      return { data: null, error: new Error('Support did not confirm the conversation.') }
    }
    void memberAction(result.data, 'notify')
    return result
  },
  async createConversation(userId: string, subject: string, body: string) {
    const { data: conversation, error: conversationError } = await supabase
      .from('support_conversations')
      .insert({ user_id: userId, subject: subject.trim() })
      .select('id,subject,status,created_at,updated_at')
      .single()
    if (conversationError || !conversation)
      return { data: null, error: conversationError || new Error('Conversation could not be created') }
    const { error: messageError } = await supabase
      .from('support_messages')
      .insert({
        conversation_id: conversation.id,
        sender_id: userId,
        sender_role: 'member',
        body: body.trim(),
        is_internal: false,
      })
    if (!messageError) void memberAction(conversation.id, 'notify')
    return { data: conversation as SupportConversation, error: messageError }
  },
  async sendMessage(userId: string, conversationId: string, body: string) {
    const conversation = await this.getConversation(userId, conversationId)
    if (conversation.error || !conversation.data)
      return { error: conversation.error || new Error('Conversation not found') }
    if (['closed', 'resolved'].includes(conversation.data.status))
      return { error: new Error('This conversation is closed.') }
    const result = await supabase
      .from('support_messages')
      .insert({
        conversation_id: conversationId,
        sender_id: userId,
        sender_role: 'member',
        body: body.trim(),
        is_internal: false,
      })
    if (!result.error) void memberAction(conversationId, 'notify')
    return result
  },
}
