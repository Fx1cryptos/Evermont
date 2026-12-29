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

// Only typed fields can carry long numeric strings. Withhold the whole text
// field instead of trying to infer where a formatted identifier starts.
function safeField(key: string, value: unknown) {
  if (value == null) return value
  if (key === 'account_number') return masked(value)
  if (['id','account_id','created_by','verified_by','staff_id'].includes(key)) {
    if (typeof value === 'string' && id.test(value)) return value
  } else if (['created_at','timestamp'].includes(key)) {
    if (typeof value === 'string' &&
        /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d(?::?\d\d)?)$/.test(value)) return value
  } else if (['balance','amount','debit','credit','running','recorded','ledger','illustrative'].includes(key)) {
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value)) return value
  } else if (key === 'verified') {
    if (typeof value === 'boolean') return value
  } else if (typeof value === 'string') {
    return value.normalize('NFKC').replace(/[^0-9]/g,'').length > 4 ? '[redacted]' : value
  }
  throw Error('Invalid account report field')
}

function project(rows: unknown, keys: string[]) {
  if (!Array.isArray(rows)) throw Error()
  return rows.map(item => {
    const row = record(item)
    return Object.fromEntries(keys.map(key => {
      return [key,safeField(key,row[key])]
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
    return project([row],['account_id','account_number','currency','account_type','balance'])[0]
  }
  if (body.operation==='balance_detail' && validPage && typeof body.p_account==='string' && id.test(body.p_account)) {
    const d = record(await call('balance_detail',{p_account:body.p_account,p_page:page}))
    return {
      account:masked(d.account),
      ...project([d],['currency','status','recorded','ledger','illustrative'])[0],
      rows:project(d.rows,['id','created_at','description','ref','debit','credit','running','classification','status']),
      requests:project(d.requests,['id','reference','amount','reason','status','evidence','created_by','verified','verified_by']),
      audit:project(d.audit,['id','timestamp','staff_id','action']),
    }
  }
  if (body.operation==='pending_balance_reviews' && validPage) {
    const rows = await call('pending_balance_reviews',{p_page:page})
    return project(rows,['account_id','account_number','reference','amount','currency','created_at'])
  }
  if (body.operation==='balance_review' && typeof body.p_search==='string' &&
      body.p_search.trim().length>=2 && body.p_search.length<=180 && !/^\d{5,}$/.test(body.p_search.trim())) {
    const rows = await call('balance_review',{p_search:body.p_search.trim()})
    return project(rows,['account_id','member_name','email','account_number'])
  }
  return null
}
