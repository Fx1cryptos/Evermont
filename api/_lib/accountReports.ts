import type { SupabaseClient } from '@supabase/supabase-js'

const id = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
function masked(value: unknown) {
  if (typeof value !== 'string') return ''
  if (/^••••[0-9]{4}$/.test(value)) return value
  return /^[0-9]{5,17}$/.test(value) ? '••••' + value.slice(-4) : ''
}

function record(value: unknown): Record<string,unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error()
  return value as Record<string,unknown>
}

function project(rows: unknown, keys: string[]) {
  if (!Array.isArray(rows)) throw Error()
  return rows.map(item => {
    const row = record(item)
    return Object.fromEntries(keys.map(key => {
      const value = row[key]
      if (typeof value === 'object' && value !== null) throw Error()
      return [key,value]
    }))
  })
}

// Fixed RPC list. Preserve auth.uid() and assurance checks inside the database.
// Strip account identifiers and unstructured audit JSON before the HTTP boundary.
export async function accountReport(db: SupabaseClient, token:string, input:unknown) {
  const body = record(input)
  const page = body.p_page
  const validPage = typeof page==='number' && Number.isSafeInteger(page) && page>=0 && page<=2147483647
  const call = async (name:string,args:Record<string,unknown>) => {
    const result = await db.rpc(name,args).setHeader('Authorization','Bearer '+token)
    if (result.error || !result.data) throw Error()
    return result.data
  }
  if (body.operation==='create_member_checking_account' && typeof body.p_member_id==='string' &&
      id.test(body.p_member_id) && typeof body.p_currency==='string' && /^[A-Z]{3}$/.test(body.p_currency)) {
    const result = await call('create_member_checking_account',{p_member_id:body.p_member_id,p_currency:body.p_currency})
    const row = record(Array.isArray(result) ? result[0] : result)
    return {account_id:row.account_id,account_number:masked(row.account_number),currency:row.currency,
      account_type:row.account_type,balance:row.balance}
  }
  if (body.operation==='balance_detail' && validPage && typeof body.p_account==='string' && id.test(body.p_account)) {
    const d = record(await call('balance_detail',{p_account:body.p_account,p_page:page}))
    return {
      account:masked(d.account),currency:d.currency,status:d.status,recorded:d.recorded,ledger:d.ledger,illustrative:d.illustrative,
      rows:project(d.rows,['id','created_at','description','ref','debit','credit','running','classification','status']),
      requests:project(d.requests,['id','reference','amount','reason','status','evidence','created_by','verified','verified_by']),
      audit:project(d.audit,['id','timestamp','staff_id','action']),
    }
  }
  if (body.operation==='pending_balance_reviews' && validPage) {
    const rows = await call('pending_balance_reviews',{p_page:page})
    return project(rows,['account_id','account_number','reference','amount','currency','created_at'])
      .map(row=>({...row,account_number:masked(row.account_number)}))
  }
  if (body.operation==='balance_review' && typeof body.p_search==='string' &&
      body.p_search.trim().length>=2 && body.p_search.length<=180 && !/^\d{5,}$/.test(body.p_search.trim())) {
    const rows = await call('balance_review',{p_search:body.p_search.trim()})
    return project(rows,['account_id','member_name','email','account_number'])
      .map(row=>({...row,account_number:masked(row.account_number)}))
  }
  return null
}
