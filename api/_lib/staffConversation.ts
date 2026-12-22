import { isTerminalCase } from '../../shared/supportCategories.js'
import { createHash } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { findVerifiedMember } from './gmailSync.js'

export async function verifiedRecipient(client: SupabaseClient, email: string) {
  const id = await findVerifiedMember(client, email)
  if (!id) return null
  // Match support_member_session. A verified contact may be an applicant;
  // this lookup is not proof of an approved membership.
  const roles = await client.from('admin_roles').select('user_id').eq('user_id',id).limit(1)
  if (roles.error || !Array.isArray(roles.data)) throw new Error('Recipient role verification unavailable')
  if (roles.data.length) return null
  const {data,error} = await client.from('profiles').select('id,first_name,last_name').eq('id',id).maybeSingle()
  if (error) throw error
  return data && {member_id:id,email,first_name:data.first_name,last_name:data.last_name}
}

// Reuse an open case for the same owner and exact subject. Concurrent creators
// converge on the same primary key; a closed case starts a new generation.
export async function staffConversation(client: SupabaseClient, owner: string, subject: string) {
  const cases = client.from('support_conversations')
  const latest = await cases.select('id,status').eq('user_id',owner).eq('subject',subject)
    .order('created_at',{ascending:false}).order('id',{ascending:false}).limit(1).maybeSingle()
  if (latest.error) throw latest.error
  if (latest.data && !isTerminalCase(latest.data.status)) return latest.data.id as string
  const hex = createHash('sha256').update(JSON.stringify(['staff-case',owner,subject,latest.data?.id])).digest('hex')
  const id = `${hex.slice(0,8)}-${hex.slice(8,12)}-8${hex.slice(13,16)}-a${hex.slice(17,20)}-${hex.slice(20,32)}`
  const result = await client.from('support_conversations').insert({id,user_id:owner,subject})
  if (result.error && result.error.code !== '23505') throw result.error
  return id
}
