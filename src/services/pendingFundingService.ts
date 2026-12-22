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
  async getMemberSummary(): Promise<MemberPendingFundingRow[]> {
    const { data, error } = await supabase.rpc('member_pending_funding_summary')
    if (error || !Array.isArray(data)) throw new Error('Pending funding information is unavailable.')
    return data as MemberPendingFundingRow[]
  },
}