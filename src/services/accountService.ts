import { Account } from '@/types'
import { supabase } from '@/lib/supabase'

// The suffix projection is optional during rollout. Never request the raw column.
const fields = 'id,user_id,account_type,balance::text,currency,status,created_at,updated_at'
function label(suffix: unknown) {
  return typeof suffix === 'string' && /^[0-9]{4}$/.test(suffix) ? '••••' + suffix : ''
}

async function accounts(owner:string, id?:string) {
  const read = (columns:string) => {
    const q = supabase.from('accounts').select(columns).eq('user_id',owner)
    return id ? q.eq('id',id) : q.order('created_at',{ascending:false})
  }
  const result = await read(fields + ',account_suffix')
  // Older schemas still support balances and UUID-based selection.
  const response = ['42703','PGRST204'].includes(result.error?.code || '') ? await read(fields) : result
  if (response.error || !Array.isArray(response.data)) throw Error('Accounts unavailable')
  return response.data as unknown as Array<{
    id:string; user_id:string; account_suffix?:string; account_type:Account['accountType'];
    balance:Account['balance']; currency:string; status:Account['status']; created_at:string; updated_at:string
  }>
}

export const accountService = {
  async getAccounts(userId: string): Promise<Account[]> {
    try {
      const data = await accounts(userId)
      if (data?.some(account => account.user_id !== userId)) throw new Error('Account ownership mismatch')
      return (
        data?.map((acc) => ({
          id: acc.id,
          userId: acc.user_id,
          accountNumber: label(acc.account_suffix),
          accountType: acc.account_type,
          balance: acc.balance,
          currency: acc.currency,
          status: acc.status,
          createdAt: acc.created_at,
          updatedAt: acc.updated_at,
        })) || []
      )
    } catch {
      throw Error('Accounts unavailable')
    }
  },

  async getAccountById(accountId: string, userId: string): Promise<Account | null> {
    try {
      if (!accountId || !userId) return null
      const matches = await accounts(userId,accountId)
      const data = matches.length === 1 ? matches[0] : null
      return data && data.id === accountId && data.user_id === userId
        ? {
            id: data.id,
            userId: data.user_id,
            accountNumber: label(data.account_suffix),
            accountType: data.account_type,
            balance: data.balance,
            currency: data.currency,
            status: data.status,
            createdAt: data.created_at,
            updatedAt: data.updated_at,
          }
        : null
    } catch {
      console.error('Error fetching account')
      return null
    }
  },
}
