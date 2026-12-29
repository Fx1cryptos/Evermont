import { memberRequest } from '@/lib/memberRequest'
import { supabase } from '@/lib/supabase'

export interface MemberPendingFundingRow {
  account_id: string
  account_number: string
  currency: string
  available_balance: number
  pending_balance: number
  total_display_balance: number
  pending_count: number
  intent_id: string | null
  intent_amount: number | null
  intent_reason: string | null
  intent_created_at: string | null
  intent_status: string | null
}

export const pendingFundingService = {
  getMemberSummary(owner: string) {
    return memberRequest(owner, async authorization => {
      const [summary, accounts] = await Promise.all([
        supabase.rpc('member_pending_funding_summary').setHeader('Authorization', authorization),
        supabase.from('accounts').select('id,user_id').eq('user_id',owner).setHeader('Authorization', authorization),
      ])
      const owned = new Set(accounts.data?.filter(row => row.user_id === owner).map(row => row.id))
      if (accounts.error || summary.error || !Array.isArray(summary.data) ||
          summary.data.some(row => !row?.account_id || !owned.has(row.account_id))) {
        throw Error('Pending funding information is unavailable.')
      }
      return summary.data as MemberPendingFundingRow[]
    })
  },
}
