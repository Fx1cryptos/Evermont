// Fixed read models only. The service client must never accept table/column names from the caller.
import { authenticateSupportUser, getBearerToken, getQueryString, getSupabaseAdmin, setJsonHeaders, type RequestLike, type ResponseLike } from './_lib/support.js'
import { readCurrencyTotals } from './_lib/dashboardTotals.js'
import { complaintCategories } from '../shared/supportCategories.js'

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const memberFields = 'id,first_name,last_name,email,created_at,admin_roles()'
const ledgerFields = 'id,account_id,member_id,created_at,reference_id,entry_type,category,amount::text,status,accounts!inner(currency)'
export default async function handler(req: RequestLike, res: ResponseLike) {
  setJsonHeaders(res, 'GET, POST')
  const searching = req.method === 'POST' && req.query?.action === 'search' && ['members','transactions','register'].includes(getQueryString(req,'view') || '')
  if (req.method !== 'GET' && !searching) return res.status(405).json({error:'Read-only endpoint.'})
  if (!getBearerToken(req)) return res.status(401).json({error:'Sign in required.'})
  try {
    const db = getSupabaseAdmin()
    const actor = await authenticateSupportUser(db, req)
    if (!actor) return res.status(401).json({error:'Session unavailable.'})
    if (actor.role !== 'SUPER_ADMIN') return res.status(403).json({error:'Verified Super Admin access required.'})
    const view = getQueryString(req,'view')
    if (view === 'audit') return res.status(503).json({error:'Administrative audit history is not provisioned on this database.'})
    if (view === 'overview') {
      const count = (table:string) => db.from(table).select('id',{head:true,count:'exact'})
      const memberCount = () => db.from('profiles').select('id,admin_roles()',{count:'exact',head:true}).is('admin_roles',null)
      const queries = {
        accounts:count('accounts').in('account_type',['checking','savings','money_market']),
        openSupport:count('support_conversations').in('status',['open','pending_support','pending_member']),
        transactionsCompleted:count('transactions').eq('status','completed'),
        transactionsPending:count('transactions').eq('status','pending'),
        transactionsFailed:count('transactions').eq('status','failed'),
        transactionsReversed:count('transactions').eq('status','reversed'),
        members:memberCount(),
        completed:count('ledger_entries').eq('status','completed'), failed:count('ledger_entries').eq('status','failed'), reversed:count('ledger_entries').eq('status','reversed'),
        pending:count('ledger_entries').eq('status','pending'), requests:count('service_requests').eq('status','pending'),
        complaints:count('support_conversations').in('status',['open','pending_member','pending_support']).or(complaintCategories.map(c=>'subject.like."'+c+': *"').join(',')),
        unread:count('support_messages').eq('sender_role','member').eq('is_internal',false).eq('read_by_support',false),
      }
      const [countRows,deposits,withdrawals,checking,savings,recent] = await Promise.all([
        Promise.all(Object.entries(queries).map(async ([key,q])=>{const r=await q; return [key,r.error?null:r.count]})),
        readCurrencyTotals(db,'deposit'), readCurrencyTotals(db,'withdrawal'), readCurrencyTotals(db,'checking'), readCurrencyTotals(db,'savings'),
        db.from('ledger_entries').select('id,entry_type,status,created_at').order('created_at',{ascending:false}).limit(5),
      ])
      const counts = Object.fromEntries(countRows) as Record<string,number|null>
      // Production profiles has no status column; these breakdowns remain unavailable.
      counts.active = null
      counts.suspended = null
      // The inspected database has no audit_logs table; do not query it here.
      return res.status(200).json({counts,deposits,withdrawals,checking,savings,recent:recent.data,alerts:null})
    }
    const page = Number(getQueryString(req,'page') || 0)
    const member = getQueryString(req,'member')
    const term = searching && typeof req.body === 'object' && req.body && 'term' in req.body ? req.body.term : ''
    if (searching && typeof term !== 'string') return res.status(400).json({error:'Invalid search.'})
    const search = String(term).trim()
    if (!Number.isSafeInteger(page) || page < 0 || page > 10000 || (member && !uuid.test(member)) || search.length > 100)
      return res.status(400).json({error:'Invalid search parameters.'})
    const query = (() => {
      switch (view) {
        case 'members': {
          const q = db.from('profiles').select(memberFields).is('admin_roles',null)
          if (member) return q.eq('id',member).order('id')
          if (uuid.test(search)) return q.eq('id',search).order('id')
          const term = search.replace(/[^\p{L}\p{N}@+. -]/gu,' ').trim()
          if (search && !term) return null
          if (term) q.or(['email','first_name','last_name'].map(k=>k+'.ilike."*'+term+'*"').join(','))
          return q.order('created_at',{ascending:false}).order('id')
        }
        case 'accounts': {
          const q = db.from('accounts').select('id,account_type,currency,balance::text,status,created_at')
            .in('account_type',['checking','savings','money_market']).order('created_at',{ascending:false}).order('id')
          return member ? q.eq('user_id',member) : q
        }
        case 'register':
        case 'transactions': {
          const register = view === 'register'
          const q = register
            ? db.from('transactions').select('id,account_id,created_at,reference,direction,amount::text,status,accounts(currency)')
            : db.from('ledger_entries').select(ledgerFields)
          const kind = getQueryString(req,'kind')
          if (kind && !['deposit','withdrawal','transfer'].includes(kind)) return null
          const status = getQueryString(req,'status')
          if (status && !['pending','completed','reversed','failed'].includes(status)) return null
          if (status) q.eq('status',status)
          if (kind && register) return null
          if (kind) q.eq('entry_type',kind)
          if (member) q.eq(register ? 'user_id' : 'member_id',member)
          if (search) q.eq(register ? 'reference' : 'reference_id',search)
          return q.order('created_at',{ascending:false}).order('id')
        }
        case 'requests':
          return (member ? db.from('service_requests').select('id,service_type,status,created_at').eq('member_id',member) : db.from('service_requests').select('id,service_type,status,created_at').eq('status','pending')).order('created_at',{ascending:false}).order('id')
        case 'conversations':
          return member ? db.from('support_conversations').select('id,subject,status,last_message_at').eq('user_id',member).order('last_message_at',{ascending:false}).order('id') : null
        case 'audit': return null
        default:return null
      }
    })()
    if (!query) return res.status(400).json({error:'Unsupported report or filter.'})
    const result = await query.range(page*25,page*25+25)
    if (result.error || !result.data) throw Error()
    const pageRows = result.data.slice(0,25)
    // The report needs a short account reference, never the full account or member ID.
    const rows = (view === 'transactions' || view === 'register') ? pageRows.map(row => {
      const {account_id,member_id: _owner,...entry} = row as Record<string,unknown>
      return {...entry,account_ref:typeof account_id === 'string' ? '…'+account_id.slice(-8) : null}
    }) : pageRows
    return res.status(200).json({rows,more:result.data.length>25})
  } catch { return res.status(503).json({error:'The authorized report is unavailable.'}) }
}
