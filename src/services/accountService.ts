import { Account } from '@/types'
import { supabase } from '@/lib/supabase'

export const accountService = {
  async getAccounts(userId: string): Promise<Account[]> {
    try {
      const { data, error } = await supabase
        .from('accounts')
        .select('id,user_id,account_number,account_type,balance::text,currency,status,created_at,updated_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })

      if (error) throw error

      if (data?.some(account => account.user_id !== userId)) throw new Error('Account ownership mismatch')
      return (
        data?.map((acc) => ({
          id: acc.id,
          userId: acc.user_id,
          accountNumber: acc.account_number,
          accountType: acc.account_type,
          balance: acc.balance,
          currency: acc.currency,
          status: acc.status,
          createdAt: acc.created_at,
          updatedAt: acc.updated_at,
        })) || []
      )
    } catch (error) {
      console.error('Error fetching accounts')
      throw error
    }
  },

  async getAccountById(accountId: string, userId: string): Promise<Account | null> {
    try {
      const { data, error } = await supabase
        .from('accounts')
        .select('id,user_id,account_number,account_type,balance::text,currency,status,created_at,updated_at')
        .eq('id', accountId)
        .eq('user_id', userId)
        .single()

      if (error) {
        console.warn('Failed to fetch account')
        return null
      }

      return data && data.id === accountId && data.user_id === userId
        ? {
            id: data.id,
            userId: data.user_id,
            accountNumber: data.account_number,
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
