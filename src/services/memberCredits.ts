import { memberRequest } from '@/lib/memberRequest'
import { supabase } from '@/lib/supabase'

export function readMemberCredits(owner: string, page: number) {
  return memberRequest(owner, async authorization => {
    const [total, result] = await Promise.all([
      supabase.rpc('evermont_credit_total').setHeader('Authorization', authorization),
      supabase.from('evermont_credit_entries').select('member_id,request_id,operation,units,created_at')
        .eq('member_id',owner).order('created_at',{ascending:false}).order('request_id')
        .range(page*20,page*20+20).setHeader('Authorization', authorization),
    ])
    if (total.error || typeof total.data !== 'string' || !/^[0-9]+$/.test(total.data) ||
        result.error || !Array.isArray(result.data) || result.data.some(row => row?.member_id !== owner)) {
      throw Error('Credits unavailable')
    }
    return {total:total.data,history:result.data.slice(0,20),more:result.data.length>20}
  })
}
