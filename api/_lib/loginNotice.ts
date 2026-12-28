import type { SupabaseClient } from '@supabase/supabase-js'
import { sendLoginNotice } from './gmail.js'

// Process one lease per authorized worker run. Lost acknowledgements reconcile in Sent.
export async function processLoginNotice(client:SupabaseClient, send=sendLoginNotice) {
  try {
    const batch=await client.rpc('claim_login_notice')
    if(batch.error || !Array.isArray(batch.data)) return false
    const job=batch.data[0]
    if(!job) return true
    await send(job.recipient,job.request_id,job.retry)
    const ack=await client.rpc('finish_login_notice',{p_request:job.request_id,p_claim:job.claim})
    return !ack.error && ack.data===true
  } catch { return false }
}
