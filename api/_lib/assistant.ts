import { isHumanComplaint } from '../../shared/supportCategories.js'
import type { SupabaseClient } from '@supabase/supabase-js'

import { chooseTopic, defaultRouting, type Routing } from './supportProviders.js'

export type Article = { topic: string; category?:string; keywords: string; answer: string }
const human = 'A member support agent can review this question.'
export async function approvedAnswer(messages: string[], articles: Article[], settings: Routing = defaultRouting, record?: Parameters<typeof chooseTopic>[3]): Promise<string | null> {
  // Treat stored article data as input too; malformed rows never reach Gemini or a member.
  const categories=settings.enabled_categories?.split(',').map(s=>s.trim().toLowerCase()).filter(Boolean)??[]
  if(categories.length) articles=articles.filter(a=>categories.includes((a?.category??'FAQ').toLowerCase()))
  articles = articles.filter(a => a && typeof a.topic === 'string' && a.topic !== 'human' &&
    /^[a-z][a-z0-9_-]{0,39}$/.test(a.topic) && typeof a.keywords === 'string' && a.keywords.trim() &&
    a.keywords.length <= 500 && typeof a.answer === 'string' && a.answer.trim() && a.answer.length <= 2000)
  const latest = messages[messages.length-1]?.toLowerCase() ?? ''
  if (settings.escalation_terms.split(',').some(t=>t.trim() && latest.includes(t.trim().toLowerCase()))) return human
  if (/\b(fraud(?:ulent)?|disput(?:e|ed|ing)|stolen|lost|unauthori[sz]ed|compromised|scam(?:med)?|balance|urgent|overcharged|restricted|locked|payments? (?:stuck|problem)|transfers? (?:stuck|problem)|passwords?|passcodes?|private keys?|seed phrases?|authentication codes?|verification codes?|otp|pin|cvv|human|representative|charged|declined|disputed|refund|reversed|unrecognized|missing|unresolved|unsuccessful|failed)\b|\d{4,}/i.test(latest)) return human
  const signals = messages.map(message => articles.filter(article =>
    new Set(article.keywords.toLowerCase().split(',').map(w=>w.trim()).filter(w=>w && message.toLowerCase().includes(w))).size >= settings.min_matches
  ).map(article => article.topic))
  const current = signals[signals.length - 1] ?? []
  const followup = /^(where (is|can i find) (it|that)|how do i find (it|that)|tell me more)[?.! ]*$/i.test(latest.trim())
  const topics = current.length || !followup ? current : signals[signals.length - 2] ?? []
  const candidates = articles.filter(a => topics.includes(a.topic)).slice(0,8)
  if (!candidates.length) return human
  // The portal's suggested questions and other plain navigation requests can
  // be answered from a single published reference even during a provider outage.
  const navigation = /^(?:where (?:is|are|can i (?:find|view|see|check))|how (?:do|can) i (?:find|view|see|check|open|access)) (?:my |the )?(?:statements?|activation|profile|cards?|beneficiaries|transactions?|transaction history|security settings|membership|membership information|crypto markets|watchlist|crypto simulator|digital assets)[?.! ]*$/i
  const fallback = candidates.length === 1 && (navigation.test(latest.trim()) ||
    (followup && navigation.test((messages[messages.length - 2] || '').trim()))) ? candidates[0].answer : null
  const choice=await chooseTopic(settings,signals,candidates,record)
  const approved=choice === null ? fallback : candidates.find(a=>a.topic===choice)?.answer ?? human
  return approved && approved!==human && settings.response_style==='courteous' ? 'Thank you for your question. '+approved : approved
}

