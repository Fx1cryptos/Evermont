// Fixed read models only. The service client must never accept table/column names from the caller.
import { authenticateSupportUser, getBearerToken, getQueryString, getSupabaseAdmin, setJsonHeaders, type RequestLike, type ResponseLike } from './_lib/support.js'
import { complaintCategories } from '../shared/supportCategories.js'

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const memberFields = 'id,first_name,last_name,email,created_at,admin_roles()'
const ledgerFields = 'id,account_id,member_id,created_at,reference_id,entry_type,category,amount,status,accounts!inner(currency)'
export default async function handler(req: RequestLike, res: ResponseLike) {
  setJsonHeaders(res, 'GET, POST')
  const searching = req.method === 'POST' && req.query?.action === 'search' && ['members','transactions'].includes(getQueryString(req,'view') || '')
  if (req.method !== 'GET' && !searching) return res.status(405).json({error:'Read-only endpoint.'})
  if (!getBearerToken(req)) return res.status(401).json({error:'Sign in required.'})
  try {
    const db = getSupabaseAdmin()
    const actor = await authenticateSupportUser(db, req)
    if (!actor) return res.status(401).json({error:'Session unavailable.'})
    if (actor.role !== 'SUPER_ADMIN') return res.status(403).json({error:'Verified Super Admin access required.'})
    const view = getQueryString(req,'view')
    if (view === 'overview') {
      const count = (table:string) => db.from(table).select('id',{head:true,count:'exact'})
      const memberCount = () => db.from('profiles').select('id,admin_roles()',{count:'exact',head:true}).is('admin_roles',null)
      const queries = {
        members:memberCount(), active:memberCount().eq('status','active'), suspended:memberCount().eq('status','suspended'),
        completed:count('ledger_entries').eq('status','completed'), failed:count('ledger_entries').eq('status','failed'), reversed:count('ledger_entries').eq('status','reversed'),
        pending:count('ledger_entries').eq('status','pending'), requests:count('service_requests').eq('status','pending'),
        complaints:count('support_conversations').in('status',['open','pending_member','pending_support']).or(complaintCategories.map(c=>'subject.like."'+c+': *"').join(',')),
        unread:count('support_messages').eq('sender_role','member').eq('is_internal',false).eq('read_by_support',false),
      }
      const amounts = (type:string) => db.from('ledger_entries').select('total:amount.sum(),...accounts!inner(currency)').eq('status','completed').eq('entry_type',type).neq('category','reversal')
      const [counts,deposits,withdrawals,recent,alerts] = await Promise.all([
        Promise.all(Object.entries(queries).map(async ([key,q])=>{const r=await q; return [key,r.error?null:r.count]})),
        amounts('deposit'), amounts('withdrawal'),
        db.from('ledger_entries').select('id,entry_type,status,created_at').order('created_at',{ascending:false}).limit(5),
        db.from('audit_logs').select('id,action,status,timestamp').eq('status','failure').order('timestamp',{ascending:false}).limit(5),
      ])
      return res.status(200).json({counts:Object.fromEntries(counts),deposits:deposits.data,withdrawals:withdrawals.data,recent:recent.data,alerts:alerts.data})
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
          if (uuid.test(search)) return q.eq('id',search).order('id')
          const term = search.replace(/[^\p{L}\p{N}@+. -]/gu,' ').trim()
          if (search && !term) return null
          if (term) q.or(['email','first_name','last_name'].map(k=>k+'.ilike."*'+term+'*"').join(','))
          return q.order('created_at',{ascending:false}).order('id')
        }
        case 'transactions': {
          const q = db.from('ledger_entries').select(ledgerFields)
          const kind = getQueryString(req,'kind')
          if (kind && !['deposit','withdrawal','transfer'].includes(kind)) return null
          const status = getQueryString(req,'status')
          if (status && !['pending','completed','reversed','failed'].includes(status)) return null
          if (status) q.eq('status',status)
          if (kind) q.eq('entry_type',kind)
          if (member) q.eq('member_id',member)
          if (search) q.eq('reference_id',search)
          return q.order('created_at',{ascending:false}).order('id')
        }
        case 'requests':
          return (member ? db.from('service_requests').select('id,service_type,status,created_at').eq('member_id',member) : db.from('service_requests').select('id,service_type,status,created_at').eq('status','pending')).order('created_at',{ascending:false}).order('id')
        case 'conversations':
          return member ? db.from('support_conversations').select('id,subject,status,last_message_at').eq('user_id',member).order('last_message_at',{ascending:false}).order('id') : null
        case 'audit': return db.from('audit_logs').select('id,staff_id,action,resource_type,status,timestamp').order('timestamp',{ascending:false}).order('id')
        default:return null
      }
    })()
    if (!query) return res.status(400).json({error:'Unsupported report or filter.'})
    const result = await query.range(page*25,page*25+25)
    if (result.error || !result.data) throw Error()
    return res.status(200).json({rows:result.data.slice(0,25),more:result.data.length>25})
  } catch { return res.status(503).json({error:'The authorized report is unavailable.'}) }
}
