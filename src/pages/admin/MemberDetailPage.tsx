import React, { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AdminLayout } from '@/components/admin/AdminLayout'
import { ReportTable } from './OperationsReport'
import { useAdminAuth } from '@/contexts/AdminAuthContext'
import { StatusBadge } from '@/components/admin/StatusBadge'
import { supabase } from '@/lib/supabase'

interface MemberAccountRow {
  id: string
  account_type: string
  account_number: string
  currency: string
  balance: string
  status: string
  created_at: string
}

interface MemberDetailState {
  id: string
  email: string
  first_name: string
  last_name: string
  status: string
  created_at: string
  accounts: MemberAccountRow[]
}

export const MemberDetailPage: React.FC = () => {
  const {role} = useAdminAuth()
  const { id } = useParams<{ id: string }>()
  const [member, setMember] = useState<MemberDetailState | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let current = true
    setMember(null); setLoading(true)
    const load = async () => {
      if (!supabase || !id) return

      try {
        const { data: memberData, error: memberError } = await supabase
          .from('profiles')
          .select('id,email,first_name,last_name,created_at')
          .eq('id', id)
          .single()

        if (memberError || !memberData) throw memberError ?? new Error('Member not found')

        const { data: accountData, error: accountError } = await supabase
          .from('accounts')
          .select('id,account_type,account_number,balance,currency,status,created_at')
          .eq('user_id', id)

        if (!current) return
        if (accountError) throw accountError
        setMember({
          id: memberData.id,
          email: memberData.email,
          first_name: memberData.first_name,
          last_name: memberData.last_name,
          status: 'Unavailable',
          created_at: memberData.created_at,
          accounts: (accountData ?? []).map((account) => ({
            id: account.id,
            account_type: account.account_type,
            account_number: account.account_number,
            currency: account.currency,
            balance: account.balance,
            status: account.status,
            created_at: account.created_at,
          })),
        })
      } catch {
        if (current) setMember(null)
      } finally {
        if (current) setLoading(false)
      }
    }

    void load()
    return () => {current=false}
  }, [id])

  if (loading) {
    return (
      <AdminLayout staffName="Administrator" staffRole="ADMIN">
        <div className="p-6">Loading member details...</div>
      </AdminLayout>
    )
  }

  if (!member || member.id !== id) {
    return (
      <AdminLayout staffName="Administrator" staffRole="ADMIN">
        <div className="p-6">Member details unavailable.</div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout staffName="Administrator" staffRole="ADMIN">
      <div className="p-6 space-y-6">
        <div className="rounded-lg border border-evermont-border bg-white p-6">
          <h1 className="text-2xl font-bold">Member Details</h1>
          <div className="mt-4 grid md:grid-cols-2 gap-4">
            <div>Name: {member.first_name} {member.last_name}</div>
            <div>Email: {member.email}</div>
            <div>Member ID: {member.id}</div>
            <div>
              Member status: {member.status}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-evermont-border bg-white p-6">
          <h2 className="text-lg font-semibold mb-4">Accounts</h2>

          <div className="space-y-4">
            {member.accounts.map((account) => (
              <div key={account.id} className="border rounded-lg p-4">
                <div className="flex justify-between">
                  <div>
                    <p className="font-semibold">{account.account_type}</p>
                    <p className="text-sm text-gray-500">Account ID: {account.account_number}</p>
                  </div>
                  <div className="text-right">
                    <div className="font-bold">{account.currency} {Number(account.balance).toFixed(2)}</div>
                    <StatusBadge
                      status={account.status === 'active' ? 'active' : 'pending'}
                      label={account.status}
                    />
                  </div>
                </div>
                <div className="mt-3 text-sm text-gray-600">
                  Opened: {new Date(account.created_at).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
        {role==='SUPER_ADMIN' && id && <><ReportTable key={id+'ledger'} view="transactions" member={id}/><ReportTable key={id+'requests'} view="requests" member={id}/><ReportTable key={id+'support'} view="conversations" member={id}/></>}
      </div>
    </AdminLayout>
  )
}