export async function assistMember(client: SupabaseClient, ticket: string, member: string, expectedMessage?: string) {
  const { data: conversation, error } = await client
    .from('support_conversations')
    .select('id,human_requested,status,assigned_to,subject,assistant_resumed')
    .eq('id', ticket)
    .eq('user_id', member)
    .maybeSingle()
  // A legacy schema cannot fence AI against a human takeover. Leave the ticket with staff.
  if (error?.code === '42703') return false
  if (error) throw new Error('Could not read support conversation')
  if (
    !conversation ||
    (isHumanComplaint(conversation.subject) && !conversation.assistant_resumed) ||
    conversation.human_requested ||
    conversation.assigned_to ||
    ['resolved', 'closed'].includes(conversation.status)
  )
    return false
  const { data: turns, error: readError } = await client
    .from('support_messages')
    .select('id,body,sender_role')
    .eq('conversation_id', ticket)
    .eq('is_internal', false)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(5)
  if (readError) throw new Error('Could not read support messages')
  // A durable job names its source row. Timestamps can tie or arrive out of
  // commit order; only the database lease can decide if that source is stale.
  let source = expectedMessage ? turns?.find(row => row.id === expectedMessage) : turns?.[0]
  if (expectedMessage && !source) {
    const row = await client.from('support_messages').select('id,body,sender_role')
      .eq('conversation_id',ticket).eq('id',expectedMessage).eq('is_internal',false).maybeSingle()
    if (row.error) throw new Error('Could not read queued support message')
    source = row.data ?? undefined
  }
  if (!source || source.sender_role !== 'member') return false
  const context = [...(turns ?? []).filter(row => row.id !== source.id).slice(0,4).reverse(),source]
  const turn = {p_ticket:ticket,p_member:member,p_message:source.id,p_lease:crypto.randomUUID()}
  const claim = await client.rpc('claim_support_assistant', turn)
  if (claim.error) throw new Error('Could not claim support turn')
  if (claim.data !== true) return false
  async function finish(body: string | null) {
    const result = await client.rpc('complete_support_assistant',{...turn,p_body:body})
    if (result.error) throw new Error('Could not persist support handling')
    return result.data === true && body !== null
  }
  let articles: {data:Article[]|null;error:{code:string}|null} = await client.from('support_knowledge_articles').select('topic,keywords,answer,category')
    .eq('published',true).order('topic')
  if(articles.error?.code==='42703'){
    const original=await client.from('support_knowledge_articles').select('topic,keywords,answer').eq('published',true).order('topic')
    articles={...original,data:original.data?.map(a=>({...a,category:'FAQ'}))??null}
  }
  // This read-only support tool uses the conversation already verified against the JWT owner.
  // No financial records or member identifiers are sent to the model.
  const status = ({open:'Open',pending_support:'Awaiting human support',pending_member:'Waiting for member'} as Record<string,string>)[conversation.status]
  const refs = (articles.data ?? []).map(a => a?.topic === 'ticket_status' && status
    ? {...a,answer:a.answer + ' Current ticket status: ' + status + '.'} : a)
  const config = await client.from('support_ai_settings').select('primary_provider,fallback_provider,instructions,escalation_terms,min_matches,models,response_style,enabled_categories').eq('singleton',true).maybeSingle()
  // Before the optional settings migration, retain the original server configuration.
  // Other settings read errors fail closed to human support.
  const unavailable = config.error && !['PGRST205','42P01'].includes(config.error.code)
  const answer = articles.error || unavailable ? null : await approvedAnswer(
    context
      .filter((turn) => turn.sender_role === 'member')
      .map((turn) => String(turn.body)), refs, config.data ?? defaultRouting,
    async usage=>{ await client.from('support_ai_usage').insert(usage) },
  )
  return finish(!answer || answer === human ? null : answer)
}

// A skipped turn (for example, a staff takeover) is a successful recovery scan.
export async function recoverExpiredSupportTurns(client: SupabaseClient): Promise<boolean> {
  const { data, error } = await client.rpc('expired_support_turns')
  if (error) return false

  let healthy = true
  for (const turn of data ?? []) {
    try {
      await assistMember(client, turn.ticket, turn.member, turn.message)
    } catch {
      healthy = false
    }
  }
  return healthy
}
