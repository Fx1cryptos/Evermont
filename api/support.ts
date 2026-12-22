import { isTerminalCase } from '../shared/supportCategories.js'
import { staffConversation, verifiedRecipient } from './_lib/staffConversation.js'
import type { RequestLike, ResponseLike } from './_lib/support.js'
import { getBearerToken, authenticateSupportUser, canManageSupport, canViewSupport, getQueryString, getString, getSupabaseAdmin, setJsonHeaders } from './_lib/support.js'
import { deliveryReviewed, processConversationNotification } from './_lib/notifications.js'

import { assistMember } from './_lib/assistant.js'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function bodyRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null
}

export default async function handler(request: RequestLike, response: ResponseLike): Promise<void> {
  setJsonHeaders(response, 'GET, POST, PATCH, OPTIONS')
  if (request.method === 'OPTIONS') {
    response.status(204).end()
    return
  }

  const token = getBearerToken(request)
  if (!token) {
    response.status(401).json({ error: 'Sign in to continue.' })
    return
  }
  let operation = 'authentication'
  let client
  try {
    client = getSupabaseAdmin()
    const user = await authenticateSupportUser(client, request)
    if (!user) {
      response.status(401).json({ error: 'Sign in to continue.' })
      return
    }

    if (request.method === 'GET') {
      if (!canViewSupport(user)) {
        response.status(403).json({ error: 'You do not have permission to view support tickets.' })
        return
      }
      operation = 'unread count'
      if (getQueryString(request, 'summary') === 'unread') {
        const { count, error } = await client.from('support_messages').select('id',{count:'exact',head:true})
          .eq('sender_role','member').eq('read_by_support',false).eq('is_internal',false)
        if (error || count === null) throw error ?? new Error('Unread count unavailable')
        const handoffs = await client.from('support_conversations').select('id',{count:'exact',head:true})
          .eq('human_requested',true).eq('status','pending_support').is('assigned_to',null)
        response.status(200).json({ unread: count, waiting: handoffs.error ? null : handoffs.count })
        return
      }
      const id = getQueryString(request, 'id')
      if (id) {
        if (!UUID_PATTERN.test(id)) {
          response.status(400).json({ error: 'Invalid ticket ID.' })
          return
        }
        operation = 'ticket lookup'
        const { data: conversation, error } = await client.from('support_conversations')
          .select('id,user_id,subject,status,priority,assigned_to,last_message_at,created_at,updated_at')
          .eq('id', id)
          .maybeSingle()
        if (error) throw error
        if (!conversation) {
          response.status(404).json({ error: 'Support ticket not found.' })
          return
        }
        const { data: memberData } = await client.auth.admin.getUserById(conversation.user_id)
        operation = 'message history'
        const messages = []
        for (let offset = 0; ; offset += 200) {
          let query = client.from('support_messages')
            .select('id,conversation_id,sender_id,sender_role,body,is_internal,read_by_member,read_by_support,created_at')
            .eq('conversation_id', id).order('created_at').order('id').range(offset, offset + 199)
          if (!canManageSupport(user)) query = query.eq('is_internal',false)
          const {data:page,error:loadError} = await query
          if (loadError) throw loadError
          messages.push(...(page || []))
          if (!page || page.length < 200) break
        }
        const accounts = await client.from('accounts').select('account_number').eq('user_id', conversation.user_id)
        const accountRefs = (accounts.data || []).flatMap(row =>
          typeof row.account_number === 'string' && row.account_number.length >= 4 ? ['••••' + row.account_number.slice(-4)] : [])
        const metadata = memberData.user?.user_metadata ?? {}
        const name = [metadata.first_name, metadata.last_name].filter(Boolean).join(' ')
          || metadata.full_name
          || metadata.name
          || null
        response.status(200).json({
          conversation: { ...conversation, human_requested: (await client.from('support_conversations').select('human_requested').eq('id',id).maybeSingle()).data?.human_requested },
          notification: (await client.from('support_notification_outbox').select('status').eq('conversation_id',id).order('created_at',{ascending:false}).limit(1).maybeSingle()).data?.status,
          member: { accountRefs, name: typeof name === 'string' ? name : null, email: memberData.user?.email ?? null },
          messages: messages ?? [],
        })
        return
      }

      const status = getQueryString(request, 'status')
      const priority = getQueryString(request, 'priority')
      const query = getQueryString(request, 'q')?.toLocaleLowerCase() ?? ''
      const page = Math.max(0, Math.min(100000, Number.parseInt(getQueryString(request,'page') || '0',10) || 0))
      const pageSize = 40
      operation = 'inbox'
      let conversationsQuery = client.from('support_conversations')
        .select('id,user_id,subject,status,priority,assigned_to,last_message_at,created_at,updated_at,latest:support_messages(body,created_at),unread:support_messages(count)')
        .eq('latest.is_internal',false).order('created_at',{referencedTable:'latest',ascending:false})
        .order('id',{referencedTable:'latest',ascending:false}).limit(1,{referencedTable:'latest'})
        .eq('unread.is_internal',false).eq('unread.sender_role','member').eq('unread.read_by_support',false)
        .order('last_message_at', { ascending: false })
        .order('id').range(page*pageSize,(page+1)*pageSize)
      if (status && status !== 'all') conversationsQuery = conversationsQuery.eq('status', status)
      if (priority && priority !== 'all') conversationsQuery = conversationsQuery.eq('priority', priority)
      if (query) {
        const text = query.replace(/[^\p{L}\p{N} -]/gu,' ').trim().slice(0,120)
        if (UUID_PATTERN.test(text)) conversationsQuery = conversationsQuery.eq('id',text)
        else if (text) conversationsQuery = conversationsQuery.ilike('subject','%'+text+'%')
        else { response.status(200).json({conversations:[],hasMore:false}); return }
      }
      const { data: conversations, error } = await conversationsQuery
      if (error) throw error
      const filtered = (conversations || []).slice(0,pageSize)
      const owners = [...new Set(filtered.map(row=>row.user_id))]
      const profiles = owners.length ? await client.from('profiles').select('id,first_name,last_name').in('id',owners) : {data:[]}
      const names = new Map((profiles.data || []).map(p=>[p.id,[p.first_name,p.last_name].filter(Boolean).join(' ')]))
      response.status(200).json({ hasMore:(conversations || []).length > pageSize, conversations: filtered.map(({latest, unread, ...item}) => ({
        ...item,
        memberName:names.get(item.user_id) || null,
        unreadCount: unread?.[0]?.count ?? 0,
        previewAt: latest?.[0]?.created_at ?? null,
        preview: latest?.[0]?.body ?? '',
      })) })
      return
    }

    operation = 'ticket update'
    if (request.method === 'POST') {
      const body = bodyRecord(request.body)
      const action = getString(body?.action, 20)
      let conversationId = getString(body?.conversationId, 36)
      if (!['notify','handoff','read','assistant'].includes(action || '') && !canManageSupport(user)) {
        response.status(403).json({ error: 'You do not have permission to respond to support tickets.' })
        return
      }
      if (action === 'recipient' || action === 'start') {
        if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
          response.status(403).json({error:'Administrator access required.'}); return
        }
        operation = 'verified recipient lookup'
        const email = getString(body?.email, 254)?.toLowerCase()
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          response.status(400).json({error:'Enter a complete member email address.'}); return
        }
        const recipient = await verifiedRecipient(client,email)
        if (!recipient) { response.status(404).json({error:'No unique verified member found.'}); return }
        if (action === 'recipient') { response.status(200).json({recipient}); return }
        const subject = getString(body?.subject,120)
        if (recipient.member_id !== body?.memberId || !subject || !getString(body?.message,4000) ||
            typeof body?.requestId !== 'string' || !UUID_PATTERN.test(body.requestId)) {
          response.status(400).json({error:'Verify the recipient, subject and message.'}); return
        }
        operation = 'start conversation'
        // Resolve a lost acknowledgement before opening another case, even after closure.
        const prior = await client.from('support_messages').select('id,conversation_id,body,created_at')
          .eq('id',body.requestId).eq('sender_id',user.id).eq('sender_role','support').eq('is_internal',false).maybeSingle()
        if (prior.error) throw prior.error
        if (prior.data) {
          const original = await client.from('support_conversations').select('id').eq('id',prior.data.conversation_id)
            .eq('user_id',recipient.member_id).eq('subject',subject).maybeSingle()
          if (original.error) throw original.error
          if (!original.data || prior.data.body !== getString(body.message,4000)) {
            response.status(409).json({error:'Conflicting message request.'}); return
          }
          response.status(200).json({conversationId:original.data.id,message:{id:prior.data.id,created_at:prior.data.created_at}}); return
        }
        conversationId = await staffConversation(client,recipient.member_id,subject)
        // Confirm ownership even after a concurrent insert or a key conflict.
        const check = await client.from('support_conversations').select('id').eq('id',conversationId)
          .eq('user_id',recipient.member_id).eq('subject',subject).not('status','in','(resolved,closed,resolved_successfully)').maybeSingle()
        if (check.error) throw check.error
        if (!check.data) { response.status(409).json({error:'Case changed. Refresh before sending.'}); return }
      }
      if (!conversationId || !UUID_PATTERN.test(conversationId)) {
        response.status(400).json({ error: 'A valid ticket ID is required.' })
        return
      }
      const { data: conversation, error: ticketError } = await client.from('support_conversations')
        .select('id,user_id,status')
        .eq('id', conversationId)
        .maybeSingle()
      if (ticketError) throw ticketError
      if (!conversation) {
        response.status(404).json({ error: 'Support ticket not found.' })
        return
      }

      if (action === 'staff-read') {
        const ids = body?.messageIds
        if (!Array.isArray(ids) || !ids.length || ids.length > 100 || !ids.every(id => typeof id === 'string' && UUID_PATTERN.test(id))) {
          response.status(400).json({error:'Invalid message receipt.'}); return
        }
        const receipt = await client.from('support_messages').update({read_by_support:true})
          .eq('conversation_id',conversationId).eq('sender_role','member').eq('is_internal',false)
          .eq('read_by_support',false).in('id',ids)
        if (receipt.error) throw Error('Message receipt unavailable')
        response.status(200).json({ok:true}); return
      }

      if (['notify','handoff','read','assistant'].includes(action || '')) {
        if (user.roleUnavailable || user.role || conversation.user_id !== user.id) {
          response.status(403).json({ error: 'You cannot process notifications for another member.' })
          return
        }
        if (action === 'assistant') {
          const answered = await assistMember(client, conversationId, user.id)
          response.status(200).json({ answered })
          return
        }
        if (action === 'handoff') {
          operation = 'member handoff'
          const {data,error} = await getSupabaseAdmin(token).rpc('route_support_case', {
            p_id:conversationId, p_action:'handoff',
          })
          if (error) throw error
          response.status(!data ? 409 : 200).json(!data ? {error:'Handoff unavailable. Send a normal message to support.'} : {requested:true})
          return
        }
        if (action === 'read') {
          const ids = body?.ids ?? body?.messageIds
          if (!Array.isArray(ids) || !ids.length || ids.length > (body?.ids ? 100 : 500) || ids.some(id => typeof id !== 'string' || !UUID_PATTERN.test(id))) { response.status(400).json({error:'Invalid receipts.'}); return }
          const {data: receipts,error} = await client.from('support_messages').update({read_by_member:true}).eq('conversation_id',conversationId).eq('is_internal',false).in('sender_role',['support','system']).in('id',ids).select('id')
          if (error) throw error
          response.status(200).json({read:true,readMessageIds:(receipts ?? []).map(row=>row.id)}); return
        }
        console.info({event:'support.member.notification_requested'})
        await assistMember(client, conversationId,user.id).catch(() => false)
        if (!deliveryReviewed()) {
          response.status(202).json({ queuedOnly: true })
          return
        }
        // A handoff can queue a member notification and a staff alert. Use the
        // existing atomic scoped claim; leave further jobs durable for retry.
        const result = { sent: 0, failed: 0 }
        for (let n = 0; n < 3; n++) {
          const next = await processConversationNotification(client, conversationId)
          result.sent += next.sent
          result.failed += next.failed
          if (!next.sent && !next.failed) break
        }
        response.status(202).json({ result })
        return
      }

      if (action === 'reply' || action === 'start' || action === 'note') {
        const message = getString(body?.message, 4000)
        if (!message) {
          response.status(400).json({ error: 'Write a reply of 1–4,000 characters.' })
          return
        }
        const requestId = body?.requestId ?? body?.messageId
        if (typeof requestId !== 'string' || !UUID_PATTERN.test(requestId)) {
          response.status(400).json({error:'A reply request ID is required.'}); return
        }
        if (action === 'note') {
          operation = 'internal note'
          const note = await getSupabaseAdmin(token).rpc('add_internal_support_note', {
            p_ticket:conversationId, p_request:requestId, p_body:message,
          })
          if (note.error || note.data !== requestId) {
            response.status(503).json({error:'Internal note not confirmed. Retry with the same draft.'}); return
          }
          response.status(201).json({message:{id:note.data}}); return
        }
        operation = 'staff reply'
        // A lost acknowledgement can be retried even after subsequent closure.
        const terminal = isTerminalCase(conversation.status)
        const { data, error } = terminal ? {data:null,error:null} : await client.from('support_messages').insert({
          id: requestId,
          conversation_id: conversationId,
          sender_id: user.id,
          sender_role: 'support',
          body: message,
          is_internal: false,
          read_by_member: false,
          read_by_support: true,
        }).select('id,created_at').single()
        if (terminal || error?.code === '23505') {
          const prior = await client.from('support_messages').select('id,created_at,body')
            .eq('id',requestId).eq('conversation_id',conversationId).eq('sender_id',user.id)
            .eq('sender_role','support').eq('is_internal',false).maybeSingle()
          if (prior.error) throw new Error('Could not confirm reply')
          if (prior.data?.body === message) {
            response.status(200).json({conversationId,message:{id:prior.data.id,created_at:prior.data.created_at}}); return
          }
          response.status(409).json({error:terminal ? 'Reopen the case before replying.' : 'Reply request conflicts with a previous submission.'}); return
        }
        if (error) throw error
        console.info({event:'support.staff_reply.saved'})
        response.status(201).json({ conversationId, message: data })
        return
      }

      if (action === 'retry') {
        if (!deliveryReviewed()) {
          response.status(503).json({error:'Email retries paused pending delivery review.'})
          return
        }
        console.info({event:'support.notification.retry'})
        const { error } = await client.from('support_notification_outbox').update({
          status: 'pending',
          // Keep this marked as a retry so Gmail checks for an already accepted send.
          attempt_count: 1,
          available_at: new Date().toISOString(),
          locked_at: null,
          last_error: null,
          updated_at: new Date().toISOString(),
        }).eq('conversation_id', conversationId).or(
          `status.eq.failed,and(status.eq.processing,attempt_count.gte.6,locked_at.lt.${new Date(Date.now()-5*60_000).toISOString()})`
        )
        if (error) throw new Error('Unable to schedule notification retry')
        const result = await processConversationNotification(client, conversationId)
        response.status(200).json({ result })
        return
      }
      response.status(400).json({ error: 'Unsupported support action.' })
      return
    }

    if (request.method === 'PATCH') {
      if (!canManageSupport(user)) {
        response.status(403).json({ error: 'You do not have permission to update support tickets.' })
        return
      }
      const body = bodyRecord(request.body)
      const id = getString(body?.conversationId, 36)
      if (!id || !UUID_PATTERN.test(id)) {
        response.status(400).json({ error: 'A valid ticket ID is required.' })
        return
      }
      const updates: Record<string, string | null> = {}
      const assigning = body?.assignSelf === true
      if (assigning || body?.handling !== undefined || body?.status !== undefined) {
        const action = assigning ? "assign" : body.handling ?? body.status
        const allowed = assigning ? ["assign"] : body.handling !== undefined ? ['ai','human'] : ['open','pending_member','pending_support','resolved','closed']
        if (typeof action !== 'string' || !allowed.includes(action) || body.priority !== undefined ||
            [body.assignSelf,body.handling,body.status].filter(value => value !== undefined).length !== 1) {
          response.status(400).json({error:'Choose one valid case action.'}); return
        }
        operation = 'case routing'
        const {data,error} = await getSupabaseAdmin(token).rpc('route_support_case',{p_id:id,p_action:action})
        if (error) throw error
        if (!data || data.id !== id || (body.status !== undefined && data.status !== action)) {
          response.status(409).json({error:'Case change not confirmed. Refresh the case.'}); return
        }
        response.status(200).json({conversation:data}); return
      }
      if (body?.priority !== undefined) {
        const priority = getString(body.priority, 16)
        if (!priority || !['low', 'normal', 'high', 'urgent'].includes(priority)) {
          response.status(400).json({ error: 'Choose a valid ticket priority.' })
          return
        }
        updates.priority = priority
      }
      if (!Object.keys(updates).length) {
        response.status(400).json({ error: 'No ticket changes were provided.' })
        return
      }
      updates.updated_at = new Date().toISOString()
      const { data, error } = await client.from('support_conversations')
        .update(updates)
        .eq('id', id)
        .select('id,status,priority,updated_at')
        .maybeSingle()
      if (error || !data) throw new Error('Unable to update the support ticket')
      response.status(200).json({ conversation: data })
      return
    }

    response.setHeader('Allow', 'GET, POST, PATCH, OPTIONS')
    response.status(405).json({ error: 'Method not allowed.' })
  } catch (error) {
    // Never log PostgREST details: they can contain message text or member data.
    const code = error && typeof error === 'object' && 'code' in error &&
      typeof error.code === 'string' && /^(?:[0-9A-Z]{5}|PGRST\d{3})$/.test(error.code)
      ? error.code : undefined
    console.error({event:'support.request.failed', method:request.method, operation, code, status:500})
    const diagnostic = request.method === 'GET' && operation !== 'authentication' && code
      ? ` Support ${operation} (${code}).` : ''
    response.status(500).json({ error: 'The support service could not complete this request.' + diagnostic })
  }
}
