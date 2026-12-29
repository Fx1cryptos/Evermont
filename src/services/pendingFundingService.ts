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

// The inspected contract provides no pending summary. Never derive it from
// account balances or transaction statuses.
export const pendingFundingService: {
  available:boolean
  getMemberSummary(owner:string):Promise<MemberPendingFundingRow[]>
} = {
  available: false,
  async getMemberSummary(): Promise<MemberPendingFundingRow[]> {
    throw Error('Pending funding information is unavailable.')
  },
}
